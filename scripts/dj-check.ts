/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import fs from 'node:fs';
import path from 'node:path';
import { analyzeDdl, buildDdlMarkdownReport, buildDdlNodeSummary } from '../src/lib/ddlAnalyzer.ts';
import { analyzeDependencies, buildDepsMarkdownReport, buildDepsNodeSummary } from '../src/lib/depsAnalyzer.ts';
import { analyzeDockerfile, buildDockerMarkdownReport, buildDockerNodeSummary } from '../src/lib/dockerAnalyzer.ts';
import { analyzeExplain, buildExplainMarkdownReport, buildExplainSanitizedSummary } from '../src/lib/explainAnalyzer.ts';
import { detectNodeForFile } from '../src/lib/fileAutoRouter.ts';
import { analyzeGcLog, buildGcMarkdownReport, buildGcNodeSummary } from '../src/lib/gcLogAnalyzer.ts';
import { analyzeJavaCode, buildJavaMarkdownReport, buildJavaNodeSummary } from '../src/lib/javaCodeAnalyzer.ts';
import { analyzeJstack, buildJstackMarkdownReport } from '../src/lib/jstackAnalyzer.ts';
import { analyzeJvmFlags, buildJvmMarkdownReport, buildJvmNodeSummary } from '../src/lib/jvmFlagsAnalyzer.ts';
import { analyzeK8sYaml, buildMarkdownReport } from '../src/lib/k8sAnalyzer.ts';
import { buildSanitizedSummary } from '../src/lib/k8sPatcher.ts';
import { analyzeMqConfig, buildMqMarkdownReport, buildMqNodeSummary } from '../src/lib/mqConfigAnalyzer.ts';
import { adaptExplainResult, adaptJstackResult, adaptK8sResult } from '../src/lib/nodeReportAdapters.ts';
import {
  buildPreflightMarkdownReport,
  buildPreflightSanitizedSummary,
  buildUnifiedPreflightReport,
  createInitialNodeSummaries,
  evaluateCrossNodeConflicts,
  projectToSanitizedSnapshot,
  sanitizeReportForExport,
} from '../src/lib/preflightEngine.ts';
import { applyWaivers, buildSarifReport, type WaiverEntry } from '../src/lib/preflightSarif.ts';
import type { DiagnosticNodeId, ExtractedFacts } from '../src/lib/preflightTypes.ts';
import { analyzeSpringConfig, buildSpringMarkdownReport, buildSpringNodeSummary } from '../src/lib/springConfigAnalyzer.ts';
import {
  analyzeTimeoutChain,
  buildTimeoutMarkdownReport,
  buildTimeoutNodeSummary,
  type TimeoutChainInput,
} from '../src/lib/timeoutBudgetAnalyzer.ts';

interface DjCheckConfig {
  files?: Partial<Record<DiagnosticNodeId, string>>;
  strict?: boolean;
  stripTables?: boolean;
  springGraceSec?: number;
  poolAwaitSec?: number;
  ignoreFile?: string;
}

function usage(): never {
  console.error(
    [
      '用法:',
      '  tsx scripts/dj-check.ts <manifest.yaml> [选项]                             # 兼容旧版默认 K8s 模式',
      '  tsx scripts/dj-check.ts <subcommand> <file> [选项]                         # 单节点检查',
      '  tsx scripts/dj-check.ts all [--k8s=...] [--spring=...] [--docker=...] ...  # 多节点联合体检',
      '  tsx scripts/dj-check.ts scan [dir] [选项]                                  # 自动发现目录文件并联合体检',
      '',
      '子命令: k8s | spring | docker | jvm | deps | timeout | mq | gc | ddl | explain | jstack | java | all | scan',
      '',
      '选项:',
      '  --format=text|md|json|sarif|bundle  输出格式（bundle 为可直接导入 Web 趋势图的脱敏快照 JSON）',
      '  --service=<name>             bundle 模式下写入服务名标签（仅用于趋势分组）',
      '  --app-version=<ver>          bundle 模式下写入版本号标签（仅用于趋势对比）',
      '  --strict                     命中高危(warn)也返回非 0 退出码',
      '  --strip-tables               在 JSON/MD 报告中隐去 DDL/EXPLAIN 表名',
      '  --config=<file>              读取 .dj-check.json 配置文件',
      '  --ignore=<file>              读取 .dj-check-ignore.json 豁免清单（过期自动失效）',
      '  --spring-grace=<秒>          覆盖 Spring graceful 停机窗口（默认 25）',
      '  --pool-await=<秒>            覆盖自定义线程池收尾等待（默认 15）',
    ].join('\n')
  );
  process.exit(2);
}

