import { describe, expect, it } from 'vitest';
import {
  buildPreflightMarkdownReport,
  buildPreflightSanitizedSummary,
  buildTrendMarkdownTable,
  buildUnifiedPreflightReport,
  createInitialNodeSummaries,
  diffSnapshots,
  evaluateCrossNodeConflicts,
  parseImportedSnapshotJson,
  projectToSanitizedSnapshot,
  sanitizeReportForExport,
  validateAndSanitizeSnapshot,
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

  it('detects new cross-node conflicts across docker, jvm, deps, mq, spring, k8s, timeout, and gc', () => {
    const facts: ExtractedFacts = {
      spring: {
        gracefulEnabled: false,
        gracefulTimeoutSec: null,
        tomcatMaxThreads: 200,
        hikariMaxPoolSize: 20,
        hikariConnTimeoutMs: 2000,
        httpClientReadTimeoutMs: 2000,
        virtualThreadsEnabled: false,
        openInViewEnabled: false,
      },
      k8s: {
        workloadCount: 1,
        terminationGracePeriodSec: 30,
        preStopSec: 10,
        memoryLimitMi: 2048,
        estimatedHeapMi: 1400,
        replicas: 2,
        headroomMi: 648,
        willSigkill: false,
      },
      docker: {
        baseImageKind: 'jdk',
        jdkMajorHint: 21,
        isRootUser: true,
        isShellEntrypoint: true,
        hasMultiStage: false,
        hasLatestTag: false,
        hasHealthcheck: false,
      },
      jvm: {
        collector: 'CMS',
        detectedJdkTarget: 8,
        xmxMi: 1800,
        xmsMi: 1800,
        maxRamPercentage: null,
        directMemMi: null,
        hasHeapDump: false,
        hasExitOnOom: false,
        hasGcLog: true,
        hasUnifiedGcLog: false,
        hasLegacyGcLog: true,
        hasJdwp: false,
        hasUnauthJmx: false,
      },
      deps: {
        springBootMajor: 3,
        dependencyCount: 4,
        criticalBaselineCount: 0,
        loggingBindings: ['logback-classic'],
        hasJavaxJakartaMix: false,
        hasDynamicVersion: false,
      },
      timeout: {
        upstreamTimeoutMs: 5000,
        gatewayTimeoutMs: 4000,
        serviceReadTimeoutMs: 1000,
        dbAcquireTimeoutMs: 500,
        retryAmplificationFactor: 1,
        inversionCount: 0,
        hasInversion: false,
      },
      mq: {
        broker: 'kafka',
        acks: 'all',
        autoCommitEnabled: false,
        maxPollRecords: 100,
        maxPollIntervalMs: 30000,
        prefetch: null,
        publisherConfirmEnabled: false,
      },
      gc: {
        collectorType: 'G1',
        jdkGeneration: 'Unified',
        pauseCount: 5,
        maxPauseMs: 300,
        p95PauseMs: 150,
        fullGcCount: 1,
        evacuationFailureCount: 0,
        humongousCount: 0,
        humongousRatioPct: 0,
        truncated: false,
      },
    };

    const conflicts = evaluateCrossNodeConflicts(facts);
    const ids = new Set(conflicts.map((c) => c.id));
    expect(ids.has('cross-docker-shell-sigterm')).toBe(true);
    expect(ids.has('cross-docker-jvm-jdk-mismatch')).toBe(true);
    expect(ids.has('cross-jvm-k8s-headroom')).toBe(true);
    expect(ids.has('cross-jvm-gc-mismatch')).toBe(true);
    expect(ids.has('cross-deps-boot3-jdk')).toBe(true);
    expect(ids.has('cross-mq-timeout-rebalance')).toBe(true);
    expect(ids.has('cross-mq-spring-grace')).toBe(true);
  });

  it('rejects malformed or injected fields on snapshot import and strips table names when requested', () => {
    expect(parseImportedSnapshotJson('{bad-json').snapshot).toBeNull();
    expect(parseImportedSnapshotJson('{"foo":"bar"}').snapshot).toBeNull();

    const sanitized = validateAndSanitizeSnapshot({
      id: 'snap_test',
      label: 'imported',
      savedAt: '2026-12-24T00:00:00Z',
      checkedNodeCount: 2,
      counts: { critical: 1, warn: 0, info: 0 },
      rawSecret: 'SHOULD_BE_DROPPED',
      findings: [{ title: 'raw leak' }],
      conflictIds: ['cross-shutdown-gap', 'invalid space id!'],
      metrics: {
        k8sGraceSec: 30,
        evilKey: 'DROP_ME',
      },
    });
    expect(sanitized).not.toBeNull();
    expect(JSON.stringify(sanitized)).not.toContain('SHOULD_BE_DROPPED');
    expect(JSON.stringify(sanitized)).not.toContain('raw leak');
    expect(JSON.stringify(sanitized)).not.toContain('evilKey');
    expect(sanitized?.conflictIds).toEqual(['cross-shutdown-gap']);
    expect(sanitized?.metrics.k8sGraceSec).toBe(30);

    const summaries = createInitialNodeSummaries();
    summaries.ddl = {
      nodeId: 'ddl',
      status: 'risk',
      counts: { critical: 0, warn: 1, info: 0 },
      passedRuleCount: 3,
      totalRuleCount: 4,
      headline: 'ddl',
      findings: [
        { ruleId: 'ddl-lock', severity: 'warn', group: '锁表', location: 'orders_secret_table', title: '锁表风险' },
      ],
      hasError: false,
    };
    const report = buildUnifiedPreflightReport(
      summaries,
      {
        ddl: { statementCount: 1, lockingDdlCount: 1, tableNames: ['orders_secret_table'] },
        explain: { rowCount: 1, fullScanCount: 1, hasJoinBuffer: false, coveringCount: 0, tableNames: ['pay_secret'] },
      },
      []
    );
    const stripped = sanitizeReportForExport(report, { stripTableNames: true });
    expect(stripped.facts.ddl?.tableNames).toEqual(['<table_1>']);
    expect(stripped.facts.explain?.tableNames).toEqual(['<table_1>']);
    expect(stripped.nodes.ddl.findings[0].location).toBe('<redacted>');
    expect(JSON.stringify(stripped)).not.toContain('orders_secret_table');
  });

  it('detects Java cross-node conflicts and builds multi-release trend markdown per service', () => {
    const conflicts = evaluateCrossNodeConflicts({
      java: {
        fileCount: 2,
        txSelfCallCount: 1,
        restTemplateNoTimeoutCount: 1,
        unboundedPoolCount: 1,
        unsafeDateFormatCount: 0,
      },
      timeout: {
        upstreamTimeoutMs: 5000,
        gatewayTimeoutMs: 4000,
        serviceReadTimeoutMs: 2500,
        dbAcquireTimeoutMs: 1000,
        retryAmplificationFactor: 2,
        inversionCount: 0,
        hasInversion: false,
      },
      k8s: {
        workloadCount: 1,
        terminationGracePeriodSec: 30,
        preStopSec: 10,
        memoryLimitMi: 2048,
        estimatedHeapMi: 1700,
        replicas: 2,
        headroomMi: 348,
        willSigkill: false,
      },
    });
    const ids = new Set(conflicts.map((c) => c.id));
    expect(ids.has('cross-java-resttemplate-timeout')).toBe(true);
    expect(ids.has('cross-java-pool-k8s-oom')).toBe(true);

    const summaries = createInitialNodeSummaries();
    const r = buildUnifiedPreflightReport(summaries, {}, []);
    const s1 = projectToSanitizedSnapshot(r, 'first', { serviceName: 'order-api', appVersion: 'v1.0' });
    const s2 = projectToSanitizedSnapshot(r, 'second', { serviceName: 'user-api', appVersion: 'v2.0' });
    expect(s1.serviceName).toBe('order-api');
    expect(s1.appVersion).toBe('v1.0');

    const md = buildTrendMarkdownTable([s1, s2], 'order-api');
    expect(md).toContain('order-api');
    expect(md).toContain('v1.0');
    expect(md).not.toContain('user-api');
  });
});
