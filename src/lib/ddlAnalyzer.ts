/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type { TopicId } from '../data/topics';
import type { DdlFacts, NodeReportSummary, PreflightSeverity } from './preflightTypes';

export const MAX_DDL_BYTES = 256 * 1024;
export const TOTAL_DDL_RULES = 8;

export interface DdlFinding {
  ruleId: string;
  severity: PreflightSeverity;
  group: '锁表风险' | '主键与字符集' | '索引规范' | '类型与约束';
  table: string;
  line: number;
  title: string;
  evidence: string;
  why: string;
  suggestionSql: string;
  verifyCmd: string;
  relatedTopicId: TopicId;
}

export interface DdlNotice {
  level: 'error' | 'warn';
  message: string;
}

export interface DdlPreset {
  id: string;
  label: string;
  summary: string;
  input: string;
}

export interface DdlAnalysisResult {
  statementCount: number;
  lockingDdlCount: number;
  tableNames: string[];
  findings: DdlFinding[];
  notices: DdlNotice[];
  facts: DdlFacts | null;
  counts: { critical: number; warn: number; info: number };
  passedRuleCount: number;
  totalRuleCount: number;
}

export const DDL_PRESETS: DdlPreset[] = [
  {
    id: 'risky-migration',
    label: 'Flyway 高危锁表迁移反例',
    summary: '含 MODIFY COLUMN 改类型、UUID 主键、utf8 字符集、冗余前缀索引与 TIMESTAMP 2038 风险',
    input: `-- V20261224__orders_refactor.sql
CREATE TABLE orders (
  id VARCHAR(36) NOT NULL,
  tenant_id BIGINT NOT NULL,
  order_no VARCHAR(64) NOT NULL,
  status TINYINT NOT NULL,
  memo TEXT DEFAULT '',
  paid_at TIMESTAMP NOT NULL,
  PRIMARY KEY (id),
  KEY idx_tenant (tenant_id),
  KEY idx_tenant_status (tenant_id, status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8;

ALTER TABLE orders MODIFY COLUMN order_no VARCHAR(128) NOT NULL;
ALTER TABLE orders DROP COLUMN legacy_flag;
ALTER TABLE orders ADD INDEX idx_status_paid (status, paid_at);`,
  },
  {
    id: 'no-pk-table',
    label: '缺少主键与 FLOAT 金额',
    summary: '日志/流水表缺失主键并用 FLOAT 存储金额字段',
    input: `CREATE TABLE pay_audit_log (
  order_id BIGINT NOT NULL,
  amount FLOAT NOT NULL,
  created_at DATETIME NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;`,
  },
  {
    id: 'clean-ddl',
    label: '规范在线变更基线（正例）',
    summary: 'BIGINT 自增/趋势主键、utf8mb4、DATETIME、DECIMAL 金额与无锁 ALGORITHM=INPLACE',
    input: `-- V20261224__clean_orders.sql
CREATE TABLE orders (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  tenant_id BIGINT UNSIGNED NOT NULL DEFAULT 0,
  order_no VARCHAR(64) NOT NULL DEFAULT '',
  amount DECIMAL(14,2) NOT NULL DEFAULT 0.00,
  status TINYINT NOT NULL DEFAULT 0,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE KEY uk_tenant_order (tenant_id, order_no),
  KEY idx_tenant_status_ct (tenant_id, status, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

ALTER TABLE orders ADD COLUMN ext_tag VARCHAR(32) NOT NULL DEFAULT '', ALGORITHM=INSTANT;`,
  },
];

