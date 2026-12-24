/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  DIAGNOSTIC_NODE_META,
  DIAGNOSTIC_NODE_ORDER,
  type CrossNodeConflict,
  type DiagnosticNodeId,
  type ExtractedFacts,
  type NodeReportSummary,
  type PreflightReport,
  type SanitizedSnapshot,
} from './preflightTypes';

export const SNAPSHOT_STORAGE_KEY = 'dj_preflight_sanitized_snapshots_v1';
export const MAX_SNAPSHOTS = 10;

export function createIdleNodeSummary(nodeId: DiagnosticNodeId): NodeReportSummary {
  return {
    nodeId,
    status: 'idle',
    counts: { critical: 0, warn: 0, info: 0 },
    passedRuleCount: 0,
    totalRuleCount: 0,
    headline: '待载入配置或日志',
    findings: [],
    hasError: false,
  };
}

export function createInitialNodeSummaries(): Record<DiagnosticNodeId, NodeReportSummary> {
  return {
    spring: createIdleNodeSummary('spring'),
    k8s: createIdleNodeSummary('k8s'),
    timeout: createIdleNodeSummary('timeout'),
    gc: createIdleNodeSummary('gc'),
    jstack: createIdleNodeSummary('jstack'),
    ddl: createIdleNodeSummary('ddl'),
    explain: createIdleNodeSummary('explain'),
  };
}

/**
 * Deterministic cross-node conflict engine.
 * Only triggers when real structured facts from two or more nodes contradict each other.
 */
