/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type { TopicId } from '../data/topics';
import type { GcFacts, NodeReportSummary, PreflightSeverity } from './preflightTypes';

export const MAX_GC_BYTES = 1024 * 1024; // 1MB safe browser cap
export const MAX_GC_LINES = 8000;
export const TOTAL_GC_RULES = 6;

export interface GcPauseEvent {
  index: number;
  label: string;
  kind: 'young' | 'mixed' | 'remark' | 'cleanup' | 'full' | 'zgc';
  pauseMs: number;
  heapBeforeMb: number | null;
  heapAfterMb: number | null;
  heapCapMb: number | null;
  humongous: boolean;
  evacFailure: boolean;
  line: number;
}

export interface GcFinding {
  ruleId: string;
  severity: PreflightSeverity;
  group: '停顿与吞吐' | '大对象与区域' | 'Full GC / 失败' | '采样与参数';
  title: string;
  evidence: string;
  why: string;
  patchSnippet: string;
  verifyCmd: string;
  relatedTopicId: TopicId;
}

export interface GcNotice {
  level: 'error' | 'warn';
  message: string;
}

export interface GcPreset {
  id: string;
  label: string;
  summary: string;
  input: string;
}

export interface GcAnalysisResult {
  events: GcPauseEvent[];
  findings: GcFinding[];
  notices: GcNotice[];
  facts: GcFacts | null;
  stats: {
    pauseCount: number;
    avgPauseMs: number;
    p50PauseMs: number;
    p95PauseMs: number;
    p99PauseMs: number;
    maxPauseMs: number;
    totalPauseMs: number;
    fullGcCount: number;
    evacFailureCount: number;
    humongousCount: number;
    humongousRatioPct: number;
  };
  counts: { critical: number; warn: number; info: number };
  passedRuleCount: number;
  totalRuleCount: number;
  truncated: boolean;
}

export const GC_PRESETS: GcPreset[] = [
  {
    id: 'g1-unified-stress',
    label: 'G1 Unified（Humongous + Full GC）',
    summary: 'JDK 17/21 -Xlog:gc* 日志，含大对象分配、To-space exhausted 与 Full GC 长时间停顿',
    input: `[0.320s][info][gc] Using G1
[12.410s][info][gc] GC(14) Pause Young (Normal) (G1 Evacuation Pause) 1024M->412M(2048M) 28.450ms
[18.120s][info][gc] GC(15) Pause Young (Concurrent Start) (G1 Humongous Allocation) 1380M->760M(2048M) 62.110ms
[19.005s][info][gc] GC(16) Pause Remark 810M->805M(2048M) 45.200ms
[22.540s][info][gc] GC(17) Pause Young (Mixed) (G1 Humongous Allocation) 1690M->1280M(2048M) 185.640ms
[24.110s][info][gc] GC(18) Pause Young (Normal) (G1 Evacuation Pause) (To-space exhausted) 1980M->1890M(2048M) 420.300ms
[24.980s][info][gc] GC(19) Pause Full (G1 Evacuation Pause) 1890M->920M(2048M) 1680.500ms
[35.220s][info][gc] GC(20) Pause Young (Normal) (G1 Evacuation Pause) 1140M->530M(2048M) 34.120ms`,
  },
  {
    id: 'jdk8-g1-legacy',
    label: 'JDK 8 G1 遗留格式',
    summary: '支持解析 -XX:+PrintGCDetails 经典 GC 日志与 Full GC 停顿',
    input: `2026-12-20T10:12:01.102+0800: 15.231: [GC pause (G1 Evacuation Pause) (young), 0.0421500 secs]
2026-12-20T10:12:08.450+0800: 22.579: [GC pause (G1 Humongous Allocation) (young) (initial-mark), 0.1328000 secs]
2026-12-20T10:12:12.890+0800: 27.019: [GC pause (G1 Evacuation Pause) (mixed) (to-space exhausted), 0.4852000 secs]
2026-12-20T10:12:14.120+0800: 28.249: [Full GC (Allocation Failure)  1950M->810M(2048M), 2.1456000 secs]`,
  },
  {
    id: 'zgc-healthy',
    label: 'ZGC 亚毫秒健康基线',
    summary: 'JDK 21 分代 ZGC 极短停顿样本，零 Full GC、零告警',
    input: `[0.150s][info][gc] Using The Z Garbage Collector
[5.210s][info][gc] GC(1) Minor Collection (Warmup) Pause Mark Start 0.042ms
[5.350s][info][gc] GC(1) Pause Mark End 0.038ms
[5.410s][info][gc] GC(1) Pause Relocate Start 0.029ms
[15.810s][info][gc] GC(2) Major Collection (Allocation Rate) Pause Mark Start 0.055ms
[15.920s][info][gc] GC(2) Pause Mark End 0.041ms
[16.010s][info][gc] GC(2) Pause Relocate Start 0.033ms`,
  },
];