function readFlag(args: string[], prefix: string): string | null {
  const hit = args.find((a) => a.startsWith(prefix));
  return hit ? hit.slice(prefix.length) : null;
}

function readFileOrFail(filePath: string): string {
  const absPath = path.resolve(process.cwd(), filePath);
  if (!fs.existsSync(absPath)) {
    console.error(`[dj-check] 文件不存在: ${filePath}`);
    process.exit(2);
  }
  return fs.readFileSync(absPath, 'utf-8');
}

function loadConfig(configPath: string | null): DjCheckConfig {
  const candidate = configPath ?? (fs.existsSync(path.resolve(process.cwd(), '.dj-check.json')) ? '.dj-check.json' : null);
  if (!candidate) return {};
  try {
    return JSON.parse(readFileOrFail(candidate)) as DjCheckConfig;
  } catch (err) {
    console.error(`[dj-check] 配置文件解析失败: ${err instanceof Error ? err.message : String(err)}`);
    process.exit(2);
  }
}

function loadWaivers(ignorePath: string | null): WaiverEntry[] {
  const candidate =
    ignorePath ?? (fs.existsSync(path.resolve(process.cwd(), '.dj-check-ignore.json')) ? '.dj-check-ignore.json' : null);
  if (!candidate) return [];
  try {
    const parsed = JSON.parse(readFileOrFail(candidate));
    return Array.isArray(parsed) ? (parsed as WaiverEntry[]) : Array.isArray(parsed?.waivers) ? (parsed.waivers as WaiverEntry[]) : [];
  } catch (err) {
    console.error(`[dj-check] 豁免文件解析失败: ${err instanceof Error ? err.message : String(err)}`);
    process.exit(2);
  }
}

const SKIP_DIRS = new Set(['node_modules', '.git', 'dist', 'build', 'target', '.idea', '.vscode', 'coverage']);

function discoverFiles(rootDir: string): {
  fileMap: Partial<Record<DiagnosticNodeId, string>>;
  javaFiles: string[];
} {
  const absRoot = path.resolve(process.cwd(), rootDir);
  if (!fs.existsSync(absRoot) || !fs.statSync(absRoot).isDirectory()) {
    console.error(`[dj-check] 目录不存在: ${rootDir}`);
    process.exit(2);
  }
  const found: Partial<Record<DiagnosticNodeId, string>> = {};
  const javaFiles: string[] = [];
  const queue: Array<{ dir: string; depth: number }> = [{ dir: absRoot, depth: 0 }];

  while (queue.length > 0) {
    const { dir, depth } = queue.shift()!;
    if (depth > 5) continue;
    let entries: fs.Dirent[];
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      continue;
    }
    for (const ent of entries) {
      if (ent.isDirectory()) {
        if (!SKIP_DIRS.has(ent.name)) queue.push({ dir: path.join(dir, ent.name), depth: depth + 1 });
        continue;
      }
      const fullPath = path.join(dir, ent.name);
      const stat = fs.statSync(fullPath);
      if (stat.size === 0 || stat.size > 1024 * 1024) continue;
      if (!/\.(ya?ml|properties|xml|gradle|kts|toml|sql|json|log|txt|sh|env|dockerfile|java)$/i.test(ent.name) && !/^dockerfile/i.test(ent.name)) {
        continue;
      }
      const rel = path.relative(process.cwd(), fullPath);
      if (ent.name.toLowerCase().endsWith('.java')) {
        if (javaFiles.length < 25) javaFiles.push(rel);
        if (!found.java) found.java = rel;
        continue;
      }
      const content = fs.readFileSync(fullPath, 'utf-8');
      const match = detectNodeForFile(ent.name, content);
      if (match && !found[match.nodeId]) {
        found[match.nodeId] = rel;
      }
    }
  }
  return { fileMap: found, javaFiles };
}