export function evaluateCrossNodeConflicts(facts: ExtractedFacts): CrossNodeConflict[] {
  const conflicts: CrossNodeConflict[] = [];
  const { spring, k8s, timeout, gc, ddl, explain } = facts;

  // 1. Spring graceful shutdown window vs K8s terminationGracePeriodSeconds
  if (spring && k8s && k8s.workloadCount > 0 && k8s.terminationGracePeriodSec != null) {
    const springGrace = spring.gracefulEnabled ? (spring.gracefulTimeoutSec ?? 30) : 0;
    const preStop = k8s.preStopSec ?? 0;
    const exitBuffer = 10;
    const needed = preStop + springGrace + exitBuffer;
    if (spring.gracefulEnabled && needed > k8s.terminationGracePeriodSec) {
      conflicts.push({
        id: 'cross-shutdown-gap',
        severity: 'critical',
        title: `Spring 停机窗口与 K8s 宽限期冲突（缺口 ${needed - k8s.terminationGracePeriodSec}s）`,
        nodes: ['spring', 'k8s'],
        evidence: `preStop(${preStop}s) + Spring graceful(${springGrace}s) + 退出缓冲(${exitBuffer}s) = ${needed}s > terminationGracePeriodSeconds(${k8s.terminationGracePeriodSec}s)`,
        why: 'Pod 收到 SIGTERM 后会先串行执行 preStop，再进入 Spring 优雅停机阶段；总耗时超出 K8s 宽限期将触发 SIGKILL 强杀并造成在途请求 502。',
        action: `将 K8s terminationGracePeriodSeconds 上调至至少 ${needed + 10}s，或同步缩减 Spring timeout-per-shutdown-phase。`,
      });
    }
    if (!spring.gracefulEnabled && k8s.preStopSec != null && k8s.preStopSec > 0) {
      conflicts.push({
        id: 'cross-spring-grace-disabled',
        severity: 'warn',
        title: 'K8s 已配 preStop，但 Spring 未开启 server.shutdown=graceful',
        nodes: ['spring', 'k8s'],
        evidence: `K8s preStop=${k8s.preStopSec}s, Spring gracefulEnabled=false`,
        why: 'preStop 仅解决新流量摘除延迟；一旦进入 SIGTERM 阶段，未开启 graceful shutdown 的 Tomcat 会立即切断正在处理的请求。',
        action: '在 application.yml 中显式开启 server.shutdown: graceful 并设置合理的 timeout-per-shutdown-phase。',
      });
    }
  }

  // 2. Tomcat threads vs HikariCP pool size & acquire timeout vs upstream HTTP timeout
  if (spring?.tomcatMaxThreads && spring.hikariMaxPoolSize) {
    const ratio = spring.tomcatMaxThreads / spring.hikariMaxPoolSize;
    if (ratio > 20) {
      conflicts.push({
        id: 'cross-pool-thread-mismatch',
        severity: 'warn',
        title: `Tomcat 线程数与 HikariCP 连接池比例悬殊（${Math.round(ratio)}:1）`,
        nodes: ['spring'],
        evidence: `tomcat.threads.max=${spring.tomcatMaxThreads} vs hikari.maximum-pool-size=${spring.hikariMaxPoolSize}`,
        why: '高并发慢 SQL 场景下，大量 Tomcat 工作线程会同时阻塞等待数据库连接，队列堆积迅速放大尾延迟并触发连锁超时。',
        action: '按单实例真实并发与 SQL 耗时压测标定连接池大小，同时为上游或业务线程池补充舱壁隔离与快速失败。',
      });
    }
  }

  if (spring?.hikariConnTimeoutMs && timeout) {
    if (spring.hikariConnTimeoutMs > timeout.serviceReadTimeoutMs) {
      conflicts.push({
        id: 'cross-hikari-exceeds-read-timeout',
        severity: 'critical',
        title: 'HikariCP 取连接超时高于服务读取超时，存在线程空等泄漏',
        nodes: ['spring', 'timeout'],
        evidence: `hikari.connection-timeout(${spring.hikariConnTimeoutMs}ms) > serviceReadTimeout(${timeout.serviceReadTimeoutMs}ms)`,
        why: '上游或服务层已经超时返回错误，但下游线程仍可能继续阻塞等待数据库连接，放大雪崩。',
        action: '将 hikari.connection-timeout 收紧至明显小于服务读取超时（且保留 SQL 执行预算）。',
      });
    }
  }

  // 3. Multi-layer retry amplification vs small DB connection pool
  if (timeout && spring?.hikariMaxPoolSize) {
    if (timeout.retryAmplificationFactor >= 6 && spring.hikariMaxPoolSize <= 20) {
      conflicts.push({
        id: 'cross-retry-storm-db',
        severity: 'critical',
        title: `多层重试放大 ${timeout.retryAmplificationFactor}× 叠加小连接池（${spring.hikariMaxPoolSize}）`,
        nodes: ['timeout', 'spring'],
        evidence: `retryAmplification=${timeout.retryAmplificationFactor}×, hikari.maximum-pool-size=${spring.hikariMaxPoolSize}`,
        why: '下游短暂抖动时，逐层重试会把瞬时流量成倍打到容量有限的数据库连接池，导致恢复窗口被无限拉长。',
        action: '只保留单层幂等重试并配退避抖动与重试预算，避免网关与微服务客户端叠加重试。',
      });
    }
  }

  // 4. GC Full GC / Humongous pressure vs K8s tight memory headroom
  if (gc && k8s && k8s.memoryLimitMi != null && k8s.headroomMi != null) {
    const gcStressed = gc.fullGcCount > 0 || gc.evacuationFailureCount > 0 || gc.humongousRatioPct >= 10;
    const memTight = k8s.headroomMi < 512;
    if (gcStressed && memTight) {
      conflicts.push({
        id: 'cross-gc-mem-headroom',
        severity: 'critical',
        title: 'GC 已出现内存压力且 K8s 堆外安全余量偏紧',
        nodes: ['gc', 'k8s'],
        evidence: `FullGC=${gc.fullGcCount}, EvacFail=${gc.evacuationFailureCount}, Humongous=${gc.humongousRatioPct}% vs K8s 堆外余量=${k8s.headroomMi}Mi`,
        why: '在容器 cgroup 内存余量不足时调大堆占比或发生 Humongous 突发分配，极易直接触发 OOMKilled (Exit 137) 而来不及打印 HeapDump。',
        action: '先扩容容器 limits.memory 或收紧 MaxRAMPercentage，再排查大对象分配与 G1RegionSize。',
      });
    }
  }

  // 5. DDL + EXPLAIN co-occurrence deployment ordering check
  if (ddl && ddl.lockingDdlCount > 0 && explain && explain.fullScanCount > 0) {
    conflicts.push({
      id: 'cross-ddl-explain-order',
      severity: 'warn',
      title: '同批发布同时存在锁表风险 DDL 与全表扫描查询',
      nodes: ['ddl', 'explain'],
      evidence: `DDL 锁表风险=${ddl.lockingDdlCount} 条, EXPLAIN 全表扫描=${explain.fullScanCount} 步`,
      why: '若先发布依赖新索引的查询流量而 DDL 尚未在线完成，或在线改表期间遭遇大表全扫，会产生长事务阻塞与 Metadata Lock 堆积。',
      action: '严格按 Expand-Contract 顺序发布：低峰期先通过 Online DDL 完成索引/列变更，再灰度发布新版查询代码。',
    });
  }

  const order: Record<'critical' | 'warn' | 'info', number> = { critical: 0, warn: 1, info: 2 };
  conflicts.sort((a, b) => order[a.severity] - order[b.severity]);
  return conflicts;
}

