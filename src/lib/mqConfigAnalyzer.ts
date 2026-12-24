/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { parse as parseYaml } from 'yaml';
import type {
  MqFacts,
  NodeReportSummary,
  PreflightSeverity,
  UnifiedFinding,
} from './preflightTypes';

export const MAX_MQ_BYTES = 128 * 1024;
export const MQ_TOTAL_RULES = 9;

export interface MqAnalysisResult {
  broker: MqFacts['broker'];
  keyCount: number;
  findings: UnifiedFinding[];
  counts: { critical: number; warn: number; info: number };
  passedRuleCount: number;
  totalRuleCount: number;
  facts: MqFacts | null;
  notices: Array<{ level: 'error' | 'warn'; message: string }>;
}

export interface MqPreset {
  id: string;
  label: string;
  description: string;
  input: string;
}

export const MQ_PRESETS: MqPreset[] = [
  {
    id: 'kafka-rebalance-loss',
    label: 'Kafka 典型反例（自动提交 + 丢消息）',
    description: 'acks=1、retries=0、enable-auto-commit=true、高 max-poll-records 配短 max.poll.interval.ms 与心跳失衡',
    input: `spring:
  kafka:
    bootstrap-servers: \${KAFKA_BROKERS}
    producer:
      acks: "1"
      retries: 0
      properties:
        enable.idempotence: false
        max.in.flight.requests.per.connection: 10
    consumer:
      enable-auto-commit: true
      auto-offset-reset: latest
      max-poll-records: 500
      properties:
        max.poll.interval.ms: 30000
        session.timeout.ms: 15000
        heartbeat.interval.ms: 8000`,
  },
  {
    id: 'rabbitmq-oom-ack',
    label: 'RabbitMQ 无界 prefetch + auto ack',
    description: '关闭 confirm/returns、auto 确认且 prefetch=0（无界）极易打爆消费端内存',
    input: `spring:
  rabbitmq:
    host: \${RABBIT_HOST}
    publisher-confirm-type: none
    publisher-returns: false
    listener:
      simple:
        acknowledge-mode: auto
        prefetch: 0
        retry:
          enabled: false`,
  },
  {
    id: 'kafka-clean',
    label: 'Kafka 生产基线',
    description: 'acks=all、幂等、手动提交、合理 poll/heartbeat 比例',
    input: `spring:
  kafka:
    bootstrap-servers: \${KAFKA_BROKERS}
    producer:
      acks: all
      retries: 5
      properties:
        enable.idempotence: true
        max.in.flight.requests.per.connection: 5
    consumer:
      enable-auto-commit: false
      auto-offset-reset: earliest
      max-poll-records: 50
      properties:
        max.poll.interval.ms: 300000
        session.timeout.ms: 30000
        heartbeat.interval.ms: 10000
    listener:
      ack-mode: manual_immediate`,
  },
];

function flattenObject(obj: unknown, prefix = '', out: Record<string, string> = {}): Record<string, string> {
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return out;
  for (const [k, v] of Object.entries(obj as Record<string, unknown>)) {
    const key = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      flattenObject(v, key, out);
    } else if (v !== undefined && v !== null) {
      out[key] = String(v).trim();
    }
  }
  return out;
}

function parseKv(raw: string): { map: Record<string, string>; error?: string } {
  const looksLikeYaml = /^\s*[a-zA-Z0-9_-]+\s*:\s*(?:$|\S)/m.test(raw) && !raw.trim().match(/^[a-zA-Z0-9._-]+\s*=/m);
  if (looksLikeYaml) {
    try {
      const doc = parseYaml(raw);
      return { map: flattenObject(doc) };
    } catch (err) {
      return { map: {}, error: `YAML 解析失败：${err instanceof Error ? err.message : '格式错误'}` };
    }
  }
  const map: Record<string, string> = {};
  for (const line of raw.split(/\r?\n/)) {
    const t = line.trim();
    if (!t || t.startsWith('#') || t.startsWith('!')) continue;
    const eq = t.indexOf('=');
    const sep = eq > 0 ? eq : t.indexOf(':');
    if (sep <= 0) continue;
    map[t.slice(0, sep).trim()] = t.slice(sep + 1).trim();
  }
  return { map };
}

function normKey(k: string): string {
  return k.toLowerCase().replace(/_/g, '-').replace(/\.properties\./g, '.');
}

