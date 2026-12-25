/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { DIAGNOSTIC_NODE_META, DIAGNOSTIC_NODE_ORDER, type PreflightReport, type PreflightSeverity } from './preflightTypes';

export interface WaiverEntry {
  ruleId: string;
  reason: string;
  owner: string;
  expiresAt: string; // YYYY-MM-DD or ISO timestamp
}

export interface WaiverResult {
  filteredReport: PreflightReport;
  suppressedCount: number;
  expiredWaivers: WaiverEntry[];
  appliedWaivers: Array<{ entry: WaiverEntry; count: number }>;
}

function isWaiverActive(entry: WaiverEntry, nowMs: number): boolean {
  if (!entry.ruleId || !entry.reason?.trim() || !entry.owner?.trim() || !entry.expiresAt) return false;
  const parsed = Date.parse(entry.expiresAt);
  if (!Number.isFinite(parsed)) return false;
  // Treat YYYY-MM-DD as inclusive end of day UTC
  const endMs = /^\d{4}-\d{2}-\d{2}$/.test(entry.expiresAt) ? parsed + 86_399_999 : parsed;
  return endMs >= nowMs;
}

export function applyWaivers(
  report: PreflightReport,
  waivers: WaiverEntry[],
  nowMs: number = Date.now()
): WaiverResult {
  const activeMap = new Map<string, WaiverEntry>();
  const expiredWaivers: WaiverEntry[] = [];

  for (const w of waivers) {
    if (!w || typeof w.ruleId !== 'string') continue;
    if (isWaiverActive(w, nowMs)) {
      activeMap.set(w.ruleId, w);
    } else if (w.expiresAt && Number.isFinite(Date.parse(w.expiresAt))) {
      expiredWaivers.push(w);
    }
  }

  const appliedCounts = new Map<string, number>();
  let suppressedCount = 0;

  const nodes = { ...report.nodes };
  let totalCritical = 0;
  let totalWarn = 0;
  let totalInfo = 0;

  for (const id of DIAGNOSTIC_NODE_ORDER) {
    const n = report.nodes[id];
    const kept = n.findings.filter((f) => {
      if (activeMap.has(f.ruleId)) {
        suppressedCount++;
        appliedCounts.set(f.ruleId, (appliedCounts.get(f.ruleId) ?? 0) + 1);
        return false;
      }
      return true;
    });
    const counts = {
      critical: kept.filter((f) => f.severity === 'critical').length,
      warn: kept.filter((f) => f.severity === 'warn').length,
      info: kept.filter((f) => f.severity === 'info').length,
    };
    totalCritical += counts.critical;
    totalWarn += counts.warn;
    totalInfo += counts.info;
    const status =
      n.status === 'idle' || n.status === 'error'
        ? n.status
        : counts.critical > 0 || counts.warn > 0
          ? 'risk'
          : 'pass';
    nodes[id] = { ...n, status, counts, findings: kept };
  }

  const conflicts = report.conflicts.filter((c) => {
    if (activeMap.has(c.id)) {
      suppressedCount++;
      appliedCounts.set(c.id, (appliedCounts.get(c.id) ?? 0) + 1);
      return false;
    }
    return true;
  });
  for (const c of conflicts) {
    if (c.severity === 'critical') totalCritical++;
    else if (c.severity === 'warn') totalWarn++;
    else totalInfo++;
  }

  const appliedWaivers: Array<{ entry: WaiverEntry; count: number }> = [];
  for (const [ruleId, count] of appliedCounts.entries()) {
    const entry = activeMap.get(ruleId);
    if (entry) appliedWaivers.push({ entry, count });
  }

  return {
    filteredReport: {
      ...report,
      nodes,
      conflicts,
      counts: { critical: totalCritical, warn: totalWarn, info: totalInfo },
    },
    suppressedCount,
    expiredWaivers,
    appliedWaivers,
  };
}

function toSarifLevel(sev: PreflightSeverity): 'error' | 'warning' | 'note' {
  if (sev === 'critical') return 'error';
  if (sev === 'warn') return 'warning';
  return 'note';
}

/**
 * Generates SARIF v2.1.0 JSON for GitHub Code Scanning / PR inline annotations.
 */
export function buildSarifReport(
  report: PreflightReport,
  fileMap: Partial<Record<string, string>> = {}
): Record<string, unknown> {
  const rulesMap = new Map<string, { id: string; shortDescription: { text: string }; defaultConfiguration: { level: string } }>();
  const results: Array<Record<string, unknown>> = [];

  for (const id of DIAGNOSTIC_NODE_ORDER) {
    const n = report.nodes[id];
    for (const f of n.findings) {
      if (!rulesMap.has(f.ruleId)) {
        rulesMap.set(f.ruleId, {
          id: f.ruleId,
          shortDescription: { text: `[${DIAGNOSTIC_NODE_META[id].shortLabel}] ${f.title}` },
          defaultConfiguration: { level: toSarifLevel(f.severity) },
        });
      }
      const artifactUri = fileMap[id] ?? `preflight/${id}`;
      const lineMatch = f.location.match(/第\s*(\d+)\s*行/);
      const startLine = lineMatch ? Math.max(1, Number(lineMatch[1])) : 1;
      results.push({
        ruleId: f.ruleId,
        level: toSarifLevel(f.severity),
        message: { text: `${f.title} (${f.location})` },
        locations: [
          {
            physicalLocation: {
              artifactLocation: { uri: artifactUri },
              region: { startLine },
            },
          },
        ],
      });
    }
  }

  for (const c of report.conflicts) {
    if (!rulesMap.has(c.id)) {
      rulesMap.set(c.id, {
        id: c.id,
        shortDescription: { text: `[跨节点冲突] ${c.title}` },
        defaultConfiguration: { level: toSarifLevel(c.severity) },
      });
    }
    const primaryNode = c.nodes[0];
    results.push({
      ruleId: c.id,
      level: toSarifLevel(c.severity),
      message: { text: `${c.title} — ${c.evidence} · ${c.action}` },
      locations: [
        {
          physicalLocation: {
            artifactLocation: { uri: fileMap[primaryNode] ?? `preflight/${primaryNode}` },
            region: { startLine: 1 },
          },
        },
      ],
    });
  }

  return {
    version: '2.1.0',
    $schema: 'https://json.schemastore.org/sarif-2.1.0.json',
    runs: [
      {
        tool: {
          driver: {
            name: 'Dancing Java Pre-flight Check',
            informationUri: 'https://javaeer.github.io/dancing-java/',
            rules: Array.from(rulesMap.values()),
          },
        },
        results,
      },
    ],
  };
}