function percentile(sorted: number[], pct: number): number {
  if (sorted.length === 0) return 0;
  const idx = Math.min(sorted.length - 1, Math.max(0, Math.ceil((pct / 100) * sorted.length) - 1));
  return Math.round(sorted[idx] * 100) / 100;
}

function parseMb(val: string, unit: string): number {
  const n = Number(val);
  if (!Number.isFinite(n)) return 0;
  const u = unit.toUpperCase();
  if (u === 'G') return Math.round(n * 1024);
  if (u === 'K') return Math.round(n / 1024);
  return Math.round(n);
}

export function analyzeGcLog(rawInput: string): GcAnalysisResult {
  const notices: GcNotice[] = [];
  const findings: GcFinding[] = [];
  const trimmed = rawInput.trim();

  if (!trimmed) {
    return {
      events: [],
      findings: [],
      notices: [],
      facts: null,
      stats: {
        pauseCount: 0,
        avgPauseMs: 0,
        p50PauseMs: 0,
        p95PauseMs: 0,
        p99PauseMs: 0,
        maxPauseMs: 0,
        totalPauseMs: 0,
        fullGcCount: 0,
        evacFailureCount: 0,
        humongousCount: 0,
        humongousRatioPct: 0,
      },
      counts: { critical: 0, warn: 0, info: 0 },
      passedRuleCount: TOTAL_GC_RULES,
      totalRuleCount: TOTAL_GC_RULES,
      truncated: false,
    };
  }

  const byteLen = new TextEncoder().encode(rawInput).length;
  let workingText = rawInput;
  let truncated = false;
  if (byteLen > MAX_GC_BYTES) {
    workingText = rawInput.slice(-MAX_GC_BYTES);
    truncated = true;
    notices.push({
      level: 'warn',
      message: `日志体积 ${Math.round(byteLen / 1024)}KB 超过 ${Math.round(MAX_GC_BYTES / 1024)}KB 安全上限，已自动截取末尾最新 ${Math.round(MAX_GC_BYTES / 1024)}KB 片段分析。`,
    });
  }

  let lines = workingText.replace(/\r\n/g, '\n').split('\n');
  if (lines.length > MAX_GC_LINES) {
    lines = lines.slice(-MAX_GC_LINES);
    truncated = true;
    notices.push({
      level: 'warn',
      message: `日志行数超出 ${MAX_GC_LINES} 行上限，已仅保留最新 ${MAX_GC_LINES} 行参与统计。`,
    });
  }

  let collectorType: GcFacts['collectorType'] = 'Unknown';
  let jdkGeneration: GcFacts['jdkGeneration'] = 'Unknown';
  const events: GcPauseEvent[] = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (!line.trim()) continue;

    if (/Using The Z Garbage Collector|ZGC/i.test(line)) collectorType = 'ZGC';
    else if (/Using G1|G1 Evacuation Pause|G1 Humongous/i.test(line)) collectorType = 'G1';
    else if (/Using Parallel|PSYoungGen|ParOldGen/i.test(line)) collectorType = 'Parallel';
    else if (/ConcurrentMarkSweep|ParNew/i.test(line)) collectorType = 'CMS';

    // JDK 9+ Unified Logging (-Xlog:gc*)
    const unifiedPause = line.match(/Pause\s+(Young|Mixed|Remark|Cleanup|Full|Mark Start|Mark End|Relocate Start)[^0-9]*?([\d.]+)ms/i);
    if (unifiedPause) {
      jdkGeneration = 'Unified';
      const rawKind = unifiedPause[1].toLowerCase();
      const pauseMs = Number(unifiedPause[2]);
      if (!Number.isFinite(pauseMs)) continue;

      const heapMatch = line.match(/(\d+(?:\.\d+)?)([KMG])->(\d+(?:\.\d+)?)([KMG])\((\d+(?:\.\d+)?)([KMG])\)/i);
      const kind: GcPauseEvent['kind'] =
        rawKind === 'full'
          ? 'full'
          : rawKind === 'remark'
            ? 'remark'
            : rawKind === 'cleanup'
              ? 'cleanup'
              : line.toLowerCase().includes('(mixed)')
                ? 'mixed'
                : rawKind.includes('mark') || rawKind.includes('relocate')
                  ? 'zgc'
                  : 'young';

      events.push({
        index: events.length + 1,
        label: kind === 'zgc' ? `ZGC ${unifiedPause[1]}` : kind === 'full' ? 'Full GC' : kind === 'mixed' ? 'Mixed' : kind === 'remark' ? 'Remark' : 'Young',
        kind,
        pauseMs,
        heapBeforeMb: heapMatch ? parseMb(heapMatch[1], heapMatch[2]) : null,
        heapAfterMb: heapMatch ? parseMb(heapMatch[3], heapMatch[4]) : null,
        heapCapMb: heapMatch ? parseMb(heapMatch[5], heapMatch[6]) : null,
        humongous: /humongous/i.test(line),
        evacFailure: /to-space exhausted|evacuation failure/i.test(line),
        line: i + 1,
      });
      continue;
    }

    // Also catch unified lines where heap info sits right before trailing "XX.XXXms"
    const unifiedHeapMs = line.match(/\[gc[^\]]*\].*?\b(Pause\s+\w+)[^\n]*?(\d+(?:\.\d+)?)([KMG])->(\d+(?:\.\d+)?)([KMG])\((\d+(?:\.\d+)?)([KMG])\)\s+([\d.]+)ms/i);
    if (unifiedHeapMs) {
      jdkGeneration = 'Unified';
      const pauseMs = Number(unifiedHeapMs[8]);
      const kind: GcPauseEvent['kind'] = /full/i.test(unifiedHeapMs[1])
        ? 'full'
        : /mixed/i.test(line)
          ? 'mixed'
          : /remark/i.test(line)
            ? 'remark'
            : 'young';
      events.push({
        index: events.length + 1,
        label: kind === 'full' ? 'Full GC' : kind === 'mixed' ? 'Mixed' : kind === 'remark' ? 'Remark' : 'Young',
        kind,
        pauseMs,
        heapBeforeMb: parseMb(unifiedHeapMs[2], unifiedHeapMs[3]),
        heapAfterMb: parseMb(unifiedHeapMs[4], unifiedHeapMs[5]),
        heapCapMb: parseMb(unifiedHeapMs[6], unifiedHeapMs[7]),
        humongous: /humongous/i.test(line),
        evacFailure: /to-space exhausted|evacuation failure/i.test(line),
        line: i + 1,
      });
      continue;
    }

    // JDK 8 Legacy (-XX:+PrintGCDetails)
    const legacyMatch = line.match(/\[(Full GC|GC pause|GC)[^\]]*?,\s*([\d.]+)\s*secs\]/i);
    if (legacyMatch) {
      jdkGeneration = 'JDK8';
      const pauseMs = Math.round(Number(legacyMatch[2]) * 1000 * 100) / 100;
      if (!Number.isFinite(pauseMs)) continue;
      const heapMatch = line.match(/(\d+(?:\.\d+)?)([KMG])->(\d+(?:\.\d+)?)([KMG])\((\d+(?:\.\d+)?)([KMG])\)/i);
      const isFull = /full gc/i.test(legacyMatch[1]);
      const isMixed = /\(mixed\)/i.test(line);
      const kind: GcPauseEvent['kind'] = isFull ? 'full' : isMixed ? 'mixed' : 'young';
      events.push({
        index: events.length + 1,
        label: isFull ? 'Full GC' : isMixed ? 'Mixed' : 'Young',
        kind,
        pauseMs,
        heapBeforeMb: heapMatch ? parseMb(heapMatch[1], heapMatch[2]) : null,
        heapAfterMb: heapMatch ? parseMb(heapMatch[3], heapMatch[4]) : null,
        heapCapMb: heapMatch ? parseMb(heapMatch[5], heapMatch[6]) : null,
        humongous: /humongous/i.test(line),
        evacFailure: /to-space exhausted|promotion failed/i.test(line),
        line: i + 1,
      });
    }
  }

  if (events.length === 0) {
    notices.push({
      level: 'warn',
      message: '未识别到有效的 GC 停顿记录。支持 JDK 11–21 Unified 日志（-Xlog:gc*）与 JDK 8（-XX:+PrintGCDetails）格式。',
    });
    return {
      events: [],
      findings: [],
      notices,
      facts: null,
      stats: {
        pauseCount: 0,
        avgPauseMs: 0,
        p50PauseMs: 0,
        p95PauseMs: 0,
        p99PauseMs: 0,
        maxPauseMs: 0,
        totalPauseMs: 0,
        fullGcCount: 0,
        evacFailureCount: 0,
        humongousCount: 0,
        humongousRatioPct: 0,
      },
      counts: { critical: 0, warn: 0, info: 0 },
      passedRuleCount: TOTAL_GC_RULES,
      totalRuleCount: TOTAL_GC_RULES,
      truncated,
    };
  }

  const pauses = events.map((e) => e.pauseMs).sort((a, b) => a - b);
  const totalPauseMs = Math.round(pauses.reduce((s, v) => s + v, 0) * 100) / 100;
  const avgPauseMs = Math.round((totalPauseMs / pauses.length) * 100) / 100;
  const p50PauseMs = percentile(pauses, 50);
  const p95PauseMs = percentile(pauses, 95);
  const p99PauseMs = percentile(pauses, 99);
  const maxPauseMs = pauses[pauses.length - 1];
  const fullGcCount = events.filter((e) => e.kind === 'full').length;
  const evacFailureCount = events.filter((e) => e.evacFailure).length;
  const humongousCount = events.filter((e) => e.humongous).length;
  const humongousRatioPct = Math.round((humongousCount / events.length) * 100);

  if (fullGcCount > 0) {
    findings.push({
      ruleId: 'gc-full-gc',
      severity: 'critical',
      group: 'Full GC / 失败',
      title: `检测到 ${fullGcCount} 次 Full GC（单次最大 ${maxPauseMs}ms）`,
      evidence: `Full GC=${fullGcCount}, 总暂停=${Math.round(totalPauseMs)}ms`,
      why: 'G1 / ZGC 下出现 Full GC 意味着并发回收已追不上分配速率，或大对象/晋升失败迫使 JVM 进入全局 STW 整理，极易触发探针超时重启。',
      patchSnippet: `# 建议采集堆内对象构成与分配速率后针对性调优：\n-XX:InitiatingHeapOccupancyPercent=40\n-XX:+HeapDumpOnOutOfMemoryError -XX:HeapDumpPath=/tmp/oom.hprof`,
      verifyCmd: 'jcmd <pid> GC.heap_info && jcmd <pid> GC.class_histogram | head -n 30',
      relatedTopicId: 'jvm',
    });
  }

  if (evacFailureCount > 0) {
    findings.push({
      ruleId: 'gc-evac-failure',
      severity: 'critical',
      group: 'Full GC / 失败',
      title: `出现 ${evacFailureCount} 次 To-space exhausted / 晋升失败`,
      evidence: `evacuationFailureCount=${evacFailureCount}`,
      why: '回收期间老年代或空闲 Region 不足以容纳存活对象复制，退化为极慢的原地处理并常常紧随 Full GC。',
      patchSnippet: `# 适当提前并发标记并预留空闲 Region 比例：\n-XX:G1ReservePercent=15\n-XX:InitiatingHeapOccupancyPercent=35`,
      verifyCmd: 'jcmd <pid> VM.flags | tr " " "\\n" | grep -E "G1|Heap|IHOP"',
      relatedTopicId: 'jvm',
    });
  }

  if (humongousRatioPct >= 10) {
    findings.push({
      ruleId: 'gc-humongous-ratio',
      severity: 'warn',
      group: '大对象与区域',
      title: `Humongous 大对象触发占比达 ${humongousRatioPct}%（${humongousCount}/${events.length}）`,
      evidence: `humongousCount=${humongousCount}, ratio=${humongousRatioPct}%`,
      why: '超过 G1 Region 一半大小的对象直接进入老年代连续区域，容易加速老年代碎片化并提前诱发并发标记与 Full GC。',
      patchSnippet: `# 方案 A：定位大数组/大 JSON/大结果集分配并分页流式化（首选）\n# 方案 B：适当放大 Region（如 8M 或 16M）：\n-XX:G1HeapRegionSize=8m`,
      verifyCmd: '# 使用 async-profiler 抓取分配火焰图：profiler start -e alloc -d 20',
      relatedTopicId: 'jvm',
    });
  }

  if (maxPauseMs >= 200 && fullGcCount === 0) {
    findings.push({
      ruleId: 'gc-high-max-pause',
      severity: maxPauseMs >= 500 ? 'critical' : 'warn',
      group: '停顿与吞吐',
      title: `最大单次 STW 停顿达 ${maxPauseMs}ms（P95 ${p95PauseMs}ms）`,
      evidence: `max=${maxPauseMs}ms, p95=${p95PauseMs}ms, avg=${avgPauseMs}ms`,
      why: '即使未发生 Full GC，超过 200ms–500ms 的 STW 也会直接击穿低延迟服务的 P99 SLO，并诱发上下游重试。',
      patchSnippet: `# G1 下可显式约束目标停顿时间并关注 RSet 更新耗时：\n-XX:MaxGCPauseMillis=100\n# 对延迟极敏感且堆 >= 4Gi 的 JDK 21 服务可评估分代 ZGC：\n-XX:+UseZGC -XX:+ZGenerational`,
      verifyCmd: 'jcmd <pid> VM.native_memory summary',
      relatedTopicId: 'jvm',
    });
  }

  if (jdkGeneration === 'JDK8') {
    findings.push({
      ruleId: 'gc-jdk8-legacy-log',
      severity: 'info',
      group: '采样与参数',
      title: '识别到 JDK 8 传统 GC 日志格式',
      evidence: '检测到 -XX:+PrintGCDetails 风格日志',
      why: '若计划升级至 JDK 17/21，原有 PrintGCDetails 等参数已被 Unified Logging 替代，直接透传会导致 JVM 启动报错。',
      patchSnippet: `# JDK 17/21 推荐统一日志参数：\n-Xlog:gc*,gc+humongous=debug,gc+age=trace:file=/tmp/gc.log:time,uptime,level,tags:filecount=5,filesize=20m`,
      verifyCmd: 'java -version',
      relatedTopicId: 'k8sadv',
    });
  }

  const facts: GcFacts = {
    collectorType,
    jdkGeneration,
    pauseCount: events.length,
    maxPauseMs,
    p95PauseMs,
    fullGcCount,
    evacuationFailureCount: evacFailureCount,
    humongousCount,
    humongousRatioPct,
    truncated,
  };

  const order: Record<PreflightSeverity, number> = { critical: 0, warn: 1, info: 2 };
  findings.sort((a, b) => order[a.severity] - order[b.severity]);

  const counts = {
    critical: findings.filter((f) => f.severity === 'critical').length,
    warn: findings.filter((f) => f.severity === 'warn').length,
    info: findings.filter((f) => f.severity === 'info').length,
  };
  const triggered = new Set(findings.map((f) => f.ruleId)).size;

  return {
    events,
    findings,
    notices,
    facts,
    stats: {
      pauseCount: events.length,
      avgPauseMs,
      p50PauseMs,
      p95PauseMs,
      p99PauseMs,
      maxPauseMs,
      totalPauseMs,
      fullGcCount,
      evacFailureCount,
      humongousCount,
      humongousRatioPct,
    },
    counts,
    passedRuleCount: Math.max(0, TOTAL_GC_RULES - triggered),
    totalRuleCount: TOTAL_GC_RULES,
    truncated,
  };
}

