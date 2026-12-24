import { describe, expect, it } from 'vitest';
import {
  DDL_PRESETS,
  analyzeDdl,
  buildDdlMarkdownReport,
} from '../src/lib/ddlAnalyzer';

describe('MySQL DDL / Flyway migration analyzer', () => {
  it('flags locking ALTER TABLE, string PK, utf8mb3, redundant index, TEXT default, and TIMESTAMP', () => {
    const preset = DDL_PRESETS.find((p) => p.id === 'risky-migration')!;
    const res = analyzeDdl(preset.input);
    const ids = new Set(res.findings.map((f) => f.ruleId));
    expect(ids.has('ddl-string-pk')).toBe(true);
    expect(ids.has('ddl-utf8mb3')).toBe(true);
    expect(ids.has('ddl-redundant-index')).toBe(true);
    expect(ids.has('ddl-timestamp-2038')).toBe(true);
    expect(ids.has('ddl-text-default')).toBe(true);
    expect(ids.has('ddl-locking-alter')).toBe(true);
    expect(ids.has('ddl-index-no-algorithm')).toBe(true);
    expect(res.lockingDdlCount).toBe(3);
    expect(buildDdlMarkdownReport(res)).toContain('MySQL DDL');
  });

  it('flags missing primary key and FLOAT money columns', () => {
    const preset = DDL_PRESETS.find((p) => p.id === 'no-pk-table')!;
    const res = analyzeDdl(preset.input);
    const ids = new Set(res.findings.map((f) => f.ruleId));
    expect(ids.has('ddl-missing-pk')).toBe(true);
    expect(ids.has('ddl-float-money')).toBe(true);
  });

  it('passes clean online DDL baseline with zero findings', () => {
    const preset = DDL_PRESETS.find((p) => p.id === 'clean-ddl')!;
    const res = analyzeDdl(preset.input);
    expect(res.counts.critical).toBe(0);
    expect(res.counts.warn).toBe(0);
    expect(res.lockingDdlCount).toBe(0);
  });
});
