/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type { TopicId } from '../data/topics';

export type ExplainSeverity = 'critical' | 'warn' | 'info';
export type ExplainFormat = 'ascii' | 'tsv' | 'json' | 'analyze' | 'vertical' | 'unknown';

export const MAX_EXPLAIN_BYTES = 256 * 1024;

export interface ExplainRow {
  id: string;
  selectType: string;
  table: string;
  partitions: string | null;
  accessType: string;
  possibleKeys: string | null;
  key: string | null;
  keyLen: string | null;
  ref: string | null;
  rows: number;
  filtered: number | null;
  extra: string;
  line: number;
}

export interface ExplainFinding {
  ruleId: string;
  severity: ExplainSeverity;
  group: '扫描方式' | '排序与临时表' | '关联与驱动' | '索引选择' | '实测耗时';
  table: string;
  line: number;
  title: string;
  evidence: string;
  why: string;
  suggestionSql: string;
  verifyCmd: string;
  relatedTopicId: TopicId;
}

export interface ExplainNotice {
  level: 'error' | 'warn';
  message: string;
}

export interface ExplainPreset {
  id: string;
  label: string;
  summary: string;
  input: string;
}

export interface ExplainAnalysisResult {
  format: ExplainFormat;
  rows: ExplainRow[];
  findings: ExplainFinding[];
  notices: ExplainNotice[];
  counts: { critical: number; warn: number; info: number };
  coveringCount: number;
  estimatedExaminedProduct: number;
  passedRuleCount: number;
  totalRuleCount: number;
}

const TOTAL_EXPLAIN_RULES = 9;

export const EXPLAIN_PRESETS: ExplainPreset[] = [
  {
    id: 'order-filesort',
    label: '全表扫描 + Filesort',
    summary: '典型订单分页查询未命中联合索引，触发 ALL 扫描与外部排序',
    input: `+----+-------------+--------+------------+------+---------------+------+---------+------+--------+----------+-----------------------------+
| id | select_type | table  | partitions | type | possible_keys | key  | key_len | ref  | rows   | filtered | Extra                       |
+----+-------------+--------+------------+------+---------------+------+---------+------+--------+----------+-----------------------------+
|  1 | SIMPLE      | orders | NULL       | ALL  | idx_tenant_ct | NULL | NULL    | NULL | 184200 |    10.00 | Using where; Using filesort |
+----+-------------+--------+------------+------+---------------+------+---------+------+--------+----------+-----------------------------+`,
  },
  {
    id: 'join-buffer-json',
    label: 'FORMAT=JSON 临时表与关联',
    summary: 'EXPLAIN FORMAT=JSON 输出，包含无索引驱动关联、临时表与排序',
    input: `{
  "query_block": {
    "select_id": 1,
    "cost_info": { "query_cost": "48210.45" },
    "ordering_operation": {
      "using_temporary_table": true,
      "using_filesort": true,
      "nested_loop": [
        {
          "table": {
            "table_name": "u",
            "access_type": "range",
            "possible_keys": ["idx_created_at"],
            "key": "idx_created_at",
            "key_length": "5",
            "rows_examined_per_scan": 12000,
            "filtered": "100.00",
            "attached_condition": "(u.status = 'ACTIVE')"
          }
        },
        {
          "table": {
            "table_name": "order_items",
            "access_type": "ALL",
            "possible_keys": ["idx_sku"],
            "key": null,
            "rows_examined_per_scan": 6500,
            "filtered": "10.00",
            "using_join_buffer": "Block Nested Loop"
          }
        }
      ]
    }
  }
}`,
  },
  {
    id: 'tsv-unused-index',
    label: 'TSV 索引失效 + 低过滤率',
    summary: '从客户端导出的制表符分隔 EXPLAIN，存在候选索引却未被选中',
    input: `id\tselect_type\ttable\tpartitions\ttype\tpossible_keys\tkey\tkey_len\tref\trows\tfiltered\tExtra
1\tSIMPLE\tpay_ledger\tNULL\tALL\tidx_order_no,idx_status\tNULL\tNULL\tNULL\t96000\t5.00\tUsing where
1\tSIMPLE\tpay_detail\tNULL\tref\tidx_ledger_id\tidx_ledger_id\t8\tapp.pay_ledger.id\t3\t100.00\tUsing index`,
  },
  {
    id: 'covering-index-clean',
    label: '覆盖索引（基线正例）',
    summary: '命中等值前缀联合索引并仅扫描索引树，无回表与额外排序',
    input: `+----+-------------+--------+------------+------+-----------------------+-----------------------+---------+-------------+------+----------+-------------+
| id | select_type | table  | partitions | type | possible_keys         | key                   | key_len | ref         | rows | filtered | Extra       |
+----+-------------+--------+------------+------+-----------------------+-----------------------+---------+-------------+------+----------+-------------+
|  1 | SIMPLE      | orders | NULL       | ref  | idx_tenant_status_ct  | idx_tenant_status_ct  | 13      | const,const |   42 |   100.00 | Using index |
+----+-------------+--------+------------+------+-----------------------+-----------------------+---------+-------------+------+----------+-------------+`,
  },
];