function stripSqlComments(sql: string): string {
  return sql
    .replace(/--[^\n]*/g, '')
    .replace(/\/\*[\s\S]*?\*\//g, '');
}

function getLineNumber(fullText: string, index: number): number {
  return fullText.slice(0, Math.max(0, index)).split('\n').length;
}

function parseIndexColumns(body: string): Array<{ name: string; cols: string[]; lineOffset: number }> {
  const results: Array<{ name: string; cols: string[]; lineOffset: number }> = [];
  const re = /(?:UNIQUE\s+)?(?:KEY|INDEX)\s+`?([a-zA-Z0-9_]+)`?\s*\(([^)]+)\)/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(body)) !== null) {
    const cols = m[2]
      .split(',')
      .map((c) => c.trim().replace(/`/g, '').split(/\s+/)[0].replace(/\(\d+\)$/, '').toLowerCase())
      .filter(Boolean);
    results.push({ name: m[1], cols, lineOffset: getLineNumber(body, m.index) - 1 });
  }
  return results;
}

export function analyzeDdl(rawInput: string): DdlAnalysisResult {
  const notices: DdlNotice[] = [];
  const findings: DdlFinding[] = [];
  const trimmed = rawInput.trim();

  if (!trimmed) {
    return {
      statementCount: 0,
      lockingDdlCount: 0,
      tableNames: [],
      findings: [],
      notices: [],
      facts: null,
      counts: { critical: 0, warn: 0, info: 0 },
      passedRuleCount: TOTAL_DDL_RULES,
      totalRuleCount: TOTAL_DDL_RULES,
    };
  }

  const byteLen = new TextEncoder().encode(rawInput).length;
  if (byteLen > MAX_DDL_BYTES) {
    notices.push({
      level: 'error',
      message: `SQL 体积 ${Math.round(byteLen / 1024)}KB 超过 ${Math.round(MAX_DDL_BYTES / 1024)}KB 安全上限，请仅粘贴单次迁移脚本。`,
    });
    return {
      statementCount: 0,
      lockingDdlCount: 0,
      tableNames: [],
      findings: [],
      notices,
      facts: null,
      counts: { critical: 0, warn: 0, info: 0 },
      passedRuleCount: 0,
      totalRuleCount: TOTAL_DDL_RULES,
    };
  }

  const cleanStatements: Array<{ text: string; startLine: number }> = [];
  let cursor = 0;
  for (const rawPart of rawInput.split(';')) {
    const cleaned = stripSqlComments(rawPart).trim();
    const startLine = getLineNumber(rawInput, cursor);
    cursor += rawPart.length + 1;
    if (cleaned) cleanStatements.push({ text: cleaned, startLine });
  }

  const tableSet = new Set<string>();
  let lockingDdlCount = 0;

  for (const stmt of cleanStatements) {
    const sql = stmt.text;

    // CREATE TABLE checks
    const createMatch = sql.match(/^CREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?(?:`?[a-zA-Z0-9_]+`?\.)?`?([a-zA-Z0-9_]+)`?\s*\(([\s\S]*)\)([\s\S]*)$/i);
    if (createMatch) {
      const table = createMatch[1];
      const body = createMatch[2];
      const tail = createMatch[3] ?? '';
      tableSet.add(table);

      // 1. Missing PRIMARY KEY
      const pkMatch = body.match(/PRIMARY\s+KEY\s*\(([^)]+)\)/i);
      const hasInlinePk = /\bPRIMARY\s+KEY\b/i.test(body);
      if (!pkMatch && !hasInlinePk) {
        findings.push({
          ruleId: 'ddl-missing-pk',
          severity: 'critical',
          group: '主键与字符集',
          table,
          line: stmt.startLine,
          title: `表 ${table} 缺少显式主键（PRIMARY KEY）`,
          evidence: `CREATE TABLE ${table} 未定义 PRIMARY KEY`,
          why: 'InnoDB 会隐式创建 6 字节 ROWID 聚簇索引；在主从复制/行格式同步及 Online DDL 工具（gh-ost / pt-osc）下极易引发全表扫描甚至无法迁移。',
          suggestionSql: `ALTER TABLE \`${table}\` ADD COLUMN id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY FIRST;`,
          verifyCmd: `SHOW CREATE TABLE \`${table}\`\\G`,
          relatedTopicId: 'mysql',
        });
      }

      // 2. Random / String UUID primary key
      if (pkMatch) {
        const pkCol = pkMatch[1].split(',')[0].trim().replace(/`/g, '');
        const colDefRe = new RegExp(`(?:^|,|\\n)\\s*\`?${pkCol}\`?\\s+(VARCHAR|CHAR)\\s*\\(`, 'i');
        if (colDefRe.test(body)) {
          findings.push({
            ruleId: 'ddl-string-pk',
            severity: 'warn',
            group: '主键与字符集',
            table,
            line: stmt.startLine,
            title: `表 ${table} 使用字符型主键（${pkCol}）存在随机写入页分裂风险`,
            evidence: `PRIMARY KEY (${pkCol}) 为 VARCHAR/CHAR`,
            why: '无序字符串主键（如 UUIDv4）不仅占空间（还会放大所有二级索引叶子节点体积），而且每次插入随机写 B+ 树页，造成严重页分裂与碎片。',
            suggestionSql: `-- 优先使用 BIGINT UNSIGNED 自增 / 雪花 / Leaf 双 Buffer，或采用时间有序 UUIDv7 BINARY(16)`,
            verifyCmd: `SELECT index_name, stat_value FROM mysql.innodb_index_stats WHERE table_name='${table}';`,
            relatedTopicId: 'distid',
          });
        }
      }

      // 3. utf8 (3-byte utf8mb3) instead of utf8mb4
      if (/CHARSET\s*=?\s*utf8\b(?!mb4)/i.test(tail) || /CHARACTER\s+SET\s+utf8\b(?!mb4)/i.test(tail)) {
        findings.push({
          ruleId: 'ddl-utf8mb3',
          severity: 'warn',
          group: '主键与字符集',
          table,
          line: stmt.startLine,
          title: `表 ${table} 使用已弃用的 utf8（3 字节 utf8mb3）`,
          evidence: 'DEFAULT CHARSET=utf8（无法存储 4 字节 Emoji 与生僻字）',
          why: '遇到 Emoji、生僻汉字或部分国际字符会直接报 Incorrect string value 写入失败；MySQL 8.0 已明确弃用 utf8mb3。',
          suggestionSql: `CREATE TABLE \`${table}\` (...) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;`,
          verifyCmd: `SHOW TABLE STATUS LIKE '${table}';`,
          relatedTopicId: 'mysql',
        });
      }

      // 4. TIMESTAMP 2038 check
      if (/\bTIMESTAMP\b/i.test(body)) {
        findings.push({
          ruleId: 'ddl-timestamp-2038',
          severity: 'info',
          group: '类型与约束',
          table,
          line: stmt.startLine,
          title: `表 ${table} 包含 TIMESTAMP 列（受 2038 年上限与时区隐式转换影响）`,
          evidence: '存在 TIMESTAMP 字段定义',
          why: 'MySQL TIMESTAMP 上限为 2038-01-19，且查询时受会话 time_zone 影响；长期业务/订单截止时间推荐使用 DATETIME(3)。',
          suggestionSql: `-- 改为 DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3)`,
          verifyCmd: `SHOW VARIABLES LIKE '%time_zone%';`,
          relatedTopicId: 'mysql',
        });
      }

      // 5. FLOAT / DOUBLE for money-like columns
      const floatMoney = body.match(/`?([a-zA-Z0-9_]*(?:amount|price|money|fee|balance)[a-zA-Z0-9_]*)`?\s+(FLOAT|DOUBLE)\b/i);
      if (floatMoney) {
        findings.push({
          ruleId: 'ddl-float-money',
          severity: 'critical',
          group: '类型与约束',
          table,
          line: stmt.startLine,
          title: `金额字段 ${floatMoney[1]} 使用了浮点类型 ${floatMoney[2].toUpperCase()}`,
          evidence: `${table}.${floatMoney[1]} ${floatMoney[2]}`,
          why: '二进制浮点数无法精确表示十进制小数（如 0.1 + 0.2 != 0.3），对账与结算必定出现分厘误差。',
          suggestionSql: `-- 金额统一使用 DECIMAL(14,2) 或以「分」为单位的 BIGINT`,
          verifyCmd: `SHOW COLUMNS FROM \`${table}\` LIKE '${floatMoney[1]}';`,
          relatedTopicId: 'datavalidate',
        });
      }

      // 6. Redundant prefix indexes: idx_a(a) + idx_a_b(a, b)
      const indexes = parseIndexColumns(body);
      for (let i = 0; i < indexes.length; i++) {
        for (let j = 0; j < indexes.length; j++) {
          if (i === j) continue;
          const a = indexes[i];
          const b = indexes[j];
          if (a.cols.length < b.cols.length && a.cols.every((c, k) => b.cols[k] === c)) {
            findings.push({
              ruleId: 'ddl-redundant-index',
              severity: 'warn',
              group: '索引规范',
              table,
              line: stmt.startLine + a.lineOffset,
              title: `冗余前缀索引：${a.name}(${a.cols.join(',')}) 已被 ${b.name}(${b.cols.join(',')}) 覆盖`,
              evidence: `最左前缀完全包含`,
              why: '冗余索引不会带来额外的查询加速，却会让每次 INSERT/UPDATE/DELETE 多维护一棵 B+ 树并浪费 Buffer Pool。',
              suggestionSql: `ALTER TABLE \`${table}\` DROP INDEX \`${a.name}\`;`,
              verifyCmd: `SELECT * FROM sys.schema_redundant_indexes WHERE table_name='${table}';`,
              relatedTopicId: 'sqlplan',
            });
            break;
          }
        }
      }

      // 7. TEXT/BLOB with DEFAULT literal
      if (/\b(?:TINY|MEDIUM|LONG)?TEXT\b[^\n,]*\bDEFAULT\b/i.test(body)) {
        findings.push({
          ruleId: 'ddl-text-default',
          severity: 'warn',
          group: '类型与约束',
          table,
          line: stmt.startLine,
          title: `表 ${table} 对 TEXT 列设置了 DEFAULT 值（MySQL 8 之前或非表达式会报错）`,
          evidence: 'TEXT ... DEFAULT ...',
          why: '传统 MySQL 不允许 BLOB/TEXT 列设置非 NULL 常量默认值，跨环境执行迁移脚本容易直接中断。',
          suggestionSql: `-- 改用 VARCHAR(N) DEFAULT ''，或去掉 TEXT 的字面量 DEFAULT 改为允许 NULL / 应用层兜底`,
          verifyCmd: `SELECT @@version;`,
          relatedTopicId: 'flyway',
        });
      }
      continue;
    }

    // ALTER TABLE checks
    const alterMatch = sql.match(/^ALTER\s+TABLE\s+(?:`?[a-zA-Z0-9_]+`?\.)?`?([a-zA-Z0-9_]+)`?\s+([\s\S]+)$/i);
    if (alterMatch) {
      const table = alterMatch[1];
      const action = alterMatch[2];
      tableSet.add(table);

      const hasOnlineAlgo = /ALGORITHM\s*=\s*(INSTANT|INPLACE)/i.test(action);
      const isRiskyCopy = /\b(MODIFY\s+COLUMN|CHANGE\s+COLUMN|CONVERT\s+TO\s+CHARACTER\s+SET|DROP\s+COLUMN)\b/i.test(action);
      const isAddIndexNoAlgo = /\bADD\s+(?:UNIQUE\s+)?(?:INDEX|KEY)\b/i.test(action) && !hasOnlineAlgo;

      if (isRiskyCopy && !hasOnlineAlgo) {
        lockingDdlCount++;
        findings.push({
          ruleId: 'ddl-locking-alter',
          severity: 'critical',
          group: '锁表风险',
          table,
          line: stmt.startLine,
          title: `高危 ALTER TABLE ${table} 可能触发拷贝重建或阻塞写入`,
          evidence: action.replace(/\s+/g, ' ').slice(0, 72),
          why: 'MODIFY/CHANGE 列类型或字符集及部分 DROP COLUMN 操作往往需要重建整张表并持有 Metadata Lock，大表会直接拖垮在线写入与读查询。',
          suggestionSql: `-- 大表（>= 百万行或数 GB）务必使用 gh-ost / pt-online-schema-change 并按 Expand-Contract 分两步发布：\n-- 1) 新增影子列（ALGORITHM=INSTANT） -> 2) 双写回填 -> 3) 切换读写 -> 4) 延迟删旧列`,
          verifyCmd: `ALTER TABLE \`${table}\` ..., ALGORITHM=INPLACE, LOCK=NONE; # 预发验证是否支持无锁`,
          relatedTopicId: 'zerodowntime',
        });
      } else if (isAddIndexNoAlgo) {
        lockingDdlCount++;
        findings.push({
          ruleId: 'ddl-index-no-algorithm',
          severity: 'warn',
          group: '锁表风险',
          table,
          line: stmt.startLine,
          title: `表 ${table} 新增索引未显式声明 ALGORITHM=INPLACE, LOCK=NONE`,
          evidence: action.replace(/\s+/g, ' ').slice(0, 72),
          why: '未显式写 LOCK=NONE 时，若因历史约束或版本差异回退为锁表拷贝，迁移脚本不会立即失败而是直接阻塞线上流量。',
          suggestionSql: `${sql.replace(/;$/, '')}, ALGORITHM=INPLACE, LOCK=NONE;`,
          verifyCmd: `SHOW PROCESSLIST; # 迁移期持续观察 Waiting for table metadata lock`,
          relatedTopicId: 'zerodowntime',
        });
      }
    }
  }

  if (cleanStatements.length === 0) {
    notices.push({
      level: 'warn',
      message: '未识别到 CREATE TABLE 或 ALTER TABLE 语句。支持 Flyway / Liquibase SQL 迁移脚本。',
    });
  }

  const tableNames = Array.from(tableSet);
  const facts: DdlFacts = {
    statementCount: cleanStatements.length,
    lockingDdlCount,
    tableNames,
  };

  const order: Record<PreflightSeverity, number> = { critical: 0, warn: 1, info: 2 };
  findings.sort((a, b) => order[a.severity] - order[b.severity] || a.line - b.line);

  const counts = {
    critical: findings.filter((f) => f.severity === 'critical').length,
    warn: findings.filter((f) => f.severity === 'warn').length,
    info: findings.filter((f) => f.severity === 'info').length,
  };
  const triggered = new Set(findings.map((f) => f.ruleId)).size;

  return {
    statementCount: cleanStatements.length,
    lockingDdlCount,
    tableNames,
    findings,
    notices,
    facts,
    counts,
    passedRuleCount: Math.max(0, TOTAL_DDL_RULES - triggered),
    totalRuleCount: TOTAL_DDL_RULES,
  };
}

