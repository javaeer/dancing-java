/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { parseAllDocuments, stringify } from 'yaml';
import type { AnalysisResult, DiagnosticFinding } from './k8sAnalyzer';

export interface DiffLine {
  type: 'context' | 'add' | 'remove';
  text: string;
}

export interface PatchOutcome {
  patchedYaml: string;
  diff: DiffLine[];
  appliedRuleIds: string[];
  addedCount: number;
  removedCount: number;
}

function ensureMap(parent: unknown, key: string): Record<string, unknown> {
  const obj = parent as Record<string, unknown>;
  if (!obj[key] || typeof obj[key] !== 'object' || Array.isArray(obj[key])) {
    obj[key] = {};
  }
  return obj[key] as Record<string, unknown>;
}

/**
 * Computes a clean LCS-based line diff for human-readable Unified Diff previews.
 * Falls back to a compact full replacement block for very large files (> 400 lines).
 */
export function computeUnifiedDiff(original: string, updated: string): {
  diff: DiffLine[];
  addedCount: number;
  removedCount: number;
} {
  const a = original.replace(/\r\n/g, '\n').split('\n');
  const b = updated.replace(/\r\n/g, '\n').split('\n');

  if (a.join('\n') === b.join('\n')) {
    return { diff: [], addedCount: 0, removedCount: 0 };
  }

  if (a.length * b.length > 160_000) {
    const diff: DiffLine[] = [
      ...a.map((text) => ({ type: 'remove' as const, text })),
      ...b.map((text) => ({ type: 'add' as const, text })),
    ];
    return { diff, addedCount: b.length, removedCount: a.length };
  }

  const m = a.length;
  const n = b.length;
  const dp: Uint16Array[] = Array.from({ length: m + 1 }, () => new Uint16Array(n + 1));

  for (let i = m - 1; i >= 0; i--) {
    for (let j = n - 1; j >= 0; j--) {
      if (a[i] === b[j]) {
        dp[i][j] = dp[i + 1][j + 1] + 1;
      } else {
        dp[i][j] = Math.max(dp[i + 1][j], dp[i][j + 1]);
      }
    }
  }

  const diff: DiffLine[] = [];
  let i = 0;
  let j = 0;
  let addedCount = 0;
  let removedCount = 0;

  while (i < m && j < n) {
    if (a[i] === b[j]) {
      diff.push({ type: 'context', text: a[i] });
      i++;
      j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      diff.push({ type: 'remove', text: a[i] });
      removedCount++;
      i++;
    } else {
      diff.push({ type: 'add', text: b[j] });
      addedCount++;
      j++;
    }
  }
  while (i < m) {
    diff.push({ type: 'remove', text: a[i++] });
    removedCount++;
  }
  while (j < n) {
    diff.push({ type: 'add', text: b[j++] });
    addedCount++;
  }

  return { diff, addedCount, removedCount };
}

/**
 * Applies a selected subset of deterministic fixes cleanly to the parsed YAML documents.
 * Uses pure JS object projection so output stays valid multi-document Kubernetes YAML.
 */
