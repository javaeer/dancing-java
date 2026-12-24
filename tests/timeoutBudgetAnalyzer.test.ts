import { describe, expect, it } from 'vitest';
import {
  TIMEOUT_PRESETS,
  analyzeTimeoutChain,
  buildTimeoutMarkdownReport,
} from '../src/lib/timeoutBudgetAnalyzer';

describe('Timeout chain and retry amplification analyzer', () => {
  it('detects timeout inversion and severe retry storm multiplication', () => {
    const preset = TIMEOUT_PRESETS.find((p) => p.id === 'retry-storm')!;
    const res = analyzeTimeoutChain(preset.input);
    expect(res.retryAmplificationFactor).toBe(18);
    expect(res.facts.hasInversion).toBe(true);
    expect(res.findings.some((f) => f.ruleId === 'timeout-inversion')).toBe(true);
    expect(res.findings.some((f) => f.ruleId === 'timeout-retry-storm')).toBe(true);
    expect(buildTimeoutMarkdownReport(res)).toContain('18×');
  });

  it('flags HikariCP acquire timeout exceeding service read timeout', () => {
    const preset = TIMEOUT_PRESETS.find((p) => p.id === 'hikari-inversion')!;
    const res = analyzeTimeoutChain(preset.input);
    expect(res.findings.some((f) => f.ruleId === 'timeout-hikari-exceeds-service')).toBe(true);
  });

  it('passes strictly decreasing clean chain with zero findings', () => {
    const clean = TIMEOUT_PRESETS.find((p) => p.id === 'clean-chain')!;
    const res = analyzeTimeoutChain(clean.input);
    expect(res.counts.critical).toBe(0);
    expect(res.counts.warn).toBe(0);
    expect(res.facts.hasInversion).toBe(false);
    expect(res.retryAmplificationFactor).toBe(2);
  });
});