function exitByCounts(hasError: boolean, critical: number, warn: number, strict: boolean): never {
  if (hasError || critical > 0 || (strict && warn > 0)) {
    process.exit(1);
  }
  process.exit(0);
}

const KNOWN_SUBCOMMANDS = new Set([
  'k8s',
  'spring',
  'docker',
  'jvm',
  'deps',
  'timeout',
  'mq',
  'gc',
  'ddl',
  'explain',
  'jstack',
  'java',
  'all',
  'scan',
]);

const rawArgs = process.argv.slice(2);
if (rawArgs.length === 0) usage();

const config = loadConfig(readFlag(rawArgs, '--config='));
const waivers = loadWaivers(readFlag(rawArgs, '--ignore=') ?? config.ignoreFile ?? null);

const format = (readFlag(rawArgs, '--format=') ?? 'text') as 'text' | 'md' | 'json' | 'sarif' | 'bundle';
const serviceNameFlag = readFlag(rawArgs, '--service=') ?? undefined;
const appVersionFlag = readFlag(rawArgs, '--app-version=') ?? undefined;
const strict = rawArgs.includes('--strict') || Boolean(config.strict);
const stripTables = rawArgs.includes('--strip-tables') || Boolean(config.stripTables);
const springGraceSec = Number(readFlag(rawArgs, '--spring-grace=') ?? config.springGraceSec ?? 25);
const poolAwaitSec = Number(readFlag(rawArgs, '--pool-await=') ?? config.poolAwaitSec ?? 15);

const positional = rawArgs.filter((a) => !a.startsWith('--'));
const subcmd = KNOWN_SUBCOMMANDS.has(positional[0] ?? '') ? positional[0] : 'k8s';
const singleFile = KNOWN_SUBCOMMANDS.has(positional[0] ?? '') ? positional[1] : positional[0];