export function buildUnifiedPreflightReport(
  nodes: Record<DiagnosticNodeId, NodeReportSummary>,
  facts: ExtractedFacts,
  conflicts: CrossNodeConflict[]
): PreflightReport {
  let critical = 0;
  let warn = 0;
  let info = 0;
  let checkedNodeCount = 0;

  for (const id of DIAGNOSTIC_NODE_ORDER) {
    const n = nodes[id];
    if (n.status !== 'idle') checkedNodeCount++;
    critical += n.counts.critical;
    warn += n.counts.warn;
    info += n.counts.info;
  }

  for (const c of conflicts) {
    if (c.severity === 'critical') critical++;
    else if (c.severity === 'warn') warn++;
    else info++;
  }

  return {
    schemaVersion: '1.0',
    generatedAt: new Date().toISOString(),
    checkedNodeCount,
    totalNodeCount: DIAGNOSTIC_NODE_ORDER.length,
    counts: { critical, warn, info },
    nodes,
    conflicts,
    facts,
  };
}

export function buildPreflightMarkdownReport(report: PreflightReport): string {
  const lines: string[] = [
    '# Dancing Java · 发布体检清单（Pre-flight Check）',
    '',
    `- 生成时间：\`${report.generatedAt}\``,
    `- 已体检节点：${report.checkedNodeCount}/${report.totalNodeCount}`,
    `- 风险合计：严重 ${report.counts.critical} · 高危 ${report.counts.warn} · 建议 ${report.counts.info}`,
    `- 跨节点冲突：${report.conflicts.length} 项`,
    '',
    '## 一、跨节点联动冲突',
    '',
  ];

  if (report.conflicts.length === 0) {
    lines.push('> 当前已载入节点间未检测到跨层参数冲突。', '');
  } else {
    for (const c of report.conflicts) {
      const sev = c.severity === 'critical' ? '严重' : c.severity === 'warn' ? '高危' : '建议';
      lines.push(
        `### [${sev}] ${c.title}`,
        `- 涉及节点：${c.nodes.map((n) => DIAGNOSTIC_NODE_META[n].shortLabel).join(' × ')}`,
        `- 证据：\`${c.evidence}\``,
        `- 建议：${c.action}`,
        ''
      );
    }
  }

  lines.push('## 二、各节点检查矩阵', '', '| 节点 | 状态 | 严重 | 高危 | 建议 | 摘要 |', '| :--- | :--- | ---: | ---: | ---: | :--- |');
  for (const id of DIAGNOSTIC_NODE_ORDER) {
    const meta = DIAGNOSTIC_NODE_META[id];
    const n = report.nodes[id];
    const statusText =
      n.status === 'idle' ? '未载入' : n.status === 'pass' ? '通过' : n.status === 'error' ? '解析错误' : '有风险';
    lines.push(`| ${meta.label} | ${statusText} | ${n.counts.critical} | ${n.counts.warn} | ${n.counts.info} | ${n.headline} |`);
  }

  lines.push('', '## 三、命中规则明细（脱敏）', '');
  let hasFindings = false;
  for (const id of DIAGNOSTIC_NODE_ORDER) {
    const n = report.nodes[id];
    if (n.findings.length === 0) continue;
    hasFindings = true;
    lines.push(`### ${DIAGNOSTIC_NODE_META[id].label}`);
    for (const f of n.findings) {
      const sev = f.severity === 'critical' ? '严重' : f.severity === 'warn' ? '高危' : '建议';
      lines.push(`- [${sev}] \`${f.ruleId}\` (${f.location})：${f.title}`);
    }
    lines.push('');
  }
  if (!hasFindings) {
    lines.push('> 当前暂无规则命中项。', '');
  }
  lines.push('---', '说明：本报告仅含脱敏后的规则元数据与数字型指标，不包含原始配置、SQL 或日志正文。');
  return lines.join('\n');
}

export function buildPreflightSanitizedSummary(report: PreflightReport): string {
  const header = `Dancing Java 发布体检摘要 · 节点 ${report.checkedNodeCount}/${report.totalNodeCount} · 严重 ${report.counts.critical} · 高危 ${report.counts.warn} · 建议 ${report.counts.info} · 跨节点冲突 ${report.conflicts.length}`;
  const conflictLines = report.conflicts.map(
    (c) => `- [冲突/${c.severity === 'critical' ? '严重' : '高危'}] ${c.id}: ${c.title}`
  );
  const nodeLines = DIAGNOSTIC_NODE_ORDER.filter((id) => report.nodes[id].status !== 'idle').map((id) => {
    const n = report.nodes[id];
    return `- ${DIAGNOSTIC_NODE_META[id].shortLabel}: 严重${n.counts.critical}/高危${n.counts.warn}/建议${n.counts.info}`;
  });
  return [header, ...conflictLines, ...nodeLines, '（已脱敏，不含原始 YAML/SQL/日志/密钥）'].join('\n');
}

/**
 * Projects a live PreflightReport into a strictly allowlisted SanitizedSnapshot.
 * Zero raw strings, SQL statements, env values, or stack traces can pass through.
 */
