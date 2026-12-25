/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type { TopicId } from '../data/topics';

export type DiagnosticNodeId =
  | 'spring'
  | 'k8s'
  | 'docker'
  | 'jvm'
  | 'deps'
  | 'timeout'
  | 'mq'
  | 'gc'
  | 'jstack'
  | 'ddl'
  | 'explain'
  | 'java';

export type DiagnosticTabId = 'overview' | DiagnosticNodeId;

export type PreflightSeverity = 'critical' | 'warn' | 'info';

export type NodeLifecycleStage = '配置与容器' | '流量与消息' | '运行时与GC' | '数据存储';

export type NodeCheckStatus = 'idle' | 'pass' | 'risk' | 'error';

export interface UnifiedFinding {
  nodeId: DiagnosticNodeId;
  ruleId: string;
  severity: PreflightSeverity;
  group: string;
  location: string;
  title: string;
  evidence: string;
  why: string;
  remediation: string;
  verifyCmd: string;
  relatedTopicId: TopicId;
}

export interface K8sFacts {
  workloadCount: number;
  terminationGracePeriodSec: number | null;
  preStopSec: number | null;
  memoryLimitMi: number | null;
  estimatedHeapMi: number | null;
  replicas: number | null;
  headroomMi: number | null;
  willSigkill: boolean;
}

export interface SpringFacts {
  gracefulEnabled: boolean;
  gracefulTimeoutSec: number | null;
  tomcatMaxThreads: number | null;
  hikariMaxPoolSize: number | null;
  hikariConnTimeoutMs: number | null;
  httpClientReadTimeoutMs: number | null;
  virtualThreadsEnabled: boolean;
  openInViewEnabled: boolean | null;
}

export interface TimeoutFacts {
  upstreamTimeoutMs: number;
  gatewayTimeoutMs: number;
  serviceReadTimeoutMs: number;
  dbAcquireTimeoutMs: number;
  retryAmplificationFactor: number;
  inversionCount: number;
  hasInversion: boolean;
}

export interface GcFacts {
  collectorType: 'G1' | 'ZGC' | 'Parallel' | 'CMS' | 'Unknown';
  jdkGeneration: 'JDK8' | 'Unified' | 'Unknown';
  pauseCount: number;
  maxPauseMs: number;
  p95PauseMs: number;
  fullGcCount: number;
  evacuationFailureCount: number;
  humongousCount: number;
  humongousRatioPct: number;
  truncated: boolean;
}

export interface DdlFacts {
  statementCount: number;
  lockingDdlCount: number;
  tableNames: string[];
}

export interface ExplainFacts {
  rowCount: number;
  fullScanCount: number;
  hasJoinBuffer: boolean;
  coveringCount: number;
  tableNames: string[];
}

export interface JstackFacts {
  totalThreads: number;
  blockedCount: number;
  runnableCount: number;
  deadlockCount: number;
  maxWaitersOnSingleLock: number;
}

export interface DockerFacts {
  baseImageKind: 'distroless' | 'alpine' | 'jre-slim' | 'jdk' | 'unknown';
  jdkMajorHint: number | null;
  isRootUser: boolean;
  isShellEntrypoint: boolean;
  hasMultiStage: boolean;
  hasLatestTag: boolean;
  hasHealthcheck: boolean;
}

export interface JvmFacts {
  collector: 'G1' | 'ZGC' | 'Parallel' | 'CMS' | 'Serial' | 'Unknown';
  detectedJdkTarget: number | null;
  xmxMi: number | null;
  xmsMi: number | null;
  maxRamPercentage: number | null;
  directMemMi: number | null;
  hasHeapDump: boolean;
  hasExitOnOom: boolean;
  hasGcLog: boolean;
  hasUnifiedGcLog: boolean;
  hasLegacyGcLog: boolean;
  hasJdwp: boolean;
  hasUnauthJmx: boolean;
}

export interface DepsFacts {
  springBootMajor: number | null;
  dependencyCount: number;
  criticalBaselineCount: number;
  loggingBindings: string[];
  hasJavaxJakartaMix: boolean;
  hasDynamicVersion: boolean;
}