function lookup(entries: Array<[string, string]>, suffixes: string[]): string | null {
  for (const suf of suffixes) {
    const n = suf.toLowerCase();
    const hit = entries.find(([k]) => k === n || k.endsWith(`.${n}`));
    if (hit) return hit[1];
  }
  return null;
}

function parseNum(v: string | null): number | null {
  if (v == null || v === '') return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

export function analyzeMqConfig(raw: string): MqAnalysisResult {
  const trimmed = raw.trim();
  if (!trimmed) {
    return {
      broker: 'unknown',
      keyCount: 0,
      findings: [],
      counts: { critical: 0, warn: 0, info: 0 },
      passedRuleCount: 0,
      totalRuleCount: MQ_TOTAL_RULES,
      facts: null,
      notices: [],
    };
  }
  if (trimmed.length > MAX_MQ_BYTES) {
    return {
      broker: 'unknown',
      keyCount: 0,
      findings: [],
      counts: { critical: 0, warn: 0, info: 0 },
      passedRuleCount: 0,
      totalRuleCount: MQ_TOTAL_RULES,
      facts: null,
      notices: [{ level: 'error', message: `MQ 配置超过 ${Math.round(MAX_MQ_BYTES / 1024)}KB 上限。` }],
    };
  }

  const parsed = parseKv(trimmed);
  if (parsed.error) {
    return {
      broker: 'unknown',
      keyCount: 0,
      findings: [],
      counts: { critical: 0, warn: 0, info: 0 },
      passedRuleCount: 0,
      totalRuleCount: MQ_TOTAL_RULES,
      facts: null,
      notices: [{ level: 'error', message: parsed.error }],
    };
  }

  const entries: Array<[string, string]> = Object.entries(parsed.map).map(([k, v]) => [normKey(k), v]);
  if (entries.length === 0) {
    return {
      broker: 'unknown',
      keyCount: 0,
      findings: [],
      counts: { critical: 0, warn: 0, info: 0 },
      passedRuleCount: 0,
      totalRuleCount: MQ_TOTAL_RULES,
      facts: null,
      notices: [{ level: 'error', message: '未解析到有效的 Kafka 或 RabbitMQ 配置项。' }],
    };
  }

  const hasKafka = entries.some(
    ([k]) =>
      k.includes('kafka') ||
      k.includes('max.poll') ||
      k.includes('enable.auto.commit') ||
      k.includes('enable.idempotence') ||
      k.includes('session.timeout.ms') ||
      k === 'acks' ||
      k.endsWith('.acks')
  );
  const hasRabbit = entries.some(
    ([k]) =>
      k.includes('rabbitmq') ||
      k.includes('publisher-confirm') ||
      k.includes('publisher-returns') ||
      k.includes('acknowledge-mode') ||
      k.includes('prefetch')
  );

  const broker: MqFacts['broker'] =
    hasKafka && hasRabbit ? 'both' : hasKafka ? 'kafka' : hasRabbit ? 'rabbitmq' : 'unknown';

  const findings: UnifiedFinding[] = [];

  const acks = lookup(entries, ['producer.acks', 'acks']);
  const retries = parseNum(lookup(entries, ['producer.retries', 'retries']));
  const idempotenceStr = lookup(entries, ['enable.idempotence', 'enable-idempotence']);
  const idempotence = idempotenceStr ? idempotenceStr.toLowerCase() === 'true' : null;
  const maxInFlight = parseNum(
    lookup(entries, ['max.in.flight.requests.per.connection', 'max-in-flight-requests-per-connection'])
  );
  const autoCommitStr = lookup(entries, ['enable-auto-commit', 'enable.auto.commit']);
  const autoCommitEnabled = autoCommitStr ? autoCommitStr.toLowerCase() === 'true' : null;
  const autoOffsetReset = lookup(entries, ['auto-offset-reset', 'auto.offset.reset']);
  const maxPollRecords = parseNum(lookup(entries, ['max-poll-records', 'max.poll.records']));
  const maxPollIntervalMs = parseNum(lookup(entries, ['max.poll.interval.ms', 'max-poll-interval-ms']));
  const sessionTimeoutMs = parseNum(lookup(entries, ['session.timeout.ms', 'session-timeout-ms']));
  const heartbeatMs = parseNum(lookup(entries, ['heartbeat.interval.ms', 'heartbeat-interval-ms']));

  const confirmType = lookup(entries, ['publisher-confirm-type']);
  const pubReturns = lookup(entries, ['publisher-returns']);
  const ackMode = lookup(entries, ['acknowledge-mode']);
  const prefetch = parseNum(lookup(entries, ['prefetch']));

  if (hasKafka) {
    // Rule 1: Producer acks=0 / 1
    if (acks === '0' || acks === '1') {
      findings.push({
        nodeId: 'mq',
        ruleId: 'mq-kafka-weak-acks',
        severity: 'critical',
        group: '消息防丢失',
        location: 'producer.acks',
        title: `Kafka 生产者 acks=${acks}，Broker 宕机或主从切换可能丢消息`,
        evidence: `acks=${acks}`,
        why: 'acks=0 完全不等待确认；acks=1 仅等 Leader 落页缓存，若 Leader 在 ISR 副本同步前宕机，已返回成功的消息将永久丢失。',
        remediation: '关键业务设置 acks=all 并结合 Broker min.insync.replicas=2。',
        verifyCmd: 'kafka-configs.sh --describe --bootstrap-server <host> --topic <topic>',
        relatedTopicId: 'mq',
      });
    }

    // Rule 2: Retries=0 or reordering risk with idempotence disabled
    if (retries === 0 || (idempotence === false && maxInFlight != null && maxInFlight > 5)) {
      findings.push({
        nodeId: 'mq',
        ruleId: 'mq-kafka-idempotence-order',
        severity: 'warn',
        group: '可靠性与乱序',
        location: 'producer',
        title: retries === 0
          ? 'Kafka 生产者 retries=0，网络抖动即直接丢弃发送'
          : `关闭幂等性且 max.in.flight.requests=${maxInFlight} > 5，重试可能乱序`,
        evidence: `retries=${retries ?? 'default'}, enable.idempotence=${idempotence ?? 'default'}, max.in.flight=${maxInFlight ?? 'default'}`,
        why: '无重试会放大瞬时抖动；非幂等且并发 inflight > 1（Kafka 3.x 默认幂等上限 5）时，前一批失败重试会导致分区内乱序。',
        remediation: '开启 enable.idempotence=true、acks=all，保持 max.in.flight.requests.per.connection <= 5。',
        verifyCmd: 'kafka-producer-perf-test.sh --topic <topic> --producer-props acks=all enable.idempotence=true',
        relatedTopicId: 'mq',
      });
    }

    // Rule 3: Consumer auto commit
    if (autoCommitEnabled === true) {
      findings.push({
        nodeId: 'mq',
        ruleId: 'mq-kafka-auto-commit',
        severity: 'critical',
        group: '消息防丢失',
        location: 'consumer.enable-auto-commit',
        title: 'Kafka 消费端开启了自动提交位点（enable-auto-commit=true）',
        evidence: 'enable-auto-commit=true',
        why: '后台线程会定时提交拉取到的最大位点，若业务处理尚未完成、异步落库失败或发生重启，未消费完的消息将被永久跳过。',
        remediation: '设为 false，改为 Spring Listener ack-mode: manual_immediate，在业务事务成功后显式 ack。',
        verifyCmd: 'kafka-consumer-groups.sh --describe --group <group> --bootstrap-server <host>',
        relatedTopicId: 'mq',
      });
    }

    // Rule 4: Heartbeat / Session timeout ratio
    if (sessionTimeoutMs != null && heartbeatMs != null && heartbeatMs * 3 > sessionTimeoutMs) {
      findings.push({
        nodeId: 'mq',
        ruleId: 'mq-kafka-heartbeat-ratio',
        severity: 'warn',
        group: 'Rebalance 风险',
        location: 'heartbeat / session timeout',
        title: 'Kafka heartbeat.interval.ms > session.timeout.ms / 3，易触发误判假死',
        evidence: `heartbeat=${heartbeatMs}ms, session.timeout=${sessionTimeoutMs}ms`,
        why: '一次短暂网络毛刺或 GC 停顿就可能错过足够次数的心跳确认，导致消费组频繁 Rebalance 与重复消费。',
        remediation: '遵循 heartbeat.interval.ms <= session.timeout.ms / 3（如 10000ms 配 30000ms）。',
        verifyCmd: 'kafka-consumer-groups.sh --describe --members --group <group> --bootstrap-server <host>',
        relatedTopicId: 'mq',
      });
    }

    // Rule 5: High max.poll.records with short max.poll.interval.ms
    if (maxPollRecords != null && maxPollIntervalMs != null) {
      const budgetPerRecordMs = maxPollIntervalMs / Math.max(1, maxPollRecords);
      if (maxPollRecords >= 200 && budgetPerRecordMs < 150) {
        findings.push({
          nodeId: 'mq',
          ruleId: 'mq-kafka-poll-budget',
          severity: 'warn',
          group: 'Rebalance 风险',
          location: 'max.poll.records / max.poll.interval.ms',
          title: `单批拉取 ${maxPollRecords} 条，每条平均处理预算仅 ${Math.round(budgetPerRecordMs)}ms`,
          evidence: `max.poll.records=${maxPollRecords}, max.poll.interval.ms=${maxPollIntervalMs}ms`,
          why: '只要每条消息涉及一次慢 DB 或 RPC 调用，整批耗时就会突破 max.poll.interval.ms，消费者被强制踢出组触发风暴式 Rebalance。',
          remediation: '调小 max-poll-records（如 50–100）或调大 max.poll.interval.ms，确保最坏批次耗时留有安全余量。',
          verifyCmd: 'kafka-consumer-groups.sh --describe --state --group <group> --bootstrap-server <host>',
          relatedTopicId: 'mq',
        });
      }
    }

    // Rule 6: auto.offset.reset=latest note
    if (autoOffsetReset?.toLowerCase() === 'latest') {
      findings.push({
        nodeId: 'mq',
        ruleId: 'mq-kafka-offset-latest',
        severity: 'info',
        group: '位点语义',
        location: 'auto-offset-reset',
        title: '新消费组位点策略为 latest，上线前已写入的消息会被跳过',
        evidence: 'auto-offset-reset=latest',
        why: '首次上线新消费组或位点过期重建时，latest 会从当前尾部开始消费，可能漏掉历史待处理事件。',
        remediation: '需全量/零丢失语义时确认使用 earliest（配合业务幂等），或明确记录 latest 豁免原因。',
        verifyCmd: 'kafka-consumer-groups.sh --describe --group <group> --bootstrap-server <host>',
        relatedTopicId: 'mq',
      });
    }
  }

  if (hasRabbit) {
    // Rule 7: RabbitMQ publisher confirms / returns
    if (confirmType?.toLowerCase() === 'none' || pubReturns?.toLowerCase() === 'false') {
      findings.push({
        nodeId: 'mq',
        ruleId: 'mq-rabbit-publisher-confirm',
        severity: 'critical',
        group: '消息防丢失',
        location: 'spring.rabbitmq',
        title: 'RabbitMQ 未开启 correlated 发布确认或 returns 回调',
        evidence: `confirm-type=${confirmType ?? 'unset'}, returns=${pubReturns ?? 'unset'}`,
        why: '路由键不匹配或 Broker 写入失败时消息会被静默丢弃，生产端无从感知和补偿。',
        remediation: '启用 publisher-confirm-type: correlated 与 publisher-returns: true，并配置 mandatory: true。',
        verifyCmd: 'rabbitmqctl list_queues name messages_ready messages_unacknowledged',
        relatedTopicId: 'rabbitmq',
      });
    }

    // Rule 8: RabbitMQ auto/none ack
    if (ackMode && (ackMode.toLowerCase() === 'auto' || ackMode.toLowerCase() === 'none')) {
      findings.push({
        nodeId: 'mq',
        ruleId: 'mq-rabbit-ack-mode',
        severity: 'warn',
        group: '消费可靠性',
        location: 'listener.simple.acknowledge-mode',
        title: `RabbitMQ 确认模式为 ${ackMode}，建议显式 manual 确认`,
        evidence: `acknowledge-mode=${ackMode}`,
        why: 'none 模式发即确认，易丢消息；auto 模式遇到未捕获异常可能触发无限快速重投打满 CPU。',
        remediation: '切换为 manual 并在业务事务成功后 basicAck，失败结合有限重试进入死信交换机（DLX）。',
        verifyCmd: 'rabbitmqctl list_consumers',
        relatedTopicId: 'rabbitmq',
      });
    }

    // Rule 9: RabbitMQ unbounded prefetch
    if (prefetch != null && (prefetch === 0 || prefetch > 250)) {
      findings.push({
        nodeId: 'mq',
        ruleId: 'mq-rabbit-prefetch',
        severity: 'critical',
        group: '消费稳定性',
        location: 'listener.simple.prefetch',
        title: prefetch === 0
          ? 'RabbitMQ prefetch=0（无界），堆积消息会瞬间打爆消费端 JVM 堆'
          : `RabbitMQ prefetch=${prefetch} 过高，单节点易内存堆积与负载不均`,
        evidence: `prefetch=${prefetch}`,
        why: '无界预取会把队列里所有积压消息一次性推入消费端内存，直接引发 OOMKilled 与队列消息再次回到 ready 循环崩盘。',
        remediation: '将 prefetch 收紧至 10–100（慢消费接口建议 1–20）。',
        verifyCmd: 'rabbitmqctl list_queues name messages consumers',
        relatedTopicId: 'rabbitmq',
      });
    }
  }

  const order: Record<PreflightSeverity, number> = { critical: 0, warn: 1, info: 2 };
  findings.sort((a, b) => order[a.severity] - order[b.severity]);

  const counts = {
    critical: findings.filter((f) => f.severity === 'critical').length,
    warn: findings.filter((f) => f.severity === 'warn').length,
    info: findings.filter((f) => f.severity === 'info').length,
  };
  const triggered = new Set(findings.map((f) => f.ruleId)).size;

  return {
    broker,
    keyCount: entries.length,
    findings,
    counts,
    passedRuleCount: Math.max(0, MQ_TOTAL_RULES - triggered),
    totalRuleCount: MQ_TOTAL_RULES,
    facts: {
      broker,
      acks,
      autoCommitEnabled,
      maxPollRecords,
      maxPollIntervalMs,
      prefetch,
      publisherConfirmEnabled: confirmType?.toLowerCase() === 'correlated',
    },
    notices: [],
  };
}

export function buildMqNodeSummary(result: MqAnalysisResult): NodeReportSummary {
  const hasError = result.notices.some((n) => n.level === 'error');
  if (result.keyCount === 0 && !hasError) {
    return {
      nodeId: 'mq',
      status: 'idle',
      counts: { critical: 0, warn: 0, info: 0 },
      passedRuleCount: 0,
      totalRuleCount: MQ_TOTAL_RULES,
      headline: '待载入 Kafka / RabbitMQ 配置',
      findings: [],
      hasError: false,
    };
  }
  if (hasError) {
    return {
      nodeId: 'mq',
      status: 'error',
      counts: result.counts,
      passedRuleCount: 0,
      totalRuleCount: MQ_TOTAL_RULES,
      headline: result.notices[0]?.message ?? 'MQ 配置解析失败',
      findings: [],
      hasError: true,
    };
  }
  const bName = result.broker === 'both' ? 'Kafka + RabbitMQ' : result.broker === 'kafka' ? 'Kafka' : result.broker === 'rabbitmq' ? 'RabbitMQ' : 'MQ';
  return {
    nodeId: 'mq',
    status: result.counts.critical > 0 || result.counts.warn > 0 ? 'risk' : 'pass',
    counts: result.counts,
    passedRuleCount: result.passedRuleCount,
    totalRuleCount: result.totalRuleCount,
    headline: `${bName} · ${result.keyCount} 项配置${result.facts?.maxPollRecords ? ` · poll ${result.facts.maxPollRecords}` : ''}${result.facts?.prefetch != null ? ` · prefetch ${result.facts.prefetch}` : ''}`,
    findings: result.findings.map((f) => ({
      ruleId: f.ruleId,
      severity: f.severity,
      group: f.group,
      location: f.location,
      title: f.title,
    })),
    hasError: false,
  };
}

export function buildMqMarkdownReport(result: MqAnalysisResult): string {
  const lines = [
    '# Dancing Java · MQ 消费与可靠性体检报告',
    '',
    `- Broker：${result.broker} · 配置项：${result.keyCount} · 风险合计：严重 ${result.counts.critical} · 高危 ${result.counts.warn} · 建议 ${result.counts.info}`,
    '',
  ];
  if (result.findings.length === 0) {
    lines.push('> 未检测到显著 MQ 配置风险。');
  } else {
    for (const f of result.findings) {
      const sev = f.severity === 'critical' ? '严重' : f.severity === 'warn' ? '高危' : '建议';
      lines.push(`## [${sev}] ${f.title}`, `- 规则：\`${f.ruleId}\` · 证据：\`${f.evidence}\``, `- 建议：${f.remediation}`, '');
    }
  }
  return lines.join('\n');
}