export function applySelectedPatches(
  originalYaml: string,
  findings: DiagnosticFinding[],
  selectedRuleIds: ReadonlySet<string>
): PatchOutcome {
  if (selectedRuleIds.size === 0 || !originalYaml.trim()) {
    return { patchedYaml: originalYaml, diff: [], appliedRuleIds: [], addedCount: 0, removedCount: 0 };
  }

  const docs = parseAllDocuments(originalYaml, { prettyErrors: false });
  if (docs.some((d) => d.errors.length > 0)) {
    return { patchedYaml: originalYaml, diff: [], appliedRuleIds: [], addedCount: 0, removedCount: 0 };
  }

  const activeIds = new Set(
    findings.filter((f) => selectedRuleIds.has(f.ruleId)).map((f) => f.ruleId)
  );
  if (activeIds.size === 0) {
    return { patchedYaml: originalYaml, diff: [], appliedRuleIds: [], addedCount: 0, removedCount: 0 };
  }

  const jsDocs = docs.map((d) => d.toJS() as Record<string, unknown> | null);
  const applied = new Set<string>();
  const extraDocs: Array<Record<string, unknown>> = [];

  for (let dIdx = 0; dIdx < jsDocs.length; dIdx++) {
    const doc = jsDocs[dIdx];
    if (!doc || typeof doc !== 'object') continue;
    const kind = String(doc.kind ?? '');
    if (kind !== 'Deployment' && kind !== 'StatefulSet' && kind !== 'DaemonSet') continue;

    const meta = ensureMap(doc, 'metadata');
    const name = String(meta.name ?? 'app');
    const spec = ensureMap(doc, 'spec');
    const template = ensureMap(spec, 'template');
    const tplMeta = ensureMap(template, 'metadata');
    const podLabels = ensureMap(tplMeta, 'labels');
    const appLabel = String(podLabels.app ?? name);
    const podSpec = ensureMap(template, 'spec');
    const containers = Array.isArray(podSpec.containers)
      ? (podSpec.containers as Array<Record<string, unknown>>)
      : [];

    if (activeIds.has('ha-replicas') && kind !== 'DaemonSet') {
      const currentReplicas = Number(spec.replicas ?? 1);
      if (currentReplicas < 2) {
        spec.replicas = 2;
        applied.add('ha-replicas');
      }
    }

    if (activeIds.has('ha-spread') && kind !== 'DaemonSet') {
      const affinity = podSpec.affinity as Record<string, unknown> | undefined;
      if (!affinity?.podAntiAffinity && !podSpec.topologySpreadConstraints) {
        podSpec.topologySpreadConstraints = [
          {
            maxSkew: 1,
            topologyKey: 'kubernetes.io/hostname',
            whenUnsatisfiable: 'ScheduleAnyway',
            labelSelector: { matchLabels: { app: appLabel } },
          },
        ];
        applied.add('ha-spread');
      }
    }

    if (activeIds.has('ha-pdb') && kind !== 'DaemonSet') {
      extraDocs.push({
        apiVersion: 'policy/v1',
        kind: 'PodDisruptionBudget',
        metadata: {
          name: `${name}-pdb`,
          ...(meta.namespace ? { namespace: meta.namespace } : {}),
        },
        spec: {
          minAvailable: 1,
          selector: { matchLabels: { app: appLabel } },
        },
      });
      applied.add('ha-pdb');
    }

    if (activeIds.has('sec-nonroot')) {
      const sec = ensureMap(podSpec, 'securityContext');
      sec.runAsNonRoot = true;
      if (sec.runAsUser === 0 || sec.runAsUser == null) {
        sec.runAsUser = 10001;
      }
      if (sec.fsGroup == null) sec.fsGroup = 10001;
      if (!sec.seccompProfile) sec.seccompProfile = { type: 'RuntimeDefault' };
      applied.add('sec-nonroot');
    }

    if (activeIds.has('grace-budget')) {
      const currentGrace = Number(podSpec.terminationGracePeriodSeconds ?? 30);
      if (currentGrace < 70) {
        podSpec.terminationGracePeriodSeconds = 70;
        applied.add('grace-budget');
      }
    }

    for (const c of containers) {
      if (!c || typeof c !== 'object') continue;
      const cName = String(c.name ?? 'app');

      if (activeIds.has('grace-prestop')) {
        const lc = ensureMap(c, 'lifecycle');
        if (!lc.preStop) {
          lc.preStop = { exec: { command: ['sh', '-c', 'sleep 15'] } };
          applied.add('grace-prestop');
        }
      }

      if (activeIds.has('grace-shell-exec') && Array.isArray(c.command)) {
        const cmdArr = c.command.map((x) => String(x));
        const idx = cmdArr.findIndex((x) => /\bjava\b/.test(x) && !/\bexec\s+java\b/.test(x));
        if (idx >= 0) {
          cmdArr[idx] = cmdArr[idx].replace(/\bjava\b/, 'exec java');
          c.command = cmdArr;
          applied.add('grace-shell-exec');
        }
      }

      if (activeIds.has('probe-config')) {
        if (!c.startupProbe) {
          c.startupProbe = {
            httpGet: { path: '/actuator/health/liveness', port: 8080 },
            periodSeconds: 3,
            failureThreshold: 30,
          };
        }
        c.readinessProbe = {
          httpGet: { path: '/actuator/health/readiness', port: 8080 },
          periodSeconds: 5,
        };
        c.livenessProbe = {
          httpGet: { path: '/actuator/health/liveness', port: 8080 },
          periodSeconds: 10,
        };
        applied.add('probe-config');
      }

      if (activeIds.has('mem-limits')) {
        const res = ensureMap(c, 'resources');
        const req = ensureMap(res, 'requests');
        const lim = ensureMap(res, 'limits');
        if (!req.cpu) req.cpu = '500m';
        if (!req.memory) req.memory = '2Gi';
        if (!lim.cpu) lim.cpu = '2';
        if (!lim.memory) lim.memory = '2Gi';
        applied.add('mem-limits');
      }

      if (activeIds.has('mem-jvm-conflict') || activeIds.has('net-dns-ttl')) {
        if (!Array.isArray(c.env)) c.env = [];
        const envList = c.env as Array<Record<string, unknown>>;
        let jto = envList.find((e) => String(e.name ?? '') === 'JAVA_TOOL_OPTIONS');
        if (!jto) {
          jto = { name: 'JAVA_TOOL_OPTIONS', value: '' };
          envList.push(jto);
        }
        let val = String(jto.value ?? '').trim();
        if (activeIds.has('mem-jvm-conflict')) {
          val = val.replace(/-Xmx\S+/g, '').replace(/-Xms\S+/g, '').trim();
          if (!/-XX:MaxRAMPercentage=/.test(val)) {
            val = `${val} -XX:MaxRAMPercentage=65.0 -XX:InitialRAMPercentage=65.0`.trim();
          }
          // Also strip conflicting -Xmx from JAVA_OPTS if present
          const jopts = envList.find((e) => String(e.name ?? '') === 'JAVA_OPTS');
          if (jopts && typeof jopts.value === 'string') {
            jopts.value = jopts.value.replace(/-Xmx\S+/g, '').replace(/-Xms\S+/g, '').replace(/\s{2,}/g, ' ').trim();
            if (!jopts.value) {
              const jIdx = envList.indexOf(jopts);
              if (jIdx >= 0) envList.splice(jIdx, 1);
            }
          }
          applied.add('mem-jvm-conflict');
        }
        if (activeIds.has('net-dns-ttl') && !/sun\.net\.inetaddr\.ttl/.test(val)) {
          val = `${val} -Dsun.net.inetaddr.ttl=30 -Dsun.net.inetaddr.negative.ttl=10`.trim();
          applied.add('net-dns-ttl');
        }
        jto.value = val;
      }

      if (activeIds.has('cfg-subpath') && Array.isArray(c.volumeMounts)) {
        for (const m of c.volumeMounts as Array<Record<string, unknown>>) {
          if (m.subPath) {
            delete m.subPath;
            if (typeof m.mountPath === 'string' && /\.\w+$/.test(m.mountPath)) {
              const parts = m.mountPath.split('/');
              parts.pop();
              m.mountPath = parts.join('/') || '/config';
            }
            m.readOnly = true;
            applied.add('cfg-subpath');
          }
        }
      }

      if (activeIds.has('sec-image-tag') && typeof c.image === 'string') {
        if (!c.image.includes('@sha256:')) {
          const base = c.image.replace(/:latest$/, '');
          const lastSeg = base.split('/').pop() ?? cName;
          if (!lastSeg.includes(':')) {
            c.image = `${base}:v1.0.0-replace-sha`;
            applied.add('sec-image-tag');
          }
        }
      }

      if (activeIds.has('sec-plain-secret') && Array.isArray(c.env)) {
        const sensitiveRe = /(PASSWORD|PASSWD|SECRET|TOKEN|PRIVATE_KEY|API_KEY|ACCESS_KEY|CREDENTIAL)/i;
        for (const e of c.env as Array<Record<string, unknown>>) {
          const eName = String(e.name ?? '');
          if (sensitiveRe.test(eName) && typeof e.value === 'string' && !e.valueFrom) {
            delete e.value;
            e.valueFrom = {
              secretKeyRef: {
                name: `${name}-secret`,
                key: eName.toLowerCase(),
              },
            };
            applied.add('sec-plain-secret');
          }
        }
      }

      if (activeIds.has('sec-nonroot') && c.securityContext && typeof c.securityContext === 'object') {
        const cSec = c.securityContext as Record<string, unknown>;
        if (cSec.runAsUser === 0) cSec.runAsUser = 10001;
        cSec.runAsNonRoot = true;
      }
    }
  }

  const allDocs = [...jsDocs.filter(Boolean), ...extraDocs];
  const patchedYaml = allDocs
    .map((d) => stringify(d, { lineWidth: 120 }).trimEnd())
    .join('\n---\n');

  const { diff, addedCount, removedCount } = computeUnifiedDiff(originalYaml, patchedYaml);
  return {
    patchedYaml,
    diff,
    appliedRuleIds: Array.from(applied),
    addedCount,
    removedCount,
  };
}

/**
 * Generates a strictly sanitized text summary containing zero raw YAML values or secret leaks.
 */
export function buildSanitizedSummary(result: AnalysisResult): string {
  const header = `Dancing Java K8s/JVM/Spring 体检摘要 · 工作负载 ${result.workloadCount} · 严重 ${result.counts.critical} · 高危 ${result.counts.warn} · 建议 ${result.counts.info} · 通过 ${result.passedRuleCount}/${result.totalRuleCount}`;
  if (result.findings.length === 0) {
    return `${header}\n未命中风险项（仅含规则元数据，不含原始 YAML）。`;
  }
  const rows = result.findings.map((f) => {
    const sev = f.severity === 'critical' ? '严重' : f.severity === 'warn' ? '高危' : '建议';
    return `- [${sev}] ${f.ruleId} (第 ${f.line} 行)：${f.title}`;
  });
  return [header, ...rows, '', '说明：此摘要已剔除全部原始 YAML 键值，可安全粘贴至 PR 或排障群。'].join('\n');
}
