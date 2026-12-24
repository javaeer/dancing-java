/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type { TopicId } from '../data/topics';
import type { NodeReportSummary, PreflightSeverity, TimeoutFacts } from './preflightTypes';

export interface TimeoutChainInput {
  /** Edge / CDN / Load Balancer read timeout (ms) */
  upstreamTimeoutMs: number;
  /** API Gateway / Ingress proxy_read_timeout (ms) */
  gatewayTimeoutMs: number;
  /** Gateway retry attempts (0 = no retry) */
  gatewayRetries: number;
  /** Internal Feign / RestClient / WebClient read timeout (ms) */
  serviceReadTimeoutMs: number;
  /** Service client retry attempts (0 = no retry) */
  serviceRetries: number;
  /** Downstream service handler / JDBC Socket timeout (ms) */
  jdbcSocketTimeoutMs: number;
  /** HikariCP acquire connection timeout (ms) */
  dbAcquireTimeoutMs: number;
  /** Downstream ORM/driver retry attempts (0 = no retry) */
  downstreamRetries: number;
}

export interface TimeoutFinding {
  ruleId: string;
  severity: PreflightSeverity;
  group: '超时倒挂' | '重试放大' | '连接池预算';
  title: string;
  evidence: string;
  why: string;
  suggestion: string;
  verifyCmd: string;
  relatedTopicId: TopicId;
}

export interface TimeoutLayerBar {
  id: string;
  label: string;
  timeoutMs: number;
  retries: number;
  inverted: boolean;
}

export interface TimeoutPreset {
  id: string;
  label: string;
  summary: string;
  input: TimeoutChainInput;
}

export interface TimeoutAnalysisResult {
  layers: TimeoutLayerBar[];
  findings: TimeoutFinding[];
  facts: TimeoutFacts;
  retryAmplificationFactor: number;
  maxWorstCaseMs: number;
  counts: { critical: number; warn: number; info: number };
  passedRuleCount: number;
  totalRuleCount: number;
}

export const TOTAL_TIMEOUT_RULES = 5;

export const TIMEOUT_PRESETS: TimeoutPreset[] = [
  {
    id: 'retry-storm',
    label: '多层重试雪崩 + 倒挂',
    summary: '网关 3s < 下游 5s，叠加 2×2×1 重试放大导致 18 倍流量风暴',
    input: {
      upstreamTimeoutMs: 5000,
      gatewayTimeoutMs: 3000,
      gatewayRetries: 2,
      serviceReadTimeoutMs: 5000,
      serviceRetries: 2,
      jdbcSocketTimeoutMs: 10000,
      dbAcquireTimeoutMs: 6000,
      downstreamRetries: 1,
    },
  },
  {
    id: 'hikari-inversion',
    label: '数据库连接超时倒挂',
    summary: '服务读取超时 2s 但 HikariCP 仍等 5s 取连接，造成无效线程占满',
    input: {
      upstreamTimeoutMs: 8000,
      gatewayTimeoutMs: 5000,
      gatewayRetries: 0,
      serviceReadTimeoutMs: 2000,
      serviceRetries: 1,
      jdbcSocketTimeoutMs: 4000,
      dbAcquireTimeoutMs: 5000,
      downstreamRetries: 0,
    },
  },
  {
    id: 'clean-chain',
    label: '严格递减基线（正例）',
    summary: '外宽内紧（10s > 8s > 4s > 2s/1s），仅单层幂等重试',
    input: {
      upstreamTimeoutMs: 10000,
      gatewayTimeoutMs: 8000,
      gatewayRetries: 0,
      serviceReadTimeoutMs: 4000,
      serviceRetries: 1,
      jdbcSocketTimeoutMs: 2000,
      dbAcquireTimeoutMs: 1000,
      downstreamRetries: 0,
    },
  },
];

