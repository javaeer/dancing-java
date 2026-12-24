import { describe, expect, it } from 'vitest';
import {
  JSTACK_PRESETS,
  analyzeJstack,
  buildJstackMarkdownReport,
} from '../src/lib/jstackAnalyzer';

describe('jstack thread dump analyzer', () => {
  it('detects JVM-footer deadlock cycle and produces Arthas thread -b command', () => {
    const preset = JSTACK_PRESETS.find((p) => p.id === 'deadlock')!;
    const res = analyzeJstack(preset.input);
    expect(res.totalThreads).toBe(2);
    expect(res.deadlocks.length).toBe(1);
    expect(res.deadlocks[0].source).toBe('jvm-footer');
    expect(res.findings.some((f) => f.ruleId === 'deadlock-cycle')).toBe(true);
    expect(res.suggestedArthas).toContain('thread -b');
  });

  it('detects wait-for graph cycle even when JVM footer summary is missing', () => {
    const noFooter = JSTACK_PRESETS.find((p) => p.id === 'deadlock')!
      .input.split('Found one Java-level deadlock')[0];
    const res = analyzeJstack(noFooter);
    expect(res.deadlocks.length).toBe(1);
    expect(res.deadlocks[0].source).toBe('wait-graph');
    expect(res.deadlocks[0].threads.length).toBe(2);
  });

  it('detects lock contention hotspots and high blocked ratio in tomcat-lock-pileup preset', () => {
    const preset = JSTACK_PRESETS.find((p) => p.id === 'tomcat-lock-pileup')!;
    const res = analyzeJstack(preset.input);
    expect(res.lockHotspots[0].waiters.length).toBe(4);
    expect(res.lockHotspots[0].ownerName).toBe('http-nio-8080-exec-1');
    expect(res.findings.some((f) => f.ruleId === 'lock-contention')).toBe(true);
    expect(res.findings.some((f) => f.ruleId === 'high-blocked-ratio')).toBe(true);
    expect(res.poolClusters[0].prefix).toBe('http-nio-8080-exec');
  });

  it('flags suspected ReDoS regex backtracking and duplicate RUNNABLE stacks', () => {
    const preset = JSTACK_PRESETS.find((p) => p.id === 'redos-cpu')!;
    const res = analyzeJstack(preset.input);
    expect(res.findings.some((f) => f.ruleId === 'regex-redos')).toBe(true);
    expect(res.findings.some((f) => f.ruleId === 'duplicate-hot-stack')).toBe(true);
  });

  it('passes healthy idle thread dump cleanly without false-positive idle stack alerts', () => {
    const preset = JSTACK_PRESETS.find((p) => p.id === 'healthy')!;
    const res = analyzeJstack(preset.input);
    expect(res.totalThreads).toBe(3);
    expect(res.deadlocks.length).toBe(0);
    expect(res.findings.length).toBe(0);

    const md = buildJstackMarkdownReport(analyzeJstack(JSTACK_PRESETS[0].input));
    expect(md).toContain('# jstack 线程栈与阻塞分析单');
  });

  it('handles empty and unrecognized input gracefully', () => {
    expect(analyzeJstack('').totalThreads).toBe(0);
    const bad = analyzeJstack('not a thread dump');
    expect(bad.totalThreads).toBe(0);
    expect(bad.notices.length).toBe(1);
  });
});
