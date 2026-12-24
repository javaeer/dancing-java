import { describe, expect, it } from 'vitest';
import {
  GC_PRESETS,
  MAX_GC_BYTES,
  analyzeGcLog,
  buildGcMarkdownReport,
} from '../src/lib/gcLogAnalyzer';

describe('JVM GC log analyzer', () => {
  it('parses JDK 17/21 G1 unified logs and flags Full GC, Evac Failure, and Humongous ratio', () => {
    const preset = GC_PRESETS.find((p) => p.id === 'g1-unified-stress')!;
    const res = analyzeGcLog(preset.input);
    expect(res.facts?.collectorType).toBe('G1');
    expect(res.stats.fullGcCount).toBe(1);
    expect(res.stats.evacFailureCount).toBe(1);
    expect(res.stats.humongousCount).toBe(2);
    expect(res.findings.some((f) => f.ruleId === 'gc-full-gc')).toBe(true);
    expect(res.findings.some((f) => f.ruleId === 'gc-evac-failure')).toBe(true);
    expect(res.findings.some((f) => f.ruleId === 'gc-humongous-ratio')).toBe(true);
    expect(buildGcMarkdownReport(res)).toContain('Full GC');
  });

  it('parses JDK 8 legacy PrintGCDetails log format and adds migration info notice', () => {
    const preset = GC_PRESETS.find((p) => p.id === 'jdk8-g1-legacy')!;
    const res = analyzeGcLog(preset.input);
    expect(res.facts?.jdkGeneration).toBe('JDK8');
    expect(res.stats.fullGcCount).toBe(1);
    expect(res.findings.some((f) => f.ruleId === 'gc-jdk8-legacy-log')).toBe(true);
  });

  it('passes healthy ZGC sub-millisecond log with zero critical/warn findings', () => {
    const preset = GC_PRESETS.find((p) => p.id === 'zgc-healthy')!;
    const res = analyzeGcLog(preset.input);
    expect(res.facts?.collectorType).toBe('ZGC');
    expect(res.counts.critical).toBe(0);
    expect(res.counts.warn).toBe(0);
    expect(res.stats.maxPauseMs).toBeLessThan(1);
  });

  it('safely truncates oversized GC logs with explicit warning notice', () => {
    const huge = '[1.0s][info][gc] GC(1) Pause Young 100M->50M(512M) 10.0ms\n'.repeat(
      Math.ceil(MAX_GC_BYTES / 40)
    );
    const res = analyzeGcLog(huge);
    expect(res.truncated).toBe(true);
    expect(res.notices.some((n) => n.level === 'warn')).toBe(true);
  });
});