function cleanCell(v: string | undefined | null): string {
  const s = (v ?? '').trim();
  return s === 'NULL' || s === 'null' ? '' : s;
}

function parseNumber(v: string | number | undefined | null, fallback = 0): number {
  if (typeof v === 'number') return Number.isFinite(v) ? v : fallback;
  const cleaned = (v ?? '').replace(/,/g, '').trim();
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : fallback;
}

function mapColumns(headers: string[], values: string[], line: number): ExplainRow {
  const idx = (candidates: string[]) => {
    for (const name of candidates) {
      const i = headers.findIndex((h) => h === name);
      if (i >= 0) return values[i] ?? '';
    }
    return '';
  };

  return {
    id: cleanCell(idx(['id'])) || '1',
    selectType: cleanCell(idx(['select_type', 'selecttype'])) || 'SIMPLE',
    table: cleanCell(idx(['table'])) || '(unknown)',
    partitions: cleanCell(idx(['partitions'])) || null,
    accessType: cleanCell(idx(['type', 'access_type'])) || '',
    possibleKeys: cleanCell(idx(['possible_keys', 'possiblekeys'])) || null,
    key: cleanCell(idx(['key'])) || null,
    keyLen: cleanCell(idx(['key_len', 'keylen'])) || null,
    ref: cleanCell(idx(['ref'])) || null,
    rows: Math.max(0, Math.round(parseNumber(idx(['rows']), 0))),
    filtered: idx(['filtered']) ? parseNumber(idx(['filtered']), 100) : null,
    extra: cleanCell(idx(['extra'])),
    line,
  };
}

function parseAsciiTable(lines: string[]): ExplainRow[] {
  const rows: ExplainRow[] = [];
  let headers: string[] = [];

  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i].trim();
    if (!raw.startsWith('|') || !raw.endsWith('|')) continue;
    const cells = raw
      .slice(1, -1)
      .split('|')
      .map((c) => c.trim());
    if (headers.length === 0) {
      headers = cells.map((c) => c.toLowerCase());
      continue;
    }
    if (cells.length >= 4) {
      rows.push(mapColumns(headers, cells, i + 1));
    }
  }
  return rows;
}

function parseTsvTable(lines: string[]): ExplainRow[] {
  const nonEmpty = lines
    .map((text, idx) => ({ text: text.trim(), line: idx + 1 }))
    .filter((l) => l.text && l.text.includes('\t'));
  if (nonEmpty.length < 2) return [];
  const headers = nonEmpty[0].text.split('\t').map((h) => h.trim().toLowerCase());
  if (!headers.includes('table') && !headers.includes('type')) return [];

  return nonEmpty.slice(1).map((entry) => {
    const cols = entry.text.split('\t');
    return mapColumns(headers, cols, entry.line);
  });
}

function parseVertical(lines: string[]): ExplainRow[] {
  const blocks: Array<{ startLine: number; kv: Record<string, string> }> = [];
  let current: { startLine: number; kv: Record<string, string> } | null = null;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (/^\*+\s*\d+\.\s*row\s*\*+$/i.test(line)) {
      current = { startLine: i + 1, kv: {} };
      blocks.push(current);
      continue;
    }
    if (!current) continue;
    const m = line.match(/^([a-zA-Z_]+):\s*(.*)$/);
    if (m) {
      current.kv[m[1].toLowerCase()] = m[2].trim();
    }
  }

  return blocks
    .filter((b) => Object.keys(b.kv).length >= 3)
    .map((b) => {
      const headers = Object.keys(b.kv);
      const values = headers.map((h) => b.kv[h]);
      return mapColumns(headers, values, b.startLine);
    });
}

