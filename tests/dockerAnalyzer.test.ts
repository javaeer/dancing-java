import { describe, expect, it } from 'vitest';
import {
  DOCKER_PRESETS,
  analyzeDockerfile,
  buildDockerMarkdownReport,
  buildDockerNodeSummary,
} from '../src/lib/dockerAnalyzer';

describe('dockerAnalyzer', () => {
  it('flags shell ENTRYPOINT, root user, latest tag, single-stage JDK, and secret ENV without echoing secret value', () => {
    const raw = DOCKER_PRESETS.find((p) => p.id === 'shell-root-latest')!.input;
    const res = analyzeDockerfile(raw);
    const ids = new Set(res.findings.map((f) => f.ruleId));
    expect(ids.has('docker-shell-entrypoint')).toBe(true);
    expect(ids.has('docker-root-user')).toBe(true);
    expect(ids.has('docker-floating-latest')).toBe(true);
    expect(ids.has('docker-single-stage-jdk')).toBe(true);
    expect(ids.has('docker-hardcoded-secret-env')).toBe(true);
    expect(JSON.stringify(res)).not.toContain('hardcoded-example-value');
    expect(res.facts?.isShellEntrypoint).toBe(true);
    expect(res.facts?.isRootUser).toBe(true);
    expect(buildDockerMarkdownReport(res)).toContain('Dockerfile');
  });

  it('detects Alpine musl note and parses JDK major from image', () => {
    const raw = DOCKER_PRESETS.find((p) => p.id === 'alpine-netty')!.input;
    const res = analyzeDockerfile(raw);
    expect(res.facts?.baseImageKind).toBe('alpine');
    expect(res.facts?.jdkMajorHint).toBe(17);
    expect(res.facts?.hasMultiStage).toBe(true);
    expect(res.findings.some((f) => f.ruleId === 'docker-alpine-musl')).toBe(true);
  });

  it('passes clean multi-stage Temurin 21 Dockerfile with zero critical or warn findings', () => {
    const raw = DOCKER_PRESETS.find((p) => p.id === 'clean-multistage')!.input;
    const res = analyzeDockerfile(raw);
    expect(res.counts.critical).toBe(0);
    expect(res.counts.warn).toBe(0);
    expect(res.facts?.jdkMajorHint).toBe(21);
    expect(buildDockerNodeSummary(res).status).toBe('pass');
  });

  it('returns error notice for non-Dockerfile input', () => {
    const res = analyzeDockerfile('hello world not a dockerfile');
    expect(res.notices[0]?.level).toBe('error');
  });
});
