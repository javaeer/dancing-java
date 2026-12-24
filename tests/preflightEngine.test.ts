import { describe, expect, it } from 'vitest';
import {
  buildPreflightMarkdownReport,
  buildPreflightSanitizedSummary,
  buildUnifiedPreflightReport,
  createInitialNodeSummaries,
  diffSnapshots,
  evaluateCrossNodeConflicts,
  projectToSanitizedSnapshot,
} from '../src/lib/preflightEngine';
import type { ExtractedFacts } from '../src/lib/preflightTypes';

describe('Pre-flight cross-node engine & sanitized snapshot store', () => {
  it('detects all key cross-node conflicts across Spring, K8s, Timeout, GC, DDL, and EXPLAIN', () => {
    const facts: ExtractedFacts = {
      spring: {
        gracefulEnabled: true,
        gracefulTimeoutSec: 45,
        tomcatMaxThreads: 300,
        hikariMaxPoolSize: 10,
        hikariConnTimeoutMs: 5000,
        httpClientReadTimeoutMs: 3000,
        virtualThreadsEnabled: false,
        openInViewEnabled: false,
      },
      k8s: {
        workloadCount: 1,
        terminationGracePeriodSec: 30,
        preStopSec: 15,
        memoryLimitMi: 2048,
        estimatedHeapMi: 1800,
        replicas: 2,
        headroomMi: 248,
        willSigkill: true,
      },
      timeout: {
        upstreamTimeoutMs: 5000,
        gatewayTimeoutMs: 3000,
        serviceReadTimeoutMs: 3000,
        dbAcquireTimeoutMs: 5000,
        retryAmplificationFactor: 12,
        inversionCount: 2,
        hasInversion: true,
      },
      gc: {
        collectorType: 'G1',
        jdkGeneration: 'Unified',
        pauseCount: 10,
        maxPauseMs: 900,
        p95PauseMs: 420,
        fullGcCount: 2,
        evacuationFailureCount: 1,
        humongousCount: 3,
        humongousRatioPct: 30,
        truncated: false,
      },
      ddl: { statementCount: 2, lockingDdlCount: 1, tableNames: ['orders'] },
      explain: { rowCount: 1, fullScanCount: 1, hasJoinBuffer: false, coveringCount: 0, tableNames: ['orders'] },
    };

    const conflicts = evaluateCrossNodeConflicts(facts);
    const ids = new Set(conflicts.map((c) => c.id));
    expect(ids.has('cross-shutdown-gap')).toBe(true);
    expect(ids.has('cross-pool-thread-mismatch')).toBe(true);
    expect(ids.has('cross-hikari-exceeds-read-timeout')).toBe(true);
    expect(ids.has('cross-retry-storm-db')).toBe(true);
    expect(ids.has('cross-gc-mem-headroom')).toBe(true);
    expect(ids.has('cross-ddl-explain-order')).toBe(true);

    const summaries = createInitialNodeSummaries();
    summaries.spring.status = 'risk';
    summaries.spring.counts.warn = 1;
    const report = buildUnifiedPreflightReport(summaries, facts, conflicts);
    expect(report.checkedNodeCount).toBe(1);
    expect(buildPreflightMarkdownReport(report)).toContain('跨节点联动冲突');
    expect(buildPreflightSanitizedSummary(report)).toContain('已脱敏');
  });

  it('projects strictly allowlisted SanitizedSnapshot without leaking raw text/secrets and diffs accurately', () => {
    const summaries = createInitialNodeSummaries();
    summaries.spring = {
      nodeId: 'spring',
      status: 'risk',
      counts: { critical: 1, warn: 2, info: 0 },
      passedRuleCount: 7,
      totalRuleCount: 10,
      headline: 'test',
      findings: [
        {
          ruleId: 'spring-plain-secret',
          severity: 'critical',
          group: '安全暴露',
          location: 'spring.datasource.password',
          title: '明文凭证',
        },
      ],
      hasError: false,
    };
    const reportA = buildUnifiedPreflightReport(
      summaries,
      { gc: { collectorType: 'G1', jdkGeneration: 'Unified', pauseCount: 5, maxPauseMs: 500, p95PauseMs: 200, fullGcCount: 1, evacuationFailureCount: 0, humongousCount: 1, humongousRatioPct: 20, truncated: false } },
      []
    );
    const snap = projectToSanitizedSnapshot(reportA, '整改前');
    const serialized = JSON.stringify(snap);
    expect(serialized).not.toContain('findings');
    expect(serialized).not.toContain('password');

    const cleanSummaries = createInitialNodeSummaries();
    const reportB = buildUnifiedPreflightReport(
      cleanSummaries,
      { gc: { collectorType: 'G1', jdkGeneration: 'Unified', pauseCount: 5, maxPauseMs: 120, p95PauseMs: 60, fullGcCount: 0, evacuationFailureCount: 0, humongousCount: 0, humongousRatioPct: 0, truncated: false } },
      []
    );
    const diff = diffSnapshots(snap, reportB);
    expect(diff.criticalDelta).toBe(-1);
    expect(diff.warnDelta).toBe(-2);
    expect(diff.gcMaxPauseDeltaMs).toBe(-380);
  });
});
