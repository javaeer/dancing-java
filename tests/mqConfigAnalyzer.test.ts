import { describe, expect, it } from 'vitest';
import {
  MQ_PRESETS,
  analyzeMqConfig,
  buildMqMarkdownReport,
  buildMqNodeSummary,
} from '../src/lib/mqConfigAnalyzer';

describe('mqConfigAnalyzer', () => {
  it('flags Kafka weak acks, retries=0, auto-commit, heartbeat ratio, and poll budget', () => {
    const res = analyzeMqConfig(MQ_PRESETS.find((p) => p.id === 'kafka-rebalance-loss')!.input);
    const ids = new Set(res.findings.map((f) => f.ruleId));
    expect(res.broker).toBe('kafka');
    expect(ids.has('mq-kafka-weak-acks')).toBe(true);
    expect(ids.has('mq-kafka-idempotence-order')).toBe(true);
    expect(ids.has('mq-kafka-auto-commit')).toBe(true);
    expect(ids.has('mq-kafka-heartbeat-ratio')).toBe(true);
    expect(ids.has('mq-kafka-poll-budget')).toBe(true);
    expect(buildMqMarkdownReport(res)).toContain('Kafka');
  });

  it('flags RabbitMQ disabled publisher confirm, auto ack, and unbounded prefetch=0', () => {
    const res = analyzeMqConfig(MQ_PRESETS.find((p) => p.id === 'rabbitmq-oom-ack')!.input);
    const ids = new Set(res.findings.map((f) => f.ruleId));
    expect(res.broker).toBe('rabbitmq');
    expect(ids.has('mq-rabbit-publisher-confirm')).toBe(true);
    expect(ids.has('mq-rabbit-ack-mode')).toBe(true);
    expect(ids.has('mq-rabbit-prefetch')).toBe(true);
  });

  it('passes clean Kafka baseline with zero critical or warn findings', () => {
    const res = analyzeMqConfig(MQ_PRESETS.find((p) => p.id === 'kafka-clean')!.input);
    expect(res.counts.critical).toBe(0);
    expect(res.counts.warn).toBe(0);
    expect(buildMqNodeSummary(res).status).toBe('pass');
  });
});
