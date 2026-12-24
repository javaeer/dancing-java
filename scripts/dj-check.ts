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
import { analyzeGcLog, buildGcMarkdownReport, buildGcNodeSummary } from '../src/lib/gcLogAnalyzer.ts';
import { analyzeJstack, buildJstackMarkdownReport } from '../src/lib/jstackAnalyzer.ts';
import { analyzeJvmFlags, buildJvmMarkdownReport, buildJvmNodeSummary } from '../src/lib/jvmFlagsAnalyzer.ts';
import { analyzeK8sYaml, buildMarkdownReport } from '../src/lib/k8sAnalyzer.ts';
import { buildSanitizedSummary } from '../src/lib/k8sPatcher.ts';
import { analyzeMqConfig, buildMqMarkdownReport, buildMqNodeSummary } from '../src/lib/mqConfigAnalyzer.ts';
import {
  buildPreflightMarkdownReport,
  buildPreflightSanitizedSummary,
  buildUnifiedPreflightReport,
  createInitialNodeSummaries,
  evaluateCrossNodeConflicts,
} from '../src/lib/preflightEngine.ts';
import type { ExtractedFacts } from '../src/lib/preflightTypes.ts';
import { analyzeSpringConfig, buildSpringMarkdownReport, buildSpringNodeSummary } from '../src/lib/springConfigAnalyzer.ts';
import {
  analyzeTimeoutChain,
  buildTimeoutMarkdownReport,
  buildTimeoutNodeSummary,
  type TimeoutChainInput,
} from '../src/lib/timeoutBudgetAnalyzer.ts';

