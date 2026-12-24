import { describe, expect, it } from 'vitest';
import {
  EXPLAIN_PRESETS,
  analyzeExplain,
  buildExplainMarkdownReport,
  buildExplainSanitizedSummary,
} from '../src/lib/explainAnalyzer';

describe('MySQL EXPLAIN diagnostic analyzer', () => {
  it('parses ASCII table preset and flags full table scan, filesort, unused possible key, and low filtered', () => {
    const preset = EXPLAIN_PRESETS.find((p) => p.id === 'order-filesort')!;
    const res = analyzeExplain(preset.input);
    expect(res.format).toBe('ascii');
    expect(res.rows.length).toBe(1);
    const ids = new Set(res.findings.map((f) => f.ruleId));
    expect(ids.has('full-table-scan')).toBe(true);
    expect(ids.has('filesort')).toBe(true);
    expect(ids.has('unused-possible-key')).toBe(true);
    expect(ids.has('low-filtered')).toBe(true);
  });

  it('parses EXPLAIN FORMAT=JSON and detects join buffer, temporary table, filesort, and cartesian estimate', () => {
    const preset = EXPLAIN_PRESETS.find((p) => p.id === 'join-buffer-json')!;
    const res = analyzeExplain(preset.input);
    expect(res.format).toBe('json');
    expect(res.rows.length).toBe(2);
    const ids = new Set(res.findings.map((f) => f.ruleId));
    expect(ids.has('join-buffer')).toBe(true);
    expect(ids.has('temporary')).toBe(true);
    expect(ids.has('filesort')).toBe(true);
    expect(ids.has('cartesian-estimate')).toBe(true);
  });

  it('parses TSV output accurately', () => {
    const preset = EXPLAIN_PRESETS.find((p) => p.id === 'tsv-unused-index')!;
    const res = analyzeExplain(preset.input);
    expect(res.format).toBe('tsv');
    expect(res.rows.length).toBe(2);
    expect(res.coveringCount).toBe(1);
    expect(res.findings.some((f) => f.ruleId === 'full-table-scan')).toBe(true);
    expect(res.findings.some((f) => f.ruleId === 'unused-possible-key')).toBe(true);
  });

  it('passes clean covering index preset with zero findings', () => {
    const preset = EXPLAIN_PRESETS.find((p) => p.id === 'covering-index-clean')!;
    const res = analyzeExplain(preset.input);
    expect(res.coveringCount).toBe(1);
    expect(res.findings.length).toBe(0);
    expect(res.counts.critical).toBe(0);
    expect(res.counts.warn).toBe(0);
  });

  it('handles EXPLAIN ANALYZE stats skew and malformed inputs gracefully', () => {
    const analyzeOut = `-> Table scan on orders  (cost=1200.5 rows=20) (actual time=0.5..180.4 rows=25000 loops=1)`;
    const aRes = analyzeExplain(analyzeOut);
    expect(aRes.format).toBe('analyze');
    expect(aRes.findings.some((f) => f.ruleId === 'analyze-table-scan')).toBe(true);
    expect(aRes.findings.some((f) => f.ruleId === 'analyze-stats-skew')).toBe(true);

    const badJson = analyzeExplain('{ broken json');
    expect(badJson.notices.some((n) => n.level === 'error')).toBe(true);

    const md = buildExplainMarkdownReport(analyzeExplain(EXPLAIN_PRESETS[0].input));
    expect(md).toContain('# MySQL EXPLAIN 执行计划诊断单');
    const summary = buildExplainSanitizedSummary(analyzeExplain(EXPLAIN_PRESETS[0].input));
    expect(summary).toContain('EXPLAIN 诊断摘要');
  });
});
