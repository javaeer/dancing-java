import { describe, expect, it } from 'vitest';
import {
  DEPS_PRESETS,
  analyzeDependencies,
  buildDepsMarkdownReport,
  buildDepsNodeSummary,
} from '../src/lib/depsAnalyzer';

describe('depsAnalyzer', () => {
  it('flags Log4j, Fastjson 1.x, SLF4J multi-binding, legacy MySQL coord, and SNAPSHOT in Maven pom', () => {
    const res = analyzeDependencies(DEPS_PRESETS.find((p) => p.id === 'legacy-cve-pom')!.input);
    const ids = new Set(res.findings.map((f) => f.ruleId));
    expect(res.format).toBe('maven-pom');
    expect(ids.has('deps-log4j-baseline')).toBe(true);
    expect(ids.has('deps-fastjson1-baseline')).toBe(true);
    expect(ids.has('deps-slf4j-multi-binding')).toBe(true);
    expect(ids.has('deps-legacy-mysql-coord')).toBe(true);
    expect(ids.has('deps-dynamic-snapshot')).toBe(true);
    expect(buildDepsMarkdownReport(res)).toContain('Trivy');
  });

  it('flags Boot 3 javax mix, commons-text < 1.10, and Jackson skew in Gradle build file', () => {
    const res = analyzeDependencies(DEPS_PRESETS.find((p) => p.id === 'boot3-javax-mix')!.input);
    const ids = new Set(res.findings.map((f) => f.ruleId));
    expect(res.format).toBe('gradle');
    expect(ids.has('deps-javax-jakarta-mix')).toBe(true);
    expect(ids.has('deps-commons-baseline')).toBe(true);
    expect(ids.has('deps-jackson-skew')).toBe(true);
    expect(res.facts?.springBootMajor).toBe(3);
  });

  it('passes clean Spring Boot 3.3 pom with zero critical or warn findings', () => {
    const res = analyzeDependencies(DEPS_PRESETS.find((p) => p.id === 'clean-boot3-pom')!.input);
    expect(res.counts.critical).toBe(0);
    expect(res.counts.warn).toBe(0);
    expect(buildDepsNodeSummary(res).status).toBe('pass');
  });

  it('parses Gradle libs.versions.toml Version Catalog and resolves version.ref', () => {
    const toml = `[versions]
springBoot = "3.3.2"
fastjson = "1.2.76"

[libraries]
spring-boot-starter = { module = "org.springframework.boot:spring-boot-starter-web", version.ref = "springBoot" }
alibaba-fastjson = { group = "com.alibaba", name = "fastjson", version.ref = "fastjson" }
junit-jupiter = "org.junit.jupiter:junit-jupiter:5.10.2"

[plugins]
spring-boot = { id = "org.springframework.boot", version.ref = "springBoot" }`;

    const res = analyzeDependencies(toml);
    expect(res.format).toBe('version-catalog');
    expect(res.facts?.springBootMajor).toBe(3);
    expect(res.findings.some((f) => f.ruleId === 'deps-fastjson1-baseline')).toBe(true);
  });
});
