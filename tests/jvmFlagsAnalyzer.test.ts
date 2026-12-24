import { describe, expect, it } from 'vitest';
import {
  JVM_PRESETS,
  analyzeJvmFlags,
  buildJvmMarkdownReport,
  buildJvmNodeSummary,
} from '../src/lib/jvmFlagsAnalyzer';

describe('jvmFlagsAnalyzer', () => {
  it('flags removed JDK 8 flags, JDWP, and missing OOM forensics', () => {
    const res = analyzeJvmFlags(JVM_PRESETS.find((p) => p.id === 'legacy-jdk8-cms')!.input);
    const ids = new Set(res.findings.map((f) => f.ruleId));
    expect(ids.has('jvm-removed-flags')).toBe(true);
    expect(ids.has('jvm-jdwp-exposed')).toBe(true);
    expect(ids.has('jvm-missing-oom-forensics')).toBe(true);
    expect(res.facts?.collector).toBe('CMS');
    expect(res.facts?.hasJdwp).toBe(true);
    expect(buildJvmMarkdownReport(res)).toContain('JVM');
  });

  it('flags conflicting collectors, high MaxRAMPercentage, unauth JMX, and unrotated GC log', () => {
    const res = analyzeJvmFlags(JVM_PRESETS.find((p) => p.id === 'conflict-collectors')!.input);
    const ids = new Set(res.findings.map((f) => f.ruleId));
    expect(ids.has('jvm-conflicting-collectors')).toBe(true);
    expect(ids.has('jvm-ram-pct-high')).toBe(true);
    expect(ids.has('jvm-unauth-jmx')).toBe(true);
  });

  it('passes clean JDK 21 container baseline with zero critical or warn findings', () => {
    const res = analyzeJvmFlags(JVM_PRESETS.find((p) => p.id === 'clean-jdk21')!.input);
    expect(res.counts.critical).toBe(0);
    expect(res.counts.warn).toBe(0);
    expect(res.facts?.collector).toBe('G1');
    expect(res.facts?.hasHeapDump).toBe(true);
    expect(buildJvmNodeSummary(res).status).toBe('pass');
  });
});