export function projectToSanitizedSnapshot(
  report: PreflightReport,
  label?: string
): SanitizedSnapshot {
  const safeLabel = (label ?? '').trim().slice(0, 48) || `快照 ${new Date().toLocaleString('zh-CN', { hour12: false })}`;
  const nodeCounts = {} as SanitizedSnapshot['nodeCounts'];
  for (const id of DIAGNOSTIC_NODE_ORDER) {
    const n = report.nodes[id];
    nodeCounts[id] = {
      status: n.status,
      critical: n.counts.critical,
      warn: n.counts.warn,
      info: n.counts.info,
    };
  }

  return {
    id: `snap_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    label: safeLabel,
    savedAt: report.generatedAt,
    checkedNodeCount: report.checkedNodeCount,
    counts: {
      critical: report.counts.critical,
      warn: report.counts.warn,
      info: report.counts.info,
    },
    nodeCounts,
    conflictIds: report.conflicts.map((c) => c.id),
    metrics: {
      ...(report.facts.k8s
        ? {
            k8sGraceSec: report.facts.k8s.terminationGracePeriodSec,
            k8sPreStopSec: report.facts.k8s.preStopSec,
            k8sHeadroomMi: report.facts.k8s.headroomMi,
          }
        : {}),
      ...(report.facts.spring
        ? {
            springGraceSec: report.facts.spring.gracefulTimeoutSec,
            hikariMaxPool: report.facts.spring.hikariMaxPoolSize,
            tomcatMaxThreads: report.facts.spring.tomcatMaxThreads,
          }
        : {}),
      ...(report.facts.timeout
        ? { retryAmplification: report.facts.timeout.retryAmplificationFactor }
        : {}),
      ...(report.facts.gc
        ? {
            gcMaxPauseMs: report.facts.gc.maxPauseMs,
            gcP95PauseMs: report.facts.gc.p95PauseMs,
            gcFullGcCount: report.facts.gc.fullGcCount,
          }
        : {}),
      ...(report.facts.ddl ? { ddlLockingCount: report.facts.ddl.lockingDdlCount } : {}),
      ...(report.facts.explain ? { explainFullScanCount: report.facts.explain.fullScanCount } : {}),
      ...(report.facts.jstack ? { jstackDeadlockCount: report.facts.jstack.deadlockCount } : {}),
    },
  };
}

export interface SnapshotDiff {
  criticalDelta: number;
  warnDelta: number;
  infoDelta: number;
  conflictDelta: number;
  gcMaxPauseDeltaMs: number | null;
  retryAmpDelta: number | null;
}

export function diffSnapshots(base: SanitizedSnapshot, current: PreflightReport): SnapshotDiff {
  const gcMaxPauseDeltaMs =
    base.metrics.gcMaxPauseMs != null && current.facts.gc
      ? Math.round((current.facts.gc.maxPauseMs - base.metrics.gcMaxPauseMs) * 10) / 10
      : null;
  const retryAmpDelta =
    base.metrics.retryAmplification != null && current.facts.timeout
      ? Math.round((current.facts.timeout.retryAmplificationFactor - base.metrics.retryAmplification) * 10) / 10
      : null;

  return {
    criticalDelta: current.counts.critical - base.counts.critical,
    warnDelta: current.counts.warn - base.counts.warn,
    infoDelta: current.counts.info - base.counts.info,
    conflictDelta: current.conflicts.length - base.conflictIds.length,
    gcMaxPauseDeltaMs,
    retryAmpDelta,
  };
}

export function loadSanitizedSnapshots(): SanitizedSnapshot[] {
  if (typeof window === 'undefined' || !window.localStorage) return [];
  try {
    const raw = window.localStorage.getItem(SNAPSHOT_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed.slice(0, MAX_SNAPSHOTS) as SanitizedSnapshot[]) : [];
  } catch {
    return [];
  }
}

export function saveSanitizedSnapshot(snapshot: SanitizedSnapshot): SanitizedSnapshot[] {
  const existing = loadSanitizedSnapshots();
  const next = [snapshot, ...existing.filter((s) => s.id !== snapshot.id)].slice(0, MAX_SNAPSHOTS);
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      window.localStorage.setItem(SNAPSHOT_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore quota or storage restriction errors
    }
  }
  return next;
}

export function deleteSanitizedSnapshot(id: string): SanitizedSnapshot[] {
  const next = loadSanitizedSnapshots().filter((s) => s.id !== id);
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      window.localStorage.setItem(SNAPSHOT_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore
    }
  }
  return next;
}

export function clearSanitizedSnapshots(): void {
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      window.localStorage.removeItem(SNAPSHOT_STORAGE_KEY);
    } catch {
      // Ignore
    }
  }
}