export interface MqFacts {
  broker: 'kafka' | 'rabbitmq' | 'both' | 'unknown';
  acks: string | null;
  autoCommitEnabled: boolean | null;
  maxPollRecords: number | null;
  maxPollIntervalMs: number | null;
  prefetch: number | null;
  publisherConfirmEnabled: boolean;
}

export interface JavaCodeFacts {
  fileCount: number;
  txSelfCallCount: number;
  restTemplateNoTimeoutCount: number;
  unboundedPoolCount: number;
  unsafeDateFormatCount: number;
}

export interface ExtractedFacts {
  k8s?: K8sFacts;
  spring?: SpringFacts;
  docker?: DockerFacts;
  jvm?: JvmFacts;
  deps?: DepsFacts;
  timeout?: TimeoutFacts;
  mq?: MqFacts;
  gc?: GcFacts;
  ddl?: DdlFacts;
  explain?: ExplainFacts;
  jstack?: JstackFacts;
  java?: JavaCodeFacts;
}

export interface CrossNodeConflict {
  id: string;
  severity: PreflightSeverity;
  title: string;
  nodes: DiagnosticNodeId[];
  evidence: string;
  why: string;
  action: string;
}

export interface NodeReportSummary {
  nodeId: DiagnosticNodeId;
  status: NodeCheckStatus;
  counts: { critical: number; warn: number; info: number };
  passedRuleCount: number;
  totalRuleCount: number;
  headline: string;
  findings: Array<{
    ruleId: string;
    severity: PreflightSeverity;
    group: string;
    location: string;
    title: string;
  }>;
  hasError: boolean;
}

export interface PreflightReport {
  schemaVersion: '1.0';
  generatedAt: string;
  checkedNodeCount: number;
  totalNodeCount: number;
  counts: { critical: number; warn: number; info: number };
  nodes: Record<DiagnosticNodeId, NodeReportSummary>;
  conflicts: CrossNodeConflict[];
  facts: ExtractedFacts;
}

/**
 * Strict allowlisted snapshot persisted only when the user explicitly opts in.
 * Structurally forbids raw YAML, SQL, GC logs, stack traces, or env secret values.
 */
export interface SanitizedSnapshot {
  id: string;
  label: string;
  serviceName?: string;
  appVersion?: string;
  savedAt: string;
  checkedNodeCount: number;
  counts: { critical: number; warn: number; info: number };
  nodeCounts: Record<DiagnosticNodeId, { status: NodeCheckStatus; critical: number; warn: number; info: number }>;
  conflictIds: string[];
  metrics: {
    k8sGraceSec?: number | null;
    k8sPreStopSec?: number | null;
    k8sHeadroomMi?: number | null;
    springGraceSec?: number | null;
    hikariMaxPool?: number | null;
    tomcatMaxThreads?: number | null;
    retryAmplification?: number;
    gcMaxPauseMs?: number;
    gcP95PauseMs?: number;
    gcFullGcCount?: number;
    ddlLockingCount?: number;
    explainFullScanCount?: number;
    jstackDeadlockCount?: number;
    dockerJdkMajor?: number | null;
    jvmXmxMi?: number | null;
    jvmMaxRamPct?: number | null;
    depsCount?: number;
    depsCriticalBaselineCount?: number;
    mqMaxPollRecords?: number | null;
    mqPrefetch?: number | null;
    javaUnboundedPoolCount?: number;
    javaNoTimeoutCount?: number;
  };
}

export interface NodeMeta {
  id: DiagnosticNodeId;
  label: string;
  shortLabel: string;
  stage: NodeLifecycleStage;
  sublabel: string;
  summaryHint: string;
}

export const DIAGNOSTIC_NODE_ORDER: DiagnosticNodeId[] = [
  'spring',
  'k8s',
  'docker',
  'jvm',
  'deps',
  'timeout',
  'mq',
  'gc',
  'jstack',
  'ddl',
  'explain',
  'java',
];