function collectJsonTables(
  node: unknown,
  out: ExplainRow[],
  inheritedFlags: { filesort: boolean; temp: boolean; dupRemoval: boolean; selectId: string }
) {
  if (!node || typeof node !== 'object') return;
  if (Array.isArray(node)) {
    for (const item of node) collectJsonTables(item, out, inheritedFlags);
    return;
  }

  const obj = node as Record<string, unknown>;
  const flags = {
    filesort: inheritedFlags.filesort || Boolean(obj.using_filesort),
    temp: inheritedFlags.temp || Boolean(obj.using_temporary_table),
    dupRemoval: inheritedFlags.dupRemoval || Boolean(obj.using_temporary_table),
    selectId: obj.select_id != null ? String(obj.select_id) : inheritedFlags.selectId,
  };

  if (obj.table && typeof obj.table === 'object' && !Array.isArray(obj.table)) {
    const t = obj.table as Record<string, unknown>;
    const extras: string[] = [];
    if (t.using_index) extras.push('Using index');
    if (t.using_join_buffer) extras.push(`Using join buffer (${String(t.using_join_buffer)})`);
    if (t.attached_condition) extras.push('Using where');
    if (t.using_filesort || flags.filesort) extras.push('Using filesort');
    if (t.using_temporary_table || flags.temp) extras.push('Using temporary');

    const possibleKeys = Array.isArray(t.possible_keys)
      ? t.possible_keys.map(String).join(',')
      : t.possible_keys
        ? String(t.possible_keys)
        : null;

    out.push({
      id: flags.selectId || '1',
      selectType: t.materialized_from_subquery ? 'DERIVED' : 'SIMPLE',
      table: String(t.table_name ?? '(unknown)'),
      partitions: Array.isArray(t.partitions) ? t.partitions.map(String).join(',') : null,
      accessType: String(t.access_type ?? ''),
      possibleKeys,
      key: t.key ? String(t.key) : null,
      keyLen: t.key_length ? String(t.key_length) : null,
      ref: Array.isArray(t.ref) ? t.ref.map(String).join(',') : t.ref ? String(t.ref) : null,
      rows: Math.max(0, Math.round(parseNumber((t.rows_examined_per_scan ?? t.rows_produced_per_join) as string | number | null | undefined, 0))),
      filtered: t.filtered != null ? parseNumber(t.filtered as string | number, 100) : null,
      extra: extras.join('; '),
      line: 1,
    });
    // Consume top-level filesort/temp once per ordering operation so siblings aren't duplicated noisily
    flags.filesort = false;
    flags.temp = false;
  }

  for (const [k, v] of Object.entries(obj)) {
    if (k === 'table' || k === 'cost_info' || k === 'used_columns' || k === 'possible_keys') continue;
    if (v && typeof v === 'object') {
      collectJsonTables(v, out, flags);
    }
  }
}

