import { describe, expect, it } from 'vitest';
import {
  SPRING_PRESETS,
  analyzeSpringConfig,
  buildSpringMarkdownReport,
  parseDurationToSec,
} from '../src/lib/springConfigAnalyzer';

describe('Spring Boot config analyzer', () => {
  it('parses duration strings accurately', () => {
    expect(parseDurationToSec('25s')).toBe(25);
    expect(parseDurationToSec('500ms')).toBe(0.5);
    expect(parseDurationToSec('2m')).toBe(120);
    expect(parseDurationToSec('bad')).toBeNull();
  });

  it('flags critical and high-risk issues without leaking plaintext secret values', () => {
    const preset = SPRING_PRESETS.find((p) => p.id === 'prod-risky')!;
    const res = analyzeSpringConfig(preset.input);
    const ids = new Set(res.findings.map((f) => f.ruleId));
    expect(ids.has('spring-graceful-off')).toBe(true);
    expect(ids.has('spring-actuator-exposed')).toBe(true);
    expect(ids.has('spring-ddl-auto-unsafe')).toBe(true);
    expect(ids.has('spring-open-in-view')).toBe(true);
    expect(ids.has('spring-hikari-timeout-high')).toBe(true);
    expect(ids.has('spring-thread-pool-ratio')).toBe(true);
    expect(ids.has('spring-plain-secret')).toBe(true);

    const md = buildSpringMarkdownReport(res);
    expect(md).not.toContain('demo-plain-password-replace');
  });

  it('parses application.properties format cleanly', () => {
    const preset = SPRING_PRESETS.find((p) => p.id === 'properties-sample')!;
    const res = analyzeSpringConfig(preset.input);
    expect(res.format).toBe('properties');
    expect(res.findings.some((f) => f.ruleId === 'spring-swagger-enabled')).toBe(true);
    expect(res.findings.some((f) => f.ruleId === 'spring-ddl-auto-unsafe')).toBe(true);
  });

  it('passes clean baseline preset with zero critical and warn findings', () => {
    const clean = SPRING_PRESETS.find((p) => p.id === 'clean-prod')!;
    const res = analyzeSpringConfig(clean.input);
    expect(res.counts.critical).toBe(0);
    expect(res.counts.warn).toBe(0);
    expect(res.facts?.gracefulEnabled).toBe(true);
    expect(res.facts?.gracefulTimeoutSec).toBe(25);
  });
});