export function analyzeTimeoutChain(input: TimeoutChainInput): TimeoutAnalysisResult {
  const safe = {
    upstreamTimeoutMs: Math.max(100, input.upstreamTimeoutMs),
    gatewayTimeoutMs: Math.max(100, input.gatewayTimeoutMs),
    gatewayRetries: Math.max(0, Math.min(10, Math.round(input.gatewayRetries))),
    serviceReadTimeoutMs: Math.max(100, input.serviceReadTimeoutMs),
    serviceRetries: Math.max(0, Math.min(10, Math.round(input.serviceRetries))),
    jdbcSocketTimeoutMs: Math.max(100, input.jdbcSocketTimeoutMs),
    dbAcquireTimeoutMs: Math.max(100, input.dbAcquireTimeoutMs),
    downstreamRetries: Math.max(0, Math.min(10, Math.round(input.downstreamRetries))),
  };

  const gwInv = safe.gatewayTimeoutMs >= safe.upstreamTimeoutMs;
  const svcInv = safe.serviceReadTimeoutMs >= safe.gatewayTimeoutMs;
  const jdbcInv = safe.jdbcSocketTimeoutMs >= safe.serviceReadTimeoutMs;
  const dbAcqInv = safe.dbAcquireTimeoutMs >= safe.serviceReadTimeoutMs;

  const layers: TimeoutLayerBar[] = [
    { id: 'upstream', label: '入口 LB / CDN', timeoutMs: safe.upstreamTimeoutMs, retries: 0, inverted: false },
    { id: 'gateway', label: 'API 网关 / Ingress', timeoutMs: safe.gatewayTimeoutMs, retries: safe.gatewayRetries, inverted: gwInv },
    { id: 'service', label: 'Feign / HTTP 客户端', timeoutMs: safe.serviceReadTimeoutMs, retries: safe.serviceRetries, inverted: svcInv },
    { id: 'jdbc', label: 'JDBC Socket 超时', timeoutMs: safe.jdbcSocketTimeoutMs, retries: safe.downstreamRetries, inverted: jdbcInv },
    { id: 'hikari', label: 'HikariCP 取连接', timeoutMs: safe.dbAcquireTimeoutMs, retries: 0, inverted: dbAcqInv },
  ];

  const findings: TimeoutFinding[] = [];

  if (gwInv || svcInv || jdbcInv) {
    const pairs: string[] = [];
    if (gwInv) pairs.push(`网关(${safe.gatewayTimeoutMs}ms) ≥ LB(${safe.upstreamTimeoutMs}ms)`);
    if (svcInv) pairs.push(`Feign(${safe.serviceReadTimeoutMs}ms) ≥ 网关(${safe.gatewayTimeoutMs}ms)`);
    if (jdbcInv) pairs.push(`JDBC(${safe.jdbcSocketTimeoutMs}ms) ≥ Feign(${safe.serviceReadTimeoutMs}ms)`);

    findings.push({
      ruleId: 'timeout-inversion',
      severity: 'critical',
      group: '超时倒挂',
      title: `检测到 ${pairs.length} 处「下游超时 ≥ 上游超时」倒挂`,
      evidence: pairs.join('；'),
      why: '上游已超时断开并返回 504 给客户端，但下游仍在继续消耗 CPU、线程和数据库连接，最终形成僵尸请求堆积。',
      suggestion: '遵循「外宽内紧」递减原则：每向内一层预留网络 RTT 与重试余量（如 LB 10s → 网关 8s → 服务调用 4s → JDBC 2s）。',
      verifyCmd: 'grep -rnE "proxy_read_timeout|read-timeout|socketTimeout" config/ deploy/',
      relatedTopicId: 'gateway',
    });
  }

  if (dbAcqInv) {
    findings.push({
      ruleId: 'timeout-hikari-exceeds-service',
      severity: 'critical',
      group: '连接池预算',
      title: `HikariCP 取连接超时（${safe.dbAcquireTimeoutMs}ms）≥ 服务读取超时（${safe.serviceReadTimeoutMs}ms）`,
      evidence: `dbAcquire(${safe.dbAcquireTimeoutMs}ms) >= serviceRead(${safe.serviceReadTimeoutMs}ms)`,
      why: '上游取消后线程仍卡死在等待数据库连接阶段，连接池恢复时间大幅延长。',
      suggestion: `将 spring.datasource.hikari.connection-timeout 收紧至 ${Math.max(500, Math.round(safe.serviceReadTimeoutMs * 0.25))}–${Math.max(800, Math.round(safe.serviceReadTimeoutMs * 0.4))}ms。`,
      verifyCmd: '# 观察 HikariCP metrics 中 hikaricp_connections_timeout_total 增量',
      relatedTopicId: 'springpitfalls',
    });
  }

  const retryAmplificationFactor =
    (1 + safe.gatewayRetries) * (1 + safe.serviceRetries) * (1 + safe.downstreamRetries);

  const maxWorstCaseMs = Math.max(
    safe.serviceReadTimeoutMs * (1 + safe.serviceRetries),
    safe.jdbcSocketTimeoutMs * (1 + safe.downstreamRetries)
  );

  if (retryAmplificationFactor >= 6) {
    findings.push({
      ruleId: 'timeout-retry-storm',
      severity: 'critical',
      group: '重试放大',
      title: `多层重试乘法放大高达 ${retryAmplificationFactor} 倍`,
      evidence: `(1+${safe.gatewayRetries}) × (1+${safe.serviceRetries}) × (1+${safe.downstreamRetries}) = ${retryAmplificationFactor}×`,
      why: '当下游抖动或瞬时超时，入口到数据库的每层重试相乘会把原始 QPS 放大到数据库无法承受的级别，导致局部故障演变为全站雪崩。',
      suggestion: '仅在最靠近故障域且幂等的单层开启最多 1 次重试，配合指数退避与全局重试预算（Retry Budget ≤ 10%）。',
      verifyCmd: '# 核查 Gateway / Feign / Resilience4j / MyBatis 重试开关是否重复开启',
      relatedTopicId: 'resilience',
    });
  } else if (retryAmplificationFactor >= 3) {
    findings.push({
      ruleId: 'timeout-retry-stacked',
      severity: 'warn',
      group: '重试放大',
      title: `存在跨层叠加重试（放大 ${retryAmplificationFactor} 倍）`,
      evidence: `gateway=${safe.gatewayRetries}, service=${safe.serviceRetries}, downstream=${safe.downstreamRetries}`,
      why: '即使单层重试次数不大，叠加后仍会在高峰期抬高尾延迟与下游压力。',
      suggestion: '核查所有重试接口均满足幂等语义，并避免在非幂等写接口上自动重试。',
      verifyCmd: '# 检查 POST/PUT 接口是否关闭自动重试',
      relatedTopicId: 'gov',
    });
  }

  if (safe.serviceRetries > 0 && safe.serviceReadTimeoutMs * (1 + safe.serviceRetries) > safe.gatewayTimeoutMs) {
    findings.push({
      ruleId: 'timeout-retry-exceeds-gateway',
      severity: 'warn',
      group: '超时倒挂',
      title: `服务重试总耗时（${safe.serviceReadTimeoutMs * (1 + safe.serviceRetries)}ms）超过网关超时（${safe.gatewayTimeoutMs}ms）`,
      evidence: `serviceRead(${safe.serviceReadTimeoutMs}ms) × ${1 + safe.serviceRetries} 次 > gateway(${safe.gatewayTimeoutMs}ms)`,
      why: '第二次重试结果还没返回网关就已断开连接，重试流量纯属浪费。',
      suggestion: `下调服务单次读取超时或减少重试次数，确保重试总窗口小于 ${safe.gatewayTimeoutMs}ms。`,
      verifyCmd: '# 压测时抓包确认上游 504 时下游是否仍在执行重试请求',
      relatedTopicId: 'gateway',
    });
  }

  const inversionCount = [gwInv, svcInv, jdbcInv, dbAcqInv].filter(Boolean).length;
  const facts: TimeoutFacts = {
    upstreamTimeoutMs: safe.upstreamTimeoutMs,
    gatewayTimeoutMs: safe.gatewayTimeoutMs,
    serviceReadTimeoutMs: safe.serviceReadTimeoutMs,
    dbAcquireTimeoutMs: safe.dbAcquireTimeoutMs,
    retryAmplificationFactor,
    inversionCount,
    hasInversion: inversionCount > 0,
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
    layers,
    findings,
    facts,
    retryAmplificationFactor,
    maxWorstCaseMs,
    counts,
    passedRuleCount: Math.max(0, TOTAL_TIMEOUT_RULES - triggered),
    totalRuleCount: TOTAL_TIMEOUT_RULES,
  };
}