function runMultiNode(fileMap: Partial<Record<DiagnosticNodeId, string>>, javaFiles: string[] = []) {
  if (Object.values(fileMap).filter(Boolean).length === 0 && javaFiles.length === 0) {
    console.error('[dj-check] 未找到任何可检查的配置文件。');
    process.exit(2);
  }

  const summaries = createInitialNodeSummaries();
  const facts: ExtractedFacts = {};
  let hasParseErr = false;

  if (fileMap.spring) {
    const sp = analyzeSpringConfig(readFileOrFail(fileMap.spring));
    summaries.spring = buildSpringNodeSummary(sp);
    if (sp.facts) facts.spring = sp.facts;
    if (summaries.spring.hasError) hasParseErr = true;
  }
  if (fileMap.k8s) {
    const k8 = analyzeK8sYaml(readFileOrFail(fileMap.k8s), {
      springGraceSec:
        facts.spring?.gracefulEnabled && facts.spring.gracefulTimeoutSec != null
          ? facts.spring.gracefulTimeoutSec
          : Number.isFinite(springGraceSec)
            ? springGraceSec
            : 25,
      poolAwaitSec: Number.isFinite(poolAwaitSec) ? poolAwaitSec : 15,
    });
    const adapted = adaptK8sResult(k8);
    summaries.k8s = adapted.summary;
    if (adapted.facts) facts.k8s = adapted.facts;
    if (adapted.hasError) hasParseErr = true;
  }
  if (fileMap.docker) {
    const dk = analyzeDockerfile(readFileOrFail(fileMap.docker));
    summaries.docker = buildDockerNodeSummary(dk);
    if (dk.facts) facts.docker = dk.facts;
    if (summaries.docker.hasError) hasParseErr = true;
  }
  if (fileMap.jvm) {
    const jv = analyzeJvmFlags(readFileOrFail(fileMap.jvm));
    summaries.jvm = buildJvmNodeSummary(jv);
    if (jv.facts) facts.jvm = jv.facts;
    if (summaries.jvm.hasError) hasParseErr = true;
  }
  if (fileMap.deps) {
    const dp = analyzeDependencies(readFileOrFail(fileMap.deps));
    summaries.deps = buildDepsNodeSummary(dp);
    if (dp.facts) facts.deps = dp.facts;
    if (summaries.deps.hasError) hasParseErr = true;
  }
  if (fileMap.timeout) {
    const parsed = JSON.parse(readFileOrFail(fileMap.timeout)) as TimeoutChainInput;
    const to = analyzeTimeoutChain(parsed);
    summaries.timeout = buildTimeoutNodeSummary(to);
    facts.timeout = to.facts;
  }
  if (fileMap.mq) {
    const mq = analyzeMqConfig(readFileOrFail(fileMap.mq));
    summaries.mq = buildMqNodeSummary(mq);
    if (mq.facts) facts.mq = mq.facts;
    if (summaries.mq.hasError) hasParseErr = true;
  }
  if (fileMap.gc) {
    const gc = analyzeGcLog(readFileOrFail(fileMap.gc));
    summaries.gc = buildGcNodeSummary(gc);
    if (gc.facts) facts.gc = gc.facts;
    if (summaries.gc.hasError) hasParseErr = true;
  }
  if (fileMap.ddl) {
    const dd = analyzeDdl(readFileOrFail(fileMap.ddl));
    summaries.ddl = buildDdlNodeSummary(dd);
    if (dd.facts) facts.ddl = dd.facts;
    if (summaries.ddl.hasError) hasParseErr = true;
  }
  if (fileMap.explain) {
    const ex = adaptExplainResult(analyzeExplain(readFileOrFail(fileMap.explain)));
    summaries.explain = ex.summary;
    if (ex.facts) facts.explain = ex.facts;
    if (ex.hasError) hasParseErr = true;
  }
  if (fileMap.jstack) {
    const js = adaptJstackResult(analyzeJstack(readFileOrFail(fileMap.jstack)));
    summaries.jstack = js.summary;
    if (js.facts) facts.jstack = js.facts;
    if (js.hasError) hasParseErr = true;
  }
  if (javaFiles.length > 0 || fileMap.java) {
    const sources = javaFiles.length > 0 ? javaFiles : [fileMap.java!];
    const combined = sources
      .map((f) => `// === ${f} ===\n${readFileOrFail(f)}`)
      .join('\n\n');
    const jvCode = analyzeJavaCode(combined);
    summaries.java = buildJavaNodeSummary(jvCode);
    if (jvCode.facts) facts.java = jvCode.facts;
    if (summaries.java.hasError) hasParseErr = true;
  }

  const conflicts = evaluateCrossNodeConflicts(facts);
  const rawReport = buildUnifiedPreflightReport(summaries, facts, conflicts);
  const waived = applyWaivers(rawReport, waivers);
  const report = sanitizeReportForExport(waived.filteredReport, { stripTableNames: stripTables });

  if (waived.expiredWaivers.length > 0 && format === 'text') {
    console.error(`[dj-check] 警告：${waived.expiredWaivers.length} 条豁免已过期并恢复拦截：${waived.expiredWaivers.map((w) => w.ruleId).join(', ')}`);
  }

  if (format === 'bundle') {
    const snap = projectToSanitizedSnapshot(
      report,
      appVersionFlag ? `${serviceNameFlag ?? 'service'} ${appVersionFlag}` : serviceNameFlag ?? 'CLI 扫描快照',
      { serviceName: serviceNameFlag, appVersion: appVersionFlag }
    );
    console.log(JSON.stringify(snap, null, 2));
  } else if (format === 'sarif') {
    console.log(JSON.stringify(buildSarifReport(report, fileMap), null, 2));
  } else if (format === 'json') {
    console.log(JSON.stringify(report, null, 2));
  } else if (format === 'md') {
    console.log(buildPreflightMarkdownReport(report));
  } else {
    console.log(buildPreflightSanitizedSummary(report));
    if (waived.suppressedCount > 0) {
      console.log(`（已按有效豁免抑制 ${waived.suppressedCount} 条命中项）`);
    }
  }

  exitByCounts(hasParseErr, report.counts.critical, report.counts.warn, strict);
}