function usage(): never {
  console.error(
    [
      '用法:',
      '  tsx scripts/dj-check.ts <manifest.yaml> [选项]                  # 兼容旧版默认 K8s 模式',
      '  tsx scripts/dj-check.ts <subcommand> <file> [选项]              # 单节点检查',
      '  tsx scripts/dj-check.ts all [--k8s=...] [--spring=...] [--docker=...] ...  # 多节点联合体检',
      '',
      '子命令: k8s | spring | docker | jvm | deps | timeout | mq | gc | ddl | explain | jstack | all',
      '',
      '选项:',
      '  --format=text|md|json   输出格式（默认 text，脱敏摘要）',
      '  --strict                命中高危(warn)也返回非 0 退出码',
      '  --spring-grace=<秒>     覆盖 Spring graceful 停机窗口（默认 25）',
      '  --pool-await=<秒>       覆盖自定义线程池收尾等待（默认 15）',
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
  'all',
]);
const rawArgs = process.argv.slice(2);
if (rawArgs.length === 0) usage();

const format = (readFlag(rawArgs, '--format=') ?? 'text') as 'text' | 'md' | 'json';
const strict = rawArgs.includes('--strict');
const springGraceSec = Number(readFlag(rawArgs, '--spring-grace=') ?? 25);
const poolAwaitSec = Number(readFlag(rawArgs, '--pool-await=') ?? 15);

const positional = rawArgs.filter((a) => !a.startsWith('--'));
const subcmd = KNOWN_SUBCOMMANDS.has(positional[0] ?? '') ? positional[0] : 'k8s';
const singleFile = KNOWN_SUBCOMMANDS.has(positional[0] ?? '') ? positional[1] : positional[0];

if (subcmd === 'all') {
  const summaries = createInitialNodeSummaries();
  const facts: ExtractedFacts = {};
  let hasParseErr = false;

  const springFile = readFlag(rawArgs, '--spring=');
  const k8sFile = readFlag(rawArgs, '--k8s=');
  const dockerFile = readFlag(rawArgs, '--docker=');
  const jvmFile = readFlag(rawArgs, '--jvm=');
  const depsFile = readFlag(rawArgs, '--deps=');
  const timeoutFile = readFlag(rawArgs, '--timeout=');
  const mqFile = readFlag(rawArgs, '--mq=');
  const gcFile = readFlag(rawArgs, '--gc=');
  const ddlFile = readFlag(rawArgs, '--ddl=');
  const explainFile = readFlag(rawArgs, '--explain=');
  const jstackFile = readFlag(rawArgs, '--jstack=');

  if (![springFile, k8sFile, dockerFile, jvmFile, depsFile, timeoutFile, mqFile, gcFile, ddlFile, explainFile, jstackFile].some(Boolean)) {
    usage();
  }

  if (springFile) {
    const sp = analyzeSpringConfig(readFileOrFail(springFile));
    summaries.spring = buildSpringNodeSummary(sp);
    if (sp.facts) facts.spring = sp.facts;
    if (summaries.spring.hasError) hasParseErr = true;
  }

  if (k8sFile) {
    const k8 = analyzeK8sYaml(readFileOrFail(k8sFile), {
      springGraceSec: facts.spring?.gracefulEnabled && facts.spring.gracefulTimeoutSec != null
        ? facts.spring.gracefulTimeoutSec
        : Number.isFinite(springGraceSec) ? springGraceSec : 25,
      poolAwaitSec: Number.isFinite(poolAwaitSec) ? poolAwaitSec : 15,
    });
    const pm = k8.memoryBudgets[0] ?? null;
    const ps = k8.shutdownBudgets[0] ?? null;
    const k8Err = k8.notices.some((n) => n.level === 'error');
    if (k8Err) hasParseErr = true;
    summaries.k8s = {
      nodeId: 'k8s',
      status: k8Err ? 'error' : k8.counts.critical > 0 || k8.counts.warn > 0 ? 'risk' : 'pass',
      counts: k8.counts,
      passedRuleCount: k8.passedRuleCount,
      totalRuleCount: k8.totalRuleCount,
      headline: `${k8.workloadCount} 工作负载 · 停机 ${ps ? `${ps.serialTotalSec}/${ps.gracePeriodSec}s` : '-'}`,
      findings: k8.findings.map((f) => ({
        ruleId: f.ruleId,
        severity: f.severity,
        group: f.group,
        location: `${f.workloadName} (第 ${f.line} 行)`,
        title: f.title,
      })),
      hasError: k8Err,
    };
    if (k8.workloadCount > 0) {
      facts.k8s = {
        workloadCount: k8.workloadCount,
        terminationGracePeriodSec: ps?.gracePeriodSec ?? null,
        preStopSec: ps?.preStopSec ?? null,
        memoryLimitMi: pm?.limitMi ?? null,
        estimatedHeapMi: pm?.estimatedHeapMi ?? null,
        replicas: null,
        headroomMi: pm?.headroomMi ?? null,
        willSigkill: ps?.willSigkill ?? false,
      };
    }
  }

  if (dockerFile) {
    const dk = analyzeDockerfile(readFileOrFail(dockerFile));
    summaries.docker = buildDockerNodeSummary(dk);
    if (dk.facts) facts.docker = dk.facts;
    if (summaries.docker.hasError) hasParseErr = true;
  }

  if (jvmFile) {
    const jv = analyzeJvmFlags(readFileOrFail(jvmFile));
    summaries.jvm = buildJvmNodeSummary(jv);
    if (jv.facts) facts.jvm = jv.facts;
    if (summaries.jvm.hasError) hasParseErr = true;
  }

  if (depsFile) {
    const dp = analyzeDependencies(readFileOrFail(depsFile));
    summaries.deps = buildDepsNodeSummary(dp);
    if (dp.facts) facts.deps = dp.facts;
    if (summaries.deps.hasError) hasParseErr = true;
  }

  if (timeoutFile) {
    const parsed = JSON.parse(readFileOrFail(timeoutFile)) as TimeoutChainInput;
    const to = analyzeTimeoutChain(parsed);
    summaries.timeout = buildTimeoutNodeSummary(to);
    facts.timeout = to.facts;
  }

  if (mqFile) {
    const mq = analyzeMqConfig(readFileOrFail(mqFile));
    summaries.mq = buildMqNodeSummary(mq);
    if (mq.facts) facts.mq = mq.facts;
    if (summaries.mq.hasError) hasParseErr = true;
  }

  if (gcFile) {
    const gc = analyzeGcLog(readFileOrFail(gcFile));
    summaries.gc = buildGcNodeSummary(gc);
    if (gc.facts) facts.gc = gc.facts;
    if (summaries.gc.hasError) hasParseErr = true;
  }

  if (ddlFile) {
    const dd = analyzeDdl(readFileOrFail(ddlFile));
    summaries.ddl = buildDdlNodeSummary(dd);
    if (dd.facts) facts.ddl = dd.facts;
    if (summaries.ddl.hasError) hasParseErr = true;
  }

  if (explainFile) {
    const ex = analyzeExplain(readFileOrFail(explainFile));
    const exErr = ex.notices.some((n) => n.level === 'error');
    if (exErr) hasParseErr = true;
    const fullScanCount = ex.findings.filter((f) => f.ruleId === 'full-table-scan').length;
    summaries.explain = {
      nodeId: 'explain',
      status: exErr ? 'error' : ex.counts.critical > 0 || ex.counts.warn > 0 ? 'risk' : 'pass',
      counts: ex.counts,
      passedRuleCount: ex.passedRuleCount,
      totalRuleCount: ex.totalRuleCount,
      headline: `${ex.rows.length} 步 · 全扫 ${fullScanCount} · 覆盖 ${ex.coveringCount}`,
      findings: ex.findings.map((f) => ({
        ruleId: f.ruleId,
        severity: f.severity,
        group: f.group,
        location: f.table,
        title: f.title,
      })),
      hasError: exErr,
    };
    facts.explain = {
      rowCount: ex.rows.length,
      fullScanCount,
      hasJoinBuffer: ex.findings.some((f) => f.ruleId === 'join-buffer'),
      coveringCount: ex.coveringCount,
      tableNames: Array.from(new Set(ex.rows.map((r) => r.table))),
    };
  }

  if (jstackFile) {
    const js = analyzeJstack(readFileOrFail(jstackFile));
    const jsErr = js.notices.some((n) => n.level === 'error');
    if (jsErr) hasParseErr = true;
    summaries.jstack = {
      nodeId: 'jstack',
      status: jsErr ? 'error' : js.counts.critical > 0 || js.counts.warn > 0 ? 'risk' : 'pass',
      counts: js.counts,
      passedRuleCount: Math.max(0, 5 - new Set(js.findings.map((f) => f.ruleId)).size),
      totalRuleCount: 5,
      headline: `${js.totalThreads} 线程 · 死锁 ${js.deadlocks.length} · BLOCKED ${js.stateCounts.BLOCKED}`,
      findings: js.findings.map((f) => ({
        ruleId: f.ruleId,
        severity: f.severity,
        group: f.group,
        location: f.group,
        title: f.title,
      })),
      hasError: jsErr,
    };
    facts.jstack = {
      totalThreads: js.totalThreads,
      blockedCount: js.stateCounts.BLOCKED,
      runnableCount: js.stateCounts.RUNNABLE,
      deadlockCount: js.deadlocks.length,
      maxWaitersOnSingleLock: js.lockHotspots[0]?.waiters.length ?? 0,
    };
  }

  const conflicts = evaluateCrossNodeConflicts(facts);
  const report = buildUnifiedPreflightReport(summaries, facts, conflicts);

  if (format === 'json') console.log(JSON.stringify(report, null, 2));
  else if (format === 'md') console.log(buildPreflightMarkdownReport(report));
  else console.log(buildPreflightSanitizedSummary(report));

  exitByCounts(hasParseErr, report.counts.critical, report.counts.warn, strict);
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
  default:
    usage();
}