function analyzeExplainAnalyzeText(lines: string[]): ExplainFinding[] {
  const findings: ExplainFinding[] = [];
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const m = line.match(
      /cost=([\d.]+)\s+rows=([\d.]+)\)\s*\(actual time=([\d.]+)\.\.([\d.]+)\s+rows=([\d.]+)\s+loops=([\d.]+)\)/i
    );
    if (!m) continue;
    const estRows = parseNumber(m[2], 0);
    const actualEndMs = parseNumber(m[4], 0);
    const actualRows = parseNumber(m[5], 0);
    const loops = parseNumber(m[6], 1);
    const totalMs = Math.round(actualEndMs * loops * 10) / 10;

    if (/Table scan on\s+(\S+)/i.test(line) && actualRows * loops >= 1000) {
      const tableMatch = line.match(/Table scan on\s+(\S+)/i);
      const table = tableMatch?.[1] ?? '(table)';
      findings.push({
        ruleId: 'analyze-table-scan',
        severity: totalMs >= 100 ? 'critical' : 'warn',
        group: '实测耗时',
        table,
        line: i + 1,
        title: `EXPLAIN ANALYZE 实测全表扫描累计 ${Math.round(actualRows * loops).toLocaleString()} 行`,
        evidence: `actual=${actualEndMs}ms × loops=${loops} ≈ ${totalMs}ms`,
        why: 'EXPLAIN ANALYZE 不仅预估成本，还真实执行查询。累计扫描行数与循环次数过高会直接拉长尾延迟并打满 Buffer Pool。',
        suggestionSql: `-- 针对表 ${table} 的等值/范围过滤列补充复合索引，将 Table scan 降级为 Index lookup`,
        verifyCmd: 'SHOW INDEX FROM <table_name>;',
        relatedTopicId: 'sqlplan',
      });
    }

    if (estRows >= 10 && (actualRows > estRows * 10 || estRows > actualRows * 10)) {
      findings.push({
        ruleId: 'analyze-stats-skew',
        severity: 'warn',
        group: '实测耗时',
        table: line.trim().slice(0, 32),
        line: i + 1,
        title: `优化器预估行数与实测偏差超过 10 倍`,
        evidence: `est rows=${estRows} vs actual rows=${actualRows}`,
        why: '统计信息过期或数据分布高度倾斜时，MySQL 优化器可能错误选择驱动表或放弃索引。',
        suggestionSql: 'ANALYZE TABLE <table_name>;\n-- 若数据极度倾斜，可考虑 MySQL 8.0 直方图：\nANALYZE TABLE <table_name> UPDATE HISTOGRAM ON <column_name> WITH 64 BUCKETS;',
        verifyCmd: 'SELECT * FROM information_schema.COLUMN_STATISTICS;',
        relatedTopicId: 'mysql',
      });
    }
  }
  return findings;
}