export function buildGcNodeSummary(result: GcAnalysisResult): NodeReportSummary {
  const hasError = result.notices.some((n) => n.level === 'error');
  if (!result.facts && !hasError) {
    return {
      nodeId: 'gc',
      status: 'idle',
      counts: { critical: 0, warn: 0, info: 0 },
      passedRuleCount: 0,
      totalRuleCount: TOTAL_GC_RULES,
      headline: '待载入 JDK 8–21 GC 日志',
      findings: [],
      hasError: false,
    };
  }
  const status = hasError
    ? 'error'
    : result.counts.critical > 0 || result.counts.warn > 0
      ? 'risk'
      : 'pass';
  const headline = result.facts
    ? `${result.facts.collectorType} · ${result.facts.pauseCount} 次 · max ${result.facts.maxPauseMs}ms · FullGC ${result.facts.fullGcCount}`
    : '已解析';
  return {
    nodeId: 'gc',
    status,
    counts: result.counts,
    passedRuleCount: result.passedRuleCount,
    totalRuleCount: TOTAL_GC_RULES,
    headline,
    findings: result.findings.map((f) => ({
      ruleId: f.ruleId,
      severity: f.severity,
      group: f.group,
      location: result.facts?.collectorType ?? 'GC',
      title: f.title,
    })),
    hasError,
  };
}

export function buildGcMarkdownReport(result: GcAnalysisResult): string {
  const lines = [
    '# JVM GC 日志本地诊断单',
    '',
    `- 收集器：\`${result.facts?.collectorType ?? 'Unknown'}\` · 暂停次数：${result.stats.pauseCount}`,
    `- 停顿分布：P50 ${result.stats.p50PauseMs}ms · P95 ${result.stats.p95PauseMs}ms · Max ${result.stats.maxPauseMs}ms`,
    `- Full GC：${result.stats.fullGcCount} · Evac Failure：${result.stats.evacFailureCount} · Humongous：${result.stats.humongousCount} (${result.stats.humongousRatioPct}%)`,
    '',
  ];
  for (const f of result.findings) {
    const label = f.severity === 'critical' ? '严重' : f.severity === 'warn' ? '高危' : '建议';
    lines.push(`### [${label}] ${f.title}`, `- 证据：\`${f.evidence}\``, `- 原因：${f.why}`, '', '```text', f.patchSnippet, '```', '');
  }
  return lines.join('\n');
}