if (subcmd === 'scan') {
  const dir = singleFile ?? '.';
  const { fileMap: autoFound, javaFiles } = discoverFiles(dir);
  const discovered = { ...autoFound, ...(config.files ?? {}) };
  runMultiNode(discovered, config.files?.java ? [config.files.java] : javaFiles);
}

if (subcmd === 'all') {
  const fileMap: Partial<Record<DiagnosticNodeId, string>> = {
    ...(config.files ?? {}),
    ...(readFlag(rawArgs, '--spring=') ? { spring: readFlag(rawArgs, '--spring=')! } : {}),
    ...(readFlag(rawArgs, '--k8s=') ? { k8s: readFlag(rawArgs, '--k8s=')! } : {}),
    ...(readFlag(rawArgs, '--docker=') ? { docker: readFlag(rawArgs, '--docker=')! } : {}),
    ...(readFlag(rawArgs, '--jvm=') ? { jvm: readFlag(rawArgs, '--jvm=')! } : {}),
    ...(readFlag(rawArgs, '--deps=') ? { deps: readFlag(rawArgs, '--deps=')! } : {}),
    ...(readFlag(rawArgs, '--timeout=') ? { timeout: readFlag(rawArgs, '--timeout=')! } : {}),
    ...(readFlag(rawArgs, '--mq=') ? { mq: readFlag(rawArgs, '--mq=')! } : {}),
    ...(readFlag(rawArgs, '--gc=') ? { gc: readFlag(rawArgs, '--gc=')! } : {}),
    ...(readFlag(rawArgs, '--ddl=') ? { ddl: readFlag(rawArgs, '--ddl=')! } : {}),
    ...(readFlag(rawArgs, '--explain=') ? { explain: readFlag(rawArgs, '--explain=')! } : {}),
    ...(readFlag(rawArgs, '--jstack=') ? { jstack: readFlag(rawArgs, '--jstack=')! } : {}),
    ...(readFlag(rawArgs, '--java=') ? { java: readFlag(rawArgs, '--java=')! } : {}),
  };
  runMultiNode(fileMap);
}

if (!singleFile) usage();
const content = readFileOrFail(singleFile);