export function analyzeExplain(rawInput: string): ExplainAnalysisResult {
  const notices: ExplainNotice[] = [];
  const findings: ExplainFinding[] = [];
  const trimmed = rawInput.trim();

  if (!trimmed) {
    return {
      format: 'unknown',
      rows: [],
      findings: [],
      notices: [],
      counts: { critical: 0, warn: 0, info: 0 },
      coveringCount: 0,
      estimatedExaminedProduct: 0,
      passedRuleCount: TOTAL_EXPLAIN_RULES,
      totalRuleCount: TOTAL_EXPLAIN_RULES,
    };
  }

  const byteLen = new TextEncoder().encode(rawInput).length;
  if (byteLen > MAX_EXPLAIN_BYTES) {
    notices.push({
      level: 'error',
      message: `输入体积 ${Math.round(byteLen / 1024)}KB 超过 ${Math.round(MAX_EXPLAIN_BYTES / 1024)}KB 安全上限，请仅粘贴单条 SQL 的执行计划。`,
    });
    return {
      format: 'unknown',
      rows: [],
      findings: [],
      notices,
      counts: { critical: 0, warn: 0, info: 0 },
      coveringCount: 0,
      estimatedExaminedProduct: 0,
      passedRuleCount: 0,
      totalRuleCount: TOTAL_EXPLAIN_RULES,
    };
  }

  const lines = rawInput.replace(/\r\n/g, '\n').split('\n');
  let format: ExplainFormat = 'unknown';
  let rows: ExplainRow[] = [];

  if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
    try {
      const parsed = JSON.parse(trimmed) as unknown;
      format = 'json';
      collectJsonTables(parsed, rows, {
        filesort: false,
        temp: false,
        dupRemoval: false,
        selectId: '1',
      });
    } catch (err) {
      notices.push({
        level: 'error',
        message: `JSON 解析失败：${err instanceof Error ? err.message : '请检查 EXPLAIN FORMAT=JSON 输出是否完整'}`,
      });
    }
  } else if (/actual time=[\d.]+\.\.[\d.]+/i.test(trimmed)) {
    format = 'analyze';
    findings.push(...analyzeExplainAnalyzeText(lines));
  } else if (lines.some((l) => /^\s*\|\s*id\s*\|/i.test(l) || /^\s*\|\s*[^|]+\|[^|]+\|/.test(l))) {
    format = 'ascii';
    rows = parseAsciiTable(lines);
  } else if (/\*+\s*\d+\.\s*row\s*\*+/i.test(trimmed)) {
    format = 'vertical';
    rows = parseVertical(lines);
  } else if (lines.some((l) => l.includes('\t'))) {
    format = 'tsv';
    rows = parseTsvTable(lines);
  }

  if (format === 'unknown' || (format !== 'analyze' && rows.length === 0 && notices.length === 0)) {
    notices.push({
      level: 'warn',
      message: '未识别到有效的 EXPLAIN 输出。支持 MySQL 表格（|...|）、TSV 制表符、\\G 竖排、EXPLAIN FORMAT=JSON 或 EXPLAIN ANALYZE。',
    });
  }

  let coveringCount = 0;
  let product = rows.length > 0 ? 1 : 0;

  for (const row of rows) {
    const typeLower = row.accessType.toLowerCase();
    const extraLower = row.extra.toLowerCase();
    product *= Math.max(row.rows, 1);

    if (extraLower.includes('using index') && !extraLower.includes('using index condition') && !extraLower.includes('using where')) {
      coveringCount++;
    }

    if (typeLower === 'all') {
      const sev: ExplainSeverity = row.rows >= 1000 ? 'critical' : 'warn';
      findings.push({
        ruleId: 'full-table-scan',
        severity: sev,
        group: '扫描方式',
        table: row.table,
        line: row.line,
        title: `表 ${row.table} 触发全表扫描（type=ALL）`,
        evidence: `rows=${row.rows.toLocaleString()}${row.filtered != null ? `, filtered=${row.filtered}%` : ''}`,
        why: 'MySQL 未找到可用索引，只能顺着聚簇索引逐页扫描整表。大表全表扫描会迅速污染 InnoDB Buffer Pool，拖慢同库其它在线查询。',
        suggestionSql: `-- 按「等值列在前 → 范围列在后 → 排序列收尾」为表 ${row.table} 建立联合索引\nALTER TABLE \`${row.table}\` ADD INDEX idx_query_cover (eq_col, status, created_at), ALGORITHM=INPLACE, LOCK=NONE;`,
        verifyCmd: `SHOW INDEX FROM \`${row.table}\`;`,
        relatedTopicId: 'sqlplan',
      });
    } else if (typeLower === 'index' && !extraLower.includes('using index')) {
      findings.push({
        ruleId: 'full-index-scan',
        severity: 'warn',
        group: '扫描方式',
        table: row.table,
        line: row.line,
        title: `表 ${row.table} 发生全索引扫描（type=index）且需回表`,
        evidence: `key=${row.key ?? 'NULL'}, rows=${row.rows.toLocaleString()}`,
        why: '虽然扫描的是二级索引树，但缺少有效前缀过滤条件且未覆盖查询列，实际 I/O 成本可能接近全表扫描。',
        suggestionSql: `-- 检查 WHERE 条件是否满足联合索引最左前缀，或补齐 SELECT 列避免回表`,
        verifyCmd: `EXPLAIN FORMAT=JSON SELECT ... FROM \`${row.table}\` WHERE ...;`,
        relatedTopicId: 'sqlplan',
      });
    }

    if (row.possibleKeys && !row.key && typeLower !== 'all') {
      findings.push({
        ruleId: 'unused-possible-key',
        severity: 'warn',
        group: '索引选择',
        table: row.table,
        line: row.line,
        title: `存在候选索引但未被选用`,
        evidence: `possible_keys=${row.possibleKeys} -> key=NULL`,
        why: '常见原因包括：隐式类型转换、对索引列使用函数/计算、OR 条件缺少索引或优化器评估回表成本高于全扫。',
        suggestionSql: `-- 检查 WHERE 子句中 ${row.possibleKeys.split(',')[0]} 对应列是否出现函数包裹或字符集/类型不一致\n-- 示例：避免 DATE(created_at) = '2026-01-01'，改写为闭开区间范围`,
        verifyCmd: `SHOW CREATE TABLE \`${row.table}\`\\G`,
        relatedTopicId: 'mysql',
      });
    } else if (row.possibleKeys && !row.key && typeLower === 'all') {
      findings.push({
        ruleId: 'unused-possible-key',
        severity: 'warn',
        group: '索引选择',
        table: row.table,
        line: row.line,
        title: `表 ${row.table} 有候选索引但被优化器放弃`,
        evidence: `possible_keys=${row.possibleKeys} -> key=NULL`,
        why: '当过滤比例较低（回表次数多）或存在隐式转换/函数计算时，优化器会退回全表扫描。',
        suggestionSql: `-- 优先核查 SQL 谓词是否存在隐式转换；若需避免回表，可将 SELECT 所需字段加入覆盖索引`,
        verifyCmd: `SHOW WARNINGS;`,
        relatedTopicId: 'sqlplan',
      });
    }

    if (extraLower.includes('using join buffer')) {
      findings.push({
        ruleId: 'join-buffer',
        severity: 'critical',
        group: '关联与驱动',
        table: row.table,
        line: row.line,
        title: `表 ${row.table} 触发 Join Buffer（被驱动表缺少关联索引）`,
        evidence: row.extra,
        why: '被驱动表在 JOIN ON 列上没有可用索引，只能把驱动表结果装入 join_buffer 反复扫表（BNL / Hash Join），行数相乘后 CPU 与内存开销急剧放大。',
        suggestionSql: `-- 为被驱动表 ${row.table} 的 JOIN 条件列补充索引\nALTER TABLE \`${row.table}\` ADD INDEX idx_join_key (<join_col>), ALGORITHM=INPLACE, LOCK=NONE;`,
        verifyCmd: `SHOW VARIABLES LIKE 'join_buffer_size';`,
        relatedTopicId: 'sqlplan',
      });
    }

    if (extraLower.includes('using temporary')) {
      findings.push({
        ruleId: 'temporary',
        severity: 'warn',
        group: '排序与临时表',
        table: row.table,
        line: row.line,
        title: `表 ${row.table} 阶段生成临时表（Using temporary）`,
        evidence: row.extra,
        why: 'GROUP BY、DISTINCT 或 UNION 未能按索引有序输出，需要创建内存临时表，超出 tmp_table_size 时会落盘到 TempTable/InnoDB 磁盘临时表。',
        suggestionSql: `-- 让 GROUP BY / DISTINCT 列顺序与索引顺序一致；避免无关大字段（TEXT/BLOB）参与聚合`,
        verifyCmd: `SHOW GLOBAL STATUS LIKE 'Created_tmp%tables';`,
        relatedTopicId: 'mysql',
      });
    }

    if (extraLower.includes('using filesort')) {
      findings.push({
        ruleId: 'filesort',
        severity: 'warn',
        group: '排序与临时表',
        table: row.table,
        line: row.line,
        title: `表 ${row.table} 触发额外排序（Using filesort）`,
        evidence: row.extra,
        why: 'ORDER BY 无法直接利用索引的物理有序性，需在 sort_buffer 中排序；数据量超过阈值时会触发磁盘归并排序。',
        suggestionSql: `-- 确保联合索引按 (等值过滤列..., 排序列) 排列，并核查 ASC/DESC 方向是否一致（MySQL 8.0 支持降序索引）`,
        verifyCmd: `SHOW VARIABLES LIKE 'sort_buffer_size';`,
        relatedTopicId: 'sqlplan',
      });
    }

    if (row.filtered != null && row.filtered > 0 && row.filtered < 20 && row.rows >= 500) {
      findings.push({
        ruleId: 'low-filtered',
        severity: 'info',
        group: '索引选择',
        table: row.table,
        line: row.line,
        title: `表 ${row.table} 有效过滤率偏低（filtered=${row.filtered}%）`,
        evidence: `预计扫描 ${row.rows.toLocaleString()} 行，仅约 ${Math.round((row.rows * row.filtered) / 100).toLocaleString()} 行进入后续阶段`,
        why: '超过 80% 的扫描行在 Server 层或回表后才被丢弃，存在明显的 I/O 浪费。',
        suggestionSql: `-- 检查高频等值/高区分度谓词是否缺失在索引前缀中，必要时启用索引下推（ICP）友好字段顺序`,
        verifyCmd: `SELECT COUNT(DISTINCT <col>) / COUNT(*) AS selectivity FROM \`${row.table}\`;`,
        relatedTopicId: 'sqlplan',
      });
    }

    if (row.rows >= 100_000 && typeLower !== 'all') {
      findings.push({
        ruleId: 'high-row-estimate',
        severity: 'warn',
        group: '扫描方式',
        table: row.table,
        line: row.line,
        title: `即便命中索引，预估扫描行数仍达 ${row.rows.toLocaleString()}`,
        evidence: `type=${row.accessType || 'unknown'}, key=${row.key ?? 'NULL'}`,
        why: '过宽的 range 扫描或低选择性二级索引仍可能导致大量随机回表与长事务持有锁时间偏长。',
        suggestionSql: `-- 收窄时间/分片窗口，或采用游标分页（WHERE id > ? ORDER BY id LIMIT N）替代大 OFFSET`,
        verifyCmd: `EXPLAIN ANALYZE SELECT ... FROM \`${row.table}\` LIMIT 20;`,
        relatedTopicId: 'sharding',
      });
    }
  }

  if (rows.length >= 2 && product >= 10_000_000) {
    findings.push({
      ruleId: 'cartesian-estimate',
      severity: 'critical',
      group: '关联与驱动',
      table: rows.map((r) => r.table).join(' × '),
      line: rows[0].line,
      title: `多表估算行数乘积过高（约 ${product.toExponential(1)}）`,
      evidence: rows.map((r) => `${r.table}(${r.rows})`).join(' × '),
      why: '当小表未先过滤或被驱动表缺少索引时，嵌套循环成本呈指数放大，极易引发连接池占满与数据库 CPU 飙高。',
      suggestionSql: `-- 确认小结果集表作为驱动表，并为所有被驱动表的 ON 列建立索引；必要时拆分查询在应用层聚合`,
      verifyCmd: `SHOW FULL PROCESSLIST;`,
      relatedTopicId: 'zerodowntime',
    });
  }

  const order: Record<ExplainSeverity, number> = { critical: 0, warn: 1, info: 2 };
  findings.sort((a, b) => order[a.severity] - order[b.severity] || a.line - b.line);

  const counts = {
    critical: findings.filter((f) => f.severity === 'critical').length,
    warn: findings.filter((f) => f.severity === 'warn').length,
    info: findings.filter((f) => f.severity === 'info').length,
  };
  const triggered = new Set(findings.map((f) => f.ruleId)).size;

  return {
    format,
    rows,
    findings,
    notices,
    counts,
    coveringCount,
    estimatedExaminedProduct: product,
    passedRuleCount: Math.max(0, TOTAL_EXPLAIN_RULES - triggered),
    totalRuleCount: TOTAL_EXPLAIN_RULES,
  };
}

