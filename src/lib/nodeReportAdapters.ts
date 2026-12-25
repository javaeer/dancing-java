/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type { ExplainAnalysisResult as ExplainResult } from './explainAnalyzer';
import type { JstackAnalysisResult as JstackResult } from './jstackAnalyzer';
import type { AnalysisResult as K8sAnalysisResult } from './k8sAnalyzer';
import type {
  ExplainFacts,
  JstackFacts,
  K8sFacts,
  NodeReportSummary,
} from './preflightTypes';

export function adaptK8sResult(k8: K8sAnalysisResult): {
  summary: NodeReportSummary;
  facts: K8sFacts | null;
  hasError: boolean;
} {
  const pm = k8.memoryBudgets[0] ?? null;
  const ps = k8.shutdownBudgets[0] ?? null;
  const hasError = k8.notices.some((n) => n.level === 'error');
  const status =
    k8.workloadCount === 0 && !hasError
      ? 'idle'
      : hasError
        ? 'error'
        : k8.counts.critical > 0 || k8.counts.warn > 0
          ? 'risk'
          : 'pass';

  return {
    hasError,
    summary: {
      nodeId: 'k8s',
      status,
      counts: k8.counts,
      passedRuleCount: k8.passedRuleCount,
      totalRuleCount: k8.totalRuleCount,
      headline:
        status === 'idle'
          ? '待载入 K8s YAML'
          : hasError
            ? k8.notices.find((n) => n.level === 'error')?.message ?? 'YAML 解析失败'
            : `${k8.workloadCount} 工作负载 · 停机 ${ps ? `${ps.serialTotalSec}/${ps.gracePeriodSec}s` : '-'}`,
      findings: k8.findings.map((f) => ({
        ruleId: f.ruleId,
        severity: f.severity,
        group: f.group,
        location: `${f.workloadName} (第 ${f.line} 行)`,
        title: f.title,
      })),
      hasError,
    },
    facts:
      k8.workloadCount > 0
        ? {
            workloadCount: k8.workloadCount,
            terminationGracePeriodSec: ps?.gracePeriodSec ?? null,
            preStopSec: ps?.preStopSec ?? null,
            memoryLimitMi: pm?.limitMi ?? null,
            estimatedHeapMi: pm?.estimatedHeapMi ?? null,
            replicas: null,
            headroomMi: pm?.headroomMi ?? null,
            willSigkill: ps?.willSigkill ?? false,
          }
        : null,
  };
}

export function adaptExplainResult(ex: ExplainResult): {
  summary: NodeReportSummary;
  facts: ExplainFacts | null;
  hasError: boolean;
} {
  const hasError = ex.notices.some((n) => n.level === 'error');
  const fullScanCount = ex.findings.filter((f) => f.ruleId === 'full-table-scan').length;
  const status =
    ex.rows.length === 0 && !hasError
      ? 'idle'
      : hasError
        ? 'error'
        : ex.counts.critical > 0 || ex.counts.warn > 0
          ? 'risk'
          : 'pass';

  return {
    hasError,
    summary: {
      nodeId: 'explain',
      status,
      counts: ex.counts,
      passedRuleCount: ex.passedRuleCount,
      totalRuleCount: ex.totalRuleCount,
      headline:
        status === 'idle'
          ? '待载入 EXPLAIN 输出'
          : hasError
            ? ex.notices.find((n) => n.level === 'error')?.message ?? 'EXPLAIN 解析失败'
            : `${ex.rows.length} 步 · 全扫 ${fullScanCount} · 覆盖 ${ex.coveringCount}`,
      findings: ex.findings.map((f) => ({
        ruleId: f.ruleId,
        severity: f.severity,
        group: f.group,
        location: f.table,
        title: f.title,
      })),
      hasError,
    },
    facts:
      ex.rows.length > 0
        ? {
            rowCount: ex.rows.length,
            fullScanCount,
            hasJoinBuffer: ex.findings.some((f) => f.ruleId === 'join-buffer'),
            coveringCount: ex.coveringCount,
            tableNames: Array.from(new Set(ex.rows.map((r) => r.table))),
          }
        : null,
  };
}

export function adaptJstackResult(js: JstackResult): {
  summary: NodeReportSummary;
  facts: JstackFacts | null;
  hasError: boolean;
} {
  const hasError = js.notices.some((n) => n.level === 'error');
  const status =
    js.totalThreads === 0 && !hasError
      ? 'idle'
      : hasError
        ? 'error'
        : js.counts.critical > 0 || js.counts.warn > 0
          ? 'risk'
          : 'pass';

  return {
    hasError,
    summary: {
      nodeId: 'jstack',
      status,
      counts: js.counts,
      passedRuleCount: Math.max(0, 5 - new Set(js.findings.map((f) => f.ruleId)).size),
      totalRuleCount: 5,
      headline:
        status === 'idle'
          ? '待载入 jstack 输出'
          : hasError
            ? js.notices.find((n) => n.level === 'error')?.message ?? 'jstack 解析失败'
            : `${js.totalThreads} 线程 · 死锁 ${js.deadlocks.length} · BLOCKED ${js.stateCounts.BLOCKED}`,
      findings: js.findings.map((f) => ({
        ruleId: f.ruleId,
        severity: f.severity,
        group: f.group,
        location: f.group,
        title: f.title,
      })),
      hasError,
    },
    facts:
      js.totalThreads > 0
        ? {
            totalThreads: js.totalThreads,
            blockedCount: js.stateCounts.BLOCKED,
            runnableCount: js.stateCounts.RUNNABLE,
            deadlockCount: js.deadlocks.length,
            maxWaitersOnSingleLock: js.lockHotspots[0]?.waiters.length ?? 0,
          }
        : null,
  };
}
