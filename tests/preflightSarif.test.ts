import { describe, expect, it } from 'vitest';
import { buildUnifiedPreflightReport, createInitialNodeSummaries } from '../src/lib/preflightEngine';
import { applyWaivers, buildSarifReport } from '../src/lib/preflightSarif';

describe('preflightSarif & expiring waivers', () => {
  it('suppresses active waivers, recalculates node status/counts, and restores expired waivers', () => {
    const summaries = createInitialNodeSummaries();
    summaries.docker = {
      nodeId: 'docker',
      status: 'risk',
      counts: { critical: 1, warn: 1, info: 0 },
      passedRuleCount: 6,
      totalRuleCount: 8,
      headline: 'docker risk',
      findings: [
        {
          ruleId: 'docker-shell-entrypoint',
          severity: 'critical',
          group: '信号',
          location: '第 10 行',
          title: 'shell 形式 ENTRYPOINT 吞掉 SIGTERM',
        },
        {
          ruleId: 'docker-root-user',
          severity: 'warn',
          group: '安全',
          location: '全局',
          title: '未切换非 root 用户',
        },
      ],
      hasError: false,
    };

    const report = buildUnifiedPreflightReport(summaries, {}, [
      {
        id: 'cross-docker-shell-sigterm',
        severity: 'critical',
        title: 'Dockerfile shell ENTRYPOINT 与 K8s 冲突',
        nodes: ['docker', 'k8s'],
        evidence: 'shell=true',
        why: 'SIGTERM lost',
        action: 'use exec form',
      },
    ]);

    const nowMs = Date.parse('2026-12-24T12:00:00Z');
    const result = applyWaivers(
      report,
      [
        {
          ruleId: 'docker-root-user',
          reason: 'Legacy base image migration scheduled',
          owner: 'platform-team',
          expiresAt: '2027-01-31',
        },
        {
          ruleId: 'docker-shell-entrypoint',
          reason: 'Expired temporary exception',
          owner: 'order-team',
          expiresAt: '2026-12-01',
        },
      ],
      nowMs
    );

    expect(result.suppressedCount).toBe(1);
    expect(result.appliedWaivers).toHaveLength(1);
    expect(result.appliedWaivers[0].entry.ruleId).toBe('docker-root-user');
    expect(result.expiredWaivers).toHaveLength(1);
    expect(result.expiredWaivers[0].ruleId).toBe('docker-shell-entrypoint');
    expect(result.filteredReport.nodes.docker.counts.critical).toBe(1);
    expect(result.filteredReport.nodes.docker.counts.warn).toBe(0);
    expect(result.filteredReport.nodes.docker.status).toBe('risk');
    expect(result.filteredReport.counts.critical).toBe(2); // node finding + conflict
    expect(result.filteredReport.counts.warn).toBe(0);
  });

  it('builds valid SARIF v2.1.0 with levels, file paths, and parsed line numbers', () => {
    const summaries = createInitialNodeSummaries();
    summaries.docker = {
      nodeId: 'docker',
      status: 'risk',
      counts: { critical: 1, warn: 0, info: 0 },
      passedRuleCount: 7,
      totalRuleCount: 8,
      headline: 'docker risk',
      findings: [
        {
          ruleId: 'docker-shell-entrypoint',
          severity: 'critical',
          group: '信号',
          location: '第 14 行',
          title: 'shell ENTRYPOINT',
        },
      ],
      hasError: false,
    };

    const report = buildUnifiedPreflightReport(summaries, {}, []);
    const sarif = buildSarifReport(report, { docker: 'services/api/Dockerfile' }) as {
      version: string;
      $schema: string;
      runs: Array<{
        tool: { driver: { rules: Array<{ id: string }> } };
        results: Array<{
          ruleId: string;
          level: string;
          locations: Array<{ physicalLocation: { artifactLocation: { uri: string }; region: { startLine: number } } }>;
        }>;
      }>;
    };

    expect(sarif.version).toBe('2.1.0');
    expect(sarif.$schema).toContain('sarif-2.1.0');
    expect(sarif.runs[0].tool.driver.rules[0].id).toBe('docker-shell-entrypoint');
    expect(sarif.runs[0].results[0].level).toBe('error');
    expect(sarif.runs[0].results[0].locations[0].physicalLocation.artifactLocation.uri).toBe('services/api/Dockerfile');
    expect(sarif.runs[0].results[0].locations[0].physicalLocation.region.startLine).toBe(14);
  });
});