export const DIAGNOSTIC_NODE_META: Record<DiagnosticNodeId, NodeMeta> = {
  spring: {
    id: 'spring',
    label: 'Spring Boot 配置',
    shortLabel: 'Spring 配置',
    stage: '配置与容器',
    sublabel: 'Graceful · 连接池 · 安全',
    summaryHint: '同步停机窗口与线程/连接池参数至 K8s 与超时节点',
  },
  k8s: {
    id: 'k8s',
    label: 'K8s / JVM / Spring YAML',
    shortLabel: 'K8s YAML',
    stage: '配置与容器',
    sublabel: '14 规则 · Diff 补丁',
    summaryHint: '优雅停机预算、cgroup 堆外安全余量、探针与 PDB',
  },
  docker: {
    id: 'docker',
    label: 'Dockerfile 镜像构建',
    shortLabel: 'Dockerfile',
    stage: '配置与容器',
    sublabel: 'SIGTERM · 非 root · 分层',
    summaryHint: '检测 shell ENTRYPOINT 吞信号、root 用户、浮动标签与凭据',
  },
  jvm: {
    id: 'jvm',
    label: 'JVM 启动参数',
    shortLabel: 'JVM 参数',
    stage: '配置与容器',
    sublabel: 'GC 冲突 · 兼容 · OOM 取证',
    summaryHint: '识别移除参数、回收器冲突、调试端口与容器内存比例',
  },
  deps: {
    id: 'deps',
    label: 'Maven / Gradle 依赖体检',
    shortLabel: '依赖体检',
    stage: '配置与容器',
    sublabel: '高危基线 · 冲突 · Boot3',
    summaryHint: '静态筛查旧版高危基线、SLF4J 多绑定与 javax/jakarta 混用',
  },
  timeout: {
    id: 'timeout',
    label: '全链路超时与重试预算',
    shortLabel: '超时预算',
    stage: '流量与消息',
    sublabel: '对齐条 · 重试放大',
    summaryHint: '检测上游/下游超时倒挂与多层重试乘法雪崩',
  },
  mq: {
    id: 'mq',
    label: 'MQ 消费与可靠性配置',
    shortLabel: 'MQ 配置',
    stage: '流量与消息',
    sublabel: 'Kafka · RabbitMQ',
    summaryHint: '防丢消息、自动提交、Rebalance 预算与无界 prefetch 检查',
  },
  gc: {
    id: 'gc',
    label: 'GC 日志分析',
    shortLabel: 'GC 日志',
    stage: '运行时与GC',
    sublabel: 'G1 / ZGC · 停顿分布',
    summaryHint: 'JDK 8–21 停顿 P95/P99、Humongous、Full GC 诊断',
  },
  jstack: {
    id: 'jstack',
    label: 'jstack 线程栈分析',
    shortLabel: 'jstack',
    stage: '运行时与GC',
    sublabel: '死锁环 · 锁热点',
    summaryHint: '状态分布、死锁环检测、锁竞争堆积与 Arthas 命令',
  },
  ddl: {
    id: 'ddl',
    label: 'MySQL DDL / 迁移体检',
    shortLabel: 'MySQL DDL',
    stage: '数据存储',
    sublabel: '锁表风险 · 索引规范',
    summaryHint: 'Flyway/ALTER TABLE 锁表评估、字符集与冗余索引',
  },
  explain: {
    id: 'explain',
    label: 'MySQL EXPLAIN 诊断',
    shortLabel: 'EXPLAIN',
    stage: '数据存储',
    sublabel: '表格 / TSV / JSON',
    summaryHint: '全表扫描、Join Buffer、Filesort 与覆盖索引检查',
  },
  java: {
    id: 'java',
    label: 'Java 源码静态体检',
    shortLabel: 'Java 源码',
    stage: '运行时与GC',
    sublabel: '事务代理 · 无界池 · 超时',
    summaryHint: '启发式扫描 @Transactional 自调用、RestTemplate 无超时与 Executors OOM',
  },
};
