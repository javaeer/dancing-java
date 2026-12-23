import { describe, expect, it } from 'vitest';
import {
  MAX_INPUT_BYTES,
  TOTAL_RULE_COUNT,
  analyzeK8sYaml,
  buildMarkdownReport,
  parseMemoryToMi,
} from '../src/lib/k8sAnalyzer';
import { DIAGNOSTIC_PRESETS } from '../src/lib/k8sPresets';

describe('parseMemoryToMi', () => {
  it('parses binary and decimal Kubernetes memory quantities accurately', () => {
    expect(parseMemoryToMi('512Mi')).toBe(512);
    expect(parseMemoryToMi('2Gi')).toBe(2048);
    expect(parseMemoryToMi('1024Ki')).toBe(1);
    expect(Math.round(parseMemoryToMi('1G') ?? 0)).toBe(954);
    expect(parseMemoryToMi('invalid')).toBeNull();
    expect(parseMemoryToMi(null)).toBeNull();
  });
});

describe('K8s + JVM + Spring diagnostic rule engine', () => {
  it('passes clean baseline preset with zero critical and zero high-risk findings', () => {
    const clean = DIAGNOSTIC_PRESETS.find((p) => p.id === 'clean-baseline')!;
    const res = analyzeK8sYaml(clean.yaml);
    expect(res.notices).toEqual([]);
    expect(res.workloadCount).toBe(1);
    expect(res.counts.critical).toBe(0);
    expect(res.counts.warn).toBe(0);
    expect(res.counts.info).toBe(0);
    expect(res.passedRuleCount).toBe(TOTAL_RULE_COUNT);
    expect(res.shutdownBudgets[0].willSigkill).toBe(false);
    expect(res.memoryBudgets[0].risk).toBe('ok');
  });

  it('catches preStop, shutdown budget, shell SIGTERM, probe sharing, and latest tag in rolling-502 preset', () => {
    const preset = DIAGNOSTIC_PRESETS.find((p) => p.id === 'rolling-502')!;
    const res = analyzeK8sYaml(preset.yaml);
    const ids = new Set(res.findings.map((f) => f.ruleId));
    expect(ids.has('grace-prestop')).toBe(true);
    expect(ids.has('grace-budget')).toBe(true);
    expect(ids.has('grace-shell-exec')).toBe(true);
    expect(ids.has('probe-config')).toBe(true);
    expect(ids.has('sec-image-tag')).toBe(true);
    expect(ids.has('net-dns-ttl')).toBe(true);
    expect(ids.has('ha-spread')).toBe(true);
    expect(ids.has('ha-pdb')).toBe(true);
    expect(res.findings.every((f) => f.line >= 1)).toBe(true);
  });

  it('flags JVM -Xmx exceeding 75% of container memory limit in oom-137 preset', () => {
    const preset = DIAGNOSTIC_PRESETS.find((p) => p.id === 'oom-137')!;
    const res = analyzeK8sYaml(preset.yaml);
    const conflict = res.findings.find((f) => f.ruleId === 'mem-jvm-conflict');
    expect(conflict).toBeDefined();
    expect(conflict?.severity).toBe('critical');
    expect(res.memoryBudgets[0].estimatedHeapMi).toBe(1800);
    expect(res.memoryBudgets[0].limitMi).toBe(2048);
    expect(res.memoryBudgets[0].risk).toBe('critical');
  });

  it('flags subPath mount, plaintext secret env, and single replica in subpath-secret preset', () => {
    const preset = DIAGNOSTIC_PRESETS.find((p) => p.id === 'subpath-secret')!;
    const res = analyzeK8sYaml(preset.yaml);
    const ids = new Set(res.findings.map((f) => f.ruleId));
    expect(ids.has('cfg-subpath')).toBe(true);
    expect(ids.has('sec-plain-secret')).toBe(true);
    expect(ids.has('ha-replicas')).toBe(true);
  });

  it('flags missing memory limits and explicit root user in root-no-limit preset', () => {
    const preset = DIAGNOSTIC_PRESETS.find((p) => p.id === 'root-no-limit')!;
    const res = analyzeK8sYaml(preset.yaml);
    const ids = new Set(res.findings.map((f) => f.ruleId));
    expect(ids.has('mem-limits')).toBe(true);
    expect(ids.has('sec-nonroot')).toBe(true);
    expect(res.memoryBudgets[0].risk).toBe('missing');
  });

  it('recomputes shutdown budget dynamically when external Spring/pool override increases', () => {
    const clean = DIAGNOSTIC_PRESETS.find((p) => p.id === 'clean-baseline')!;
    const tight = analyzeK8sYaml(clean.yaml, { springGraceSec: 50, poolAwaitSec: 25 });
    expect(tight.shutdownBudgets[0].willSigkill).toBe(true);
    expect(tight.findings.some((f) => f.ruleId === 'grace-budget')).toBe(true);
  });

  it('skips Job/CronJob, warns on Helm templates, handles invalid YAML, and guards oversized input', () => {
    const jobRes = analyzeK8sYaml(`apiVersion: batch/v1\nkind: Job\nmetadata:\n  name: init-db\nspec:\n  template:\n    spec:\n      containers:\n        - name: app\n          image: busybox:1.36`);
    expect(jobRes.workloadCount).toBe(0);
    expect(jobRes.skippedNonServiceKinds).toEqual(['Job/init-db']);

    const helmRes = analyzeK8sYaml(`apiVersion: apps/v1\nkind: Deployment\nmetadata:\n  name: demo\nspec:\n  replicas: {{ .Values.replicas }}\n  template:\n    spec:\n      containers:\n        - name: app\n          image: "{{ .Values.image }}"`);
    expect(helmRes.hasHelmTemplates).toBe(true);
    expect(helmRes.notices.some((n) => n.level === 'warn')).toBe(true);

    const badRes = analyzeK8sYaml('kind: Deployment\n  badIndent: [1, 2');
    expect(badRes.notices.some((n) => n.level === 'error')).toBe(true);

    const hugeRes = analyzeK8sYaml('a'.repeat(MAX_INPUT_BYTES + 10));
    expect(hugeRes.notices[0]?.level).toBe('error');
  });

  it('exports readable Markdown report with findings and verify commands', () => {
    const preset = DIAGNOSTIC_PRESETS.find((p) => p.id === 'rolling-502')!;
    const md = buildMarkdownReport(analyzeK8sYaml(preset.yaml));
    expect(md).toContain('# K8s + JVM + Spring Boot 配置体检单');
    expect(md).toContain('preStop');
    expect(md).toContain('核验命令');
  });
});