export function buildTimeoutNodeSummary(result: TimeoutAnalysisResult): NodeReportSummary {
  const status = result.counts.critical > 0 || result.counts.warn > 0 ? 'risk' : 'pass';
  return {
    nodeId: 'timeout',
    status,
    counts: result.counts,
    passedRuleCount: result.passedRuleCount,
    totalRuleCount: result.totalRuleCount,
    headline: `放大倍数 ${result.retryAmplificationFactor}× · 倒挂 ${result.facts.inversionCount} 处`,
    findings: result.findings.map((f) => ({
      ruleId: f.ruleId,
      severity: f.severity,
      group: f.group,
      location: '链路预算',
      title: f.title,
    })),
    hasError: false,
  };
}

export function buildTimeoutMarkdownReport(result: TimeoutAnalysisResult): string {
  const lines = [
    '# 全链路超时与重试放大诊断单',
    '',
    `- 重试放大倍数：\`${result.retryAmplificationFactor}×\``,
    `- 超时倒挂数：${result.facts.inversionCount}`,
    `- 风险统计：严重 ${result.counts.critical} · 高危 ${result.counts.warn} · 建议 ${result.counts.info}`,
    '',
    '| 层级 | 超时 (ms) | 重试次数 | 状态 |',
    '| :--- | ---: | ---: | :--- |',
    ...result.layers.map((l) => `| ${l.label} | ${l.timeoutMs} | ${l.retries} | ${l.inverted ? '倒挂' : '正常'} |`),
    '',
  ];
  for (const f of result.findings) {
    const label = f.severity === 'critical' ? '严重' : f.severity === 'warn' ? '高危' : '建议';
    lines.push(`### [${label}] ${f.title}`, `- 证据：\`${f.evidence}\``, `- 建议：${f.suggestion}`, '');
  }
  return lines.join('\n');
}