switch (subcmd) {
  case 'k8s': {
    const result = analyzeK8sYaml(content, {
      springGraceSec: Number.isFinite(springGraceSec) ? springGraceSec : 25,
      poolAwaitSec: Number.isFinite(poolAwaitSec) ? poolAwaitSec : 15,
    });
    if (format === 'json') console.log(JSON.stringify(result, null, 2));
    else if (format === 'md') console.log(buildMarkdownReport(result));
    else console.log(buildSanitizedSummary(result));
    exitByCounts(result.notices.some((n) => n.level === 'error'), result.counts.critical, result.counts.warn, strict);
  }
  case 'spring': {
    const result = analyzeSpringConfig(content);
    if (format === 'json') console.log(JSON.stringify(result, null, 2));
    else if (format === 'md') console.log(buildSpringMarkdownReport(result));
    else console.log(JSON.stringify(buildSpringNodeSummary(result), null, 2));
    exitByCounts(result.notices.some((n) => n.level === 'error'), result.counts.critical, result.counts.warn, strict);
  }
  case 'docker': {
    const result = analyzeDockerfile(content);
    if (format === 'json') console.log(JSON.stringify(result, null, 2));
    else if (format === 'md') console.log(buildDockerMarkdownReport(result));
    else console.log(JSON.stringify(buildDockerNodeSummary(result), null, 2));
    exitByCounts(result.notices.some((n) => n.level === 'error'), result.counts.critical, result.counts.warn, strict);
  }
  case 'jvm': {
    const result = analyzeJvmFlags(content);
    if (format === 'json') console.log(JSON.stringify(result, null, 2));
    else if (format === 'md') console.log(buildJvmMarkdownReport(result));
    else console.log(JSON.stringify(buildJvmNodeSummary(result), null, 2));
    exitByCounts(result.notices.some((n) => n.level === 'error'), result.counts.critical, result.counts.warn, strict);
  }
  case 'deps': {
    const result = analyzeDependencies(content);
    if (format === 'json') console.log(JSON.stringify(result, null, 2));
    else if (format === 'md') console.log(buildDepsMarkdownReport(result));
    else console.log(JSON.stringify(buildDepsNodeSummary(result), null, 2));
    exitByCounts(result.notices.some((n) => n.level === 'error'), result.counts.critical, result.counts.warn, strict);
  }
  case 'timeout': {
    const result = analyzeTimeoutChain(JSON.parse(content) as TimeoutChainInput);
    if (format === 'json') console.log(JSON.stringify(result, null, 2));
    else if (format === 'md') console.log(buildTimeoutMarkdownReport(result));
    else console.log(JSON.stringify(buildTimeoutNodeSummary(result), null, 2));
    exitByCounts(false, result.counts.critical, result.counts.warn, strict);
  }
  case 'mq': {
    const result = analyzeMqConfig(content);
    if (format === 'json') console.log(JSON.stringify(result, null, 2));
    else if (format === 'md') console.log(buildMqMarkdownReport(result));
    else console.log(JSON.stringify(buildMqNodeSummary(result), null, 2));
    exitByCounts(result.notices.some((n) => n.level === 'error'), result.counts.critical, result.counts.warn, strict);
  }
  case 'gc': {
    const result = analyzeGcLog(content);
    if (format === 'json') console.log(JSON.stringify(result, null, 2));
    else if (format === 'md') console.log(buildGcMarkdownReport(result));
    else console.log(JSON.stringify(buildGcNodeSummary(result), null, 2));
    exitByCounts(result.notices.some((n) => n.level === 'error'), result.counts.critical, result.counts.warn, strict);
  }
  case 'ddl': {
    const result = analyzeDdl(content);
    if (format === 'json') console.log(JSON.stringify(result, null, 2));
    else if (format === 'md') console.log(buildDdlMarkdownReport(result));
    else console.log(JSON.stringify(buildDdlNodeSummary(result), null, 2));
    exitByCounts(result.notices.some((n) => n.level === 'error'), result.counts.critical, result.counts.warn, strict);
  }
  case 'explain': {
    const result = analyzeExplain(content);
    if (format === 'json') console.log(JSON.stringify(result, null, 2));
    else if (format === 'md') console.log(buildExplainMarkdownReport(result));
    else console.log(buildExplainSanitizedSummary(result));
    exitByCounts(result.notices.some((n) => n.level === 'error'), result.counts.critical, result.counts.warn, strict);
  }
  case 'jstack': {
    const result = analyzeJstack(content);
    if (format === 'json') console.log(JSON.stringify(result, null, 2));
    else if (format === 'md') console.log(buildJstackMarkdownReport(result));
    else console.log(`Dancing Java jstack 分析摘要 · 线程 ${result.totalThreads} · 严重 ${result.counts.critical} · 高危 ${result.counts.warn} · 死锁 ${result.deadlocks.length}`);
    exitByCounts(result.notices.some((n) => n.level === 'error'), result.counts.critical, result.counts.warn, strict);
  }
  case 'java': {
    const result = analyzeJavaCode(content);
    if (format === 'json') console.log(JSON.stringify(result, null, 2));
    else if (format === 'md') console.log(buildJavaMarkdownReport(result));
    else console.log(JSON.stringify(buildJavaNodeSummary(result), null, 2));
    exitByCounts(result.notices.some((n) => n.level === 'error'), result.counts.critical, result.counts.warn, strict);
  }
  default:
    usage();
}
