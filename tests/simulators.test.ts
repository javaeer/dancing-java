import { describe, expect, it } from 'vitest';
import {
  decodeVarint,
  encodeProtobufField,
  encodeVarint,
  estimateMm1Latency,
  zigzagDecode,
  zigzagEncode,
} from '../src/lib/encoders';
import {
  bucketIndex,
  buildPutTrace,
  createStarterMap,
  javaHashCode,
  perturbHash,
} from '../src/lib/hashmapSim';
import { CORE_LAB_TOPICS, REFERENCE_TOPICS, STUDY_TOPICS, TOPICS } from '../src/data/topics';

describe('Protobuf Varint & ZigZag encoders', () => {
  it('encodes 150 as [0x96, 0x01] matching Protobuf wire spec', () => {
    const bytes = encodeVarint(150);
    expect(bytes).toEqual([0x96, 0x01]);
    expect(decodeVarint(bytes)).toBe(150);
  });

  it('roundtrips unsigned values across byte boundaries', () => {
    const samples = [0, 1, 127, 128, 300, 16383, 16384, 1_000_000, 2_147_483_647];
    for (const v of samples) {
      expect(decodeVarint(encodeVarint(v))).toBe(v);
    }
  });

  it('maps small negative integers compactly with ZigZag', () => {
    expect(zigzagEncode(0)).toBe(0);
    expect(zigzagEncode(-1)).toBe(1);
    expect(zigzagEncode(1)).toBe(2);
    expect(zigzagEncode(-2)).toBe(3);

    for (const n of [-2147483648, -1024, -1, 0, 1, 1024, 2147483647]) {
      expect(zigzagDecode(zigzagEncode(n))).toBe(n);
    }
  });

  it('encodes field 1 = 150 to exact hex 08 96 01', () => {
    const field = encodeProtobufField(1, 150, false);
    expect(field.tag).toBe(8);
    expect(field.hex).toEqual(['08', '96', '01']);
  });
});

describe('M/M/1 queueing latency estimator', () => {
  it('grows sharply as utilization approaches saturation', () => {
    const low = estimateMm1Latency(20, 100, 10);
    const high = estimateMm1Latency(90, 100, 10);
    expect(low.saturated).toBe(false);
    expect(high.saturated).toBe(false);
    expect(low.avgLatencyMs).toBeCloseTo(12.5, 4);
    expect(high.avgLatencyMs).toBeCloseTo(100, 4);
    expect(high.avgLatencyMs).toBeGreaterThan(low.avgLatencyMs * 5);
  });

  it('flags saturation when arrival >= capacity', () => {
    expect(estimateMm1Latency(100, 100, 10).saturated).toBe(true);
    expect(estimateMm1Latency(120, 100, 10).avgLatencyMs).toBe(Infinity);
  });
});

describe('HashMap simulator core invariants', () => {
  it('produces deterministic Java String.hashCode and perturbation hashes', () => {
    const raw = javaHashCode('java');
    expect(raw).toBe(javaHashCode('java'));
    const perturbed = perturbHash(raw);
    expect(perturbed).toBe((raw ^ (raw >>> 16)) | 0);
    const idx = bucketIndex(perturbed, 16);
    expect(idx).toBeGreaterThanOrEqual(0);
    expect(idx).toBeLessThan(16);
  });

  it('creates starter map with valid buckets and inserts entries cleanly', () => {
    const initial = createStarterMap();
    expect(initial.capacity).toBe(8);
    const trace = buildPutTrace(initial, 'order-1', '100', 101);
    expect(trace.steps.length).toBeGreaterThan(0);
    expect(trace.finalState.size).toBe(initial.size + 1);
  });
});

describe('Topics catalog integrity', () => {
  it('contains unique topic IDs and enforces honest 14 core-lab + 51 reference tiers', () => {
    const ids = TOPICS.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(STUDY_TOPICS.length).toBe(65);
    expect(CORE_LAB_TOPICS.length).toBe(14);
    expect(REFERENCE_TOPICS.length).toBe(51);
    expect(CORE_LAB_TOPICS.every((t) => t.depth === 'flagship')).toBe(true);
    expect(REFERENCE_TOPICS.every((t) => t.depth === 'standard')).toBe(true);
  });

  it('ensures every topic has at least one anchor and non-empty title/subtitle', () => {
    for (const topic of TOPICS) {
      expect(topic.label.trim().length).toBeGreaterThan(0);
      expect(topic.subtitle.trim().length).toBeGreaterThan(0);
      expect(topic.anchors.length).toBeGreaterThan(0);
    }
  });
});