export function buildDdlNodeSummary(result: DdlAnalysisResult): NodeReportSummary {
  const hasError = result.notices.some((n) => n.level === 'error');
  if (!result.facts && !hasError) {
    return {
      nodeId: 'ddl',
      status: 'idle',
      counts: { critical: 0, warn: 0, info: 0 },
      passedRuleCount: 0,
      totalRuleCount: TOTAL_DDL_RULES,
      headline: '待载入 CREATE / ALTER TABLE SQL',
      findings: [],
      hasError: false,
    };
  }
  const status = hasError
    ? 'error'
    : result.counts.critical > 0 || result.counts.warn > 0
      ? 'risk'
      : 'pass';
  const headline = hasError
    ? 'SQL 解析超限'
    : `${result.statementCount} 条语句 · 锁表风险 ${result.lockingDdlCount}`;
  return {
    nodeId: 'ddl',
    status,
    counts: result.counts,
    passedRuleCount: result.passedRuleCount,
    totalRuleCount: TOTAL_DDL_RULES,
    headline,
    findings: result.findings.map((f) => ({
      ruleId: f.ruleId,
      severity: f.severity,
      group: f.group,
      location: `${f.table} (第 ${f.line} 行)`,
      title: f.title,
    })),
    hasError,
  };
}

export function buildDdlMarkdownReport(result: DdlAnalysisResult): string {
  const lines = [
    '# MySQL DDL / 迁移脚本体检单',
    '',
    `- 解析语句数：${result.statementCount} · 涉及表：${result.tableNames.join(', ') || '无'}`,
    `- 锁表风险语句：${result.lockingDdlCount}`,
    `- 风险统计：严重 ${result.counts.critical} · 高危 ${result.counts.warn} · 建议 ${result.counts.info}`,
    '',
  ];
  for (const f of result.findings) {
    const label = f.severity === 'critical' ? '严重' : f.severity === 'warn' ? '高危' : '建议';
    lines.push(
      `### [${label}] ${f.title}`,
      `- 表：\`${f.table}\` · 第 ${f.line} 行 · 证据：\`${f.evidence}\``,
      `- 原因：${f.why}`,
      '',
      '```sql',
      f.suggestionSql,
      '```',
      ''
    );
  }
  return lines.join('\n');
}