export function buildExplainMarkdownReport(result: ExplainAnalysisResult): string {
  const lines: string[] = [
    '# MySQL EXPLAIN 执行计划诊断单',
    '',
    `- 输入格式：\`${result.format}\``,
    `- 解析步骤数：${result.rows.length}`,
    `- 风险统计：严重 ${result.counts.critical} · 高危 ${result.counts.warn} · 建议 ${result.counts.info}`,
    `- 覆盖索引步骤：${result.coveringCount}`,
    `- 规则通过：${result.passedRuleCount}/${result.totalRuleCount}`,
    '',
  ];
  if (result.findings.length === 0) {
    lines.push('> 当前输入未命中高风险执行计划反模式。');
    return lines.join('\n');
  }
  lines.push('## 命中风险项', '');
  for (const f of result.findings) {
    const label = f.severity === 'critical' ? '严重' : f.severity === 'warn' ? '高危' : '建议';
    lines.push(
      `### [${label}] ${f.title}`,
      `- 规则 ID：\`${f.ruleId}\` · 表：\`${f.table}\` · 第 ${f.line} 行`,
      `- 证据：\`${f.evidence}\``,
      `- 原因：${f.why}`,
      '',
      '```sql',
      f.suggestionSql,
      '```',
      '',
      `核验命令：\`${f.verifyCmd}\``,
      ''
    );
  }
  return lines.join('\n');
}

export function buildExplainSanitizedSummary(result: ExplainAnalysisResult): string {
  const header = `Dancing Java EXPLAIN 诊断摘要 · 步骤 ${result.rows.length} · 严重 ${result.counts.critical} · 高危 ${result.counts.warn} · 建议 ${result.counts.info}`;
  if (result.findings.length === 0) return `${header}\n未命中风险项（不含 SQL 字面量）。`;
  return [
    header,
    ...result.findings.map((f) => {
      const label = f.severity === 'critical' ? '严重' : f.severity === 'warn' ? '高危' : '建议';
      return `- [${label}] ${f.ruleId} (第 ${f.line} 行)：${f.group}`;
    }),
  ].join('\n');
}
