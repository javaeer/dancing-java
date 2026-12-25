#!/usr/bin/env node

// scripts/dj-check.ts
import fs from "node:fs";
import path from "node:path";

// src/lib/ddlAnalyzer.ts
var MAX_DDL_BYTES = 256 * 1024;
var TOTAL_DDL_RULES = 8;
function stripSqlComments(sql) {
  return sql.replace(/--[^\n]*/g, "").replace(/\/\*[\s\S]*?\*\//g, "");
}
function getLineNumber(fullText, index) {
  return fullText.slice(0, Math.max(0, index)).split("\n").length;
}
function parseIndexColumns(body) {
  const results = [];
  const re = /(?:UNIQUE\s+)?(?:KEY|INDEX)\s+`?([a-zA-Z0-9_]+)`?\s*\(([^)]+)\)/gi;
  let m;
  while ((m = re.exec(body)) !== null) {
    const cols = m[2].split(",").map((c) => c.trim().replace(/`/g, "").split(/\s+/)[0].replace(/\(\d+\)$/, "").toLowerCase()).filter(Boolean);
    results.push({ name: m[1], cols, lineOffset: getLineNumber(body, m.index) - 1 });
  }
  return results;
}
function analyzeDdl(rawInput) {
  const notices = [];
  const findings = [];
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
      totalRuleCount: TOTAL_DDL_RULES
    };
  }
  const byteLen = new TextEncoder().encode(rawInput).length;
  if (byteLen > MAX_DDL_BYTES) {
    notices.push({
      level: "error",
      message: `SQL \u4F53\u79EF ${Math.round(byteLen / 1024)}KB \u8D85\u8FC7 ${Math.round(MAX_DDL_BYTES / 1024)}KB \u5B89\u5168\u4E0A\u9650\uFF0C\u8BF7\u4EC5\u7C98\u8D34\u5355\u6B21\u8FC1\u79FB\u811A\u672C\u3002`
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
      totalRuleCount: TOTAL_DDL_RULES
    };
  }
  const cleanStatements = [];
  let cursor = 0;
  for (const rawPart of rawInput.split(";")) {
    const cleaned = stripSqlComments(rawPart).trim();
    const startLine = getLineNumber(rawInput, cursor);
    cursor += rawPart.length + 1;
    if (cleaned) cleanStatements.push({ text: cleaned, startLine });
  }
  const tableSet = /* @__PURE__ */ new Set();
  let lockingDdlCount = 0;
  for (const stmt of cleanStatements) {
    const sql = stmt.text;
    const createMatch = sql.match(/^CREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?(?:`?[a-zA-Z0-9_]+`?\.)?`?([a-zA-Z0-9_]+)`?\s*\(([\s\S]*)\)([\s\S]*)$/i);
    if (createMatch) {
      const table = createMatch[1];
      const body = createMatch[2];
      const tail = createMatch[3] ?? "";
      tableSet.add(table);
      const pkMatch = body.match(/PRIMARY\s+KEY\s*\(([^)]+)\)/i);
      const hasInlinePk = /\bPRIMARY\s+KEY\b/i.test(body);
      if (!pkMatch && !hasInlinePk) {
        findings.push({
          ruleId: "ddl-missing-pk",
          severity: "critical",
          group: "\u4E3B\u952E\u4E0E\u5B57\u7B26\u96C6",
          table,
          line: stmt.startLine,
          title: `\u8868 ${table} \u7F3A\u5C11\u663E\u5F0F\u4E3B\u952E\uFF08PRIMARY KEY\uFF09`,
          evidence: `CREATE TABLE ${table} \u672A\u5B9A\u4E49 PRIMARY KEY`,
          why: "InnoDB \u4F1A\u9690\u5F0F\u521B\u5EFA 6 \u5B57\u8282 ROWID \u805A\u7C07\u7D22\u5F15\uFF1B\u5728\u4E3B\u4ECE\u590D\u5236/\u884C\u683C\u5F0F\u540C\u6B65\u53CA Online DDL \u5DE5\u5177\uFF08gh-ost / pt-osc\uFF09\u4E0B\u6781\u6613\u5F15\u53D1\u5168\u8868\u626B\u63CF\u751A\u81F3\u65E0\u6CD5\u8FC1\u79FB\u3002",
          suggestionSql: `ALTER TABLE \`${table}\` ADD COLUMN id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY FIRST;`,
          verifyCmd: `SHOW CREATE TABLE \`${table}\`\\G`,
          relatedTopicId: "mysql"
        });
      }
      if (pkMatch) {
        const pkCol = pkMatch[1].split(",")[0].trim().replace(/`/g, "");
        const colDefRe = new RegExp(`(?:^|,|\\n)\\s*\`?${pkCol}\`?\\s+(VARCHAR|CHAR)\\s*\\(`, "i");
        if (colDefRe.test(body)) {
          findings.push({
            ruleId: "ddl-string-pk",
            severity: "warn",
            group: "\u4E3B\u952E\u4E0E\u5B57\u7B26\u96C6",
            table,
            line: stmt.startLine,
            title: `\u8868 ${table} \u4F7F\u7528\u5B57\u7B26\u578B\u4E3B\u952E\uFF08${pkCol}\uFF09\u5B58\u5728\u968F\u673A\u5199\u5165\u9875\u5206\u88C2\u98CE\u9669`,
            evidence: `PRIMARY KEY (${pkCol}) \u4E3A VARCHAR/CHAR`,
            why: "\u65E0\u5E8F\u5B57\u7B26\u4E32\u4E3B\u952E\uFF08\u5982 UUIDv4\uFF09\u4E0D\u4EC5\u5360\u7A7A\u95F4\uFF08\u8FD8\u4F1A\u653E\u5927\u6240\u6709\u4E8C\u7EA7\u7D22\u5F15\u53F6\u5B50\u8282\u70B9\u4F53\u79EF\uFF09\uFF0C\u800C\u4E14\u6BCF\u6B21\u63D2\u5165\u968F\u673A\u5199 B+ \u6811\u9875\uFF0C\u9020\u6210\u4E25\u91CD\u9875\u5206\u88C2\u4E0E\u788E\u7247\u3002",
            suggestionSql: `-- \u4F18\u5148\u4F7F\u7528 BIGINT UNSIGNED \u81EA\u589E / \u96EA\u82B1 / Leaf \u53CC Buffer\uFF0C\u6216\u91C7\u7528\u65F6\u95F4\u6709\u5E8F UUIDv7 BINARY(16)`,
            verifyCmd: `SELECT index_name, stat_value FROM mysql.innodb_index_stats WHERE table_name='${table}';`,
            relatedTopicId: "distid"
          });
        }
      }
      if (/CHARSET\s*=?\s*utf8\b(?!mb4)/i.test(tail) || /CHARACTER\s+SET\s+utf8\b(?!mb4)/i.test(tail)) {
        findings.push({
          ruleId: "ddl-utf8mb3",
          severity: "warn",
          group: "\u4E3B\u952E\u4E0E\u5B57\u7B26\u96C6",
          table,
          line: stmt.startLine,
          title: `\u8868 ${table} \u4F7F\u7528\u5DF2\u5F03\u7528\u7684 utf8\uFF083 \u5B57\u8282 utf8mb3\uFF09`,
          evidence: "DEFAULT CHARSET=utf8\uFF08\u65E0\u6CD5\u5B58\u50A8 4 \u5B57\u8282 Emoji \u4E0E\u751F\u50FB\u5B57\uFF09",
          why: "\u9047\u5230 Emoji\u3001\u751F\u50FB\u6C49\u5B57\u6216\u90E8\u5206\u56FD\u9645\u5B57\u7B26\u4F1A\u76F4\u63A5\u62A5 Incorrect string value \u5199\u5165\u5931\u8D25\uFF1BMySQL 8.0 \u5DF2\u660E\u786E\u5F03\u7528 utf8mb3\u3002",
          suggestionSql: `CREATE TABLE \`${table}\` (...) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;`,
          verifyCmd: `SHOW TABLE STATUS LIKE '${table}';`,
          relatedTopicId: "mysql"
        });
      }
      if (/\bTIMESTAMP\b/i.test(body)) {
        findings.push({
          ruleId: "ddl-timestamp-2038",
          severity: "info",
          group: "\u7C7B\u578B\u4E0E\u7EA6\u675F",
          table,
          line: stmt.startLine,
          title: `\u8868 ${table} \u5305\u542B TIMESTAMP \u5217\uFF08\u53D7 2038 \u5E74\u4E0A\u9650\u4E0E\u65F6\u533A\u9690\u5F0F\u8F6C\u6362\u5F71\u54CD\uFF09`,
          evidence: "\u5B58\u5728 TIMESTAMP \u5B57\u6BB5\u5B9A\u4E49",
          why: "MySQL TIMESTAMP \u4E0A\u9650\u4E3A 2038-01-19\uFF0C\u4E14\u67E5\u8BE2\u65F6\u53D7\u4F1A\u8BDD time_zone \u5F71\u54CD\uFF1B\u957F\u671F\u4E1A\u52A1/\u8BA2\u5355\u622A\u6B62\u65F6\u95F4\u63A8\u8350\u4F7F\u7528 DATETIME(3)\u3002",
          suggestionSql: `-- \u6539\u4E3A DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3)`,
          verifyCmd: `SHOW VARIABLES LIKE '%time_zone%';`,
          relatedTopicId: "mysql"
        });
      }
      const floatMoney = body.match(/`?([a-zA-Z0-9_]*(?:amount|price|money|fee|balance)[a-zA-Z0-9_]*)`?\s+(FLOAT|DOUBLE)\b/i);
      if (floatMoney) {
        findings.push({
          ruleId: "ddl-float-money",
          severity: "critical",
          group: "\u7C7B\u578B\u4E0E\u7EA6\u675F",
          table,
          line: stmt.startLine,
          title: `\u91D1\u989D\u5B57\u6BB5 ${floatMoney[1]} \u4F7F\u7528\u4E86\u6D6E\u70B9\u7C7B\u578B ${floatMoney[2].toUpperCase()}`,
          evidence: `${table}.${floatMoney[1]} ${floatMoney[2]}`,
          why: "\u4E8C\u8FDB\u5236\u6D6E\u70B9\u6570\u65E0\u6CD5\u7CBE\u786E\u8868\u793A\u5341\u8FDB\u5236\u5C0F\u6570\uFF08\u5982 0.1 + 0.2 != 0.3\uFF09\uFF0C\u5BF9\u8D26\u4E0E\u7ED3\u7B97\u5FC5\u5B9A\u51FA\u73B0\u5206\u5398\u8BEF\u5DEE\u3002",
          suggestionSql: `-- \u91D1\u989D\u7EDF\u4E00\u4F7F\u7528 DECIMAL(14,2) \u6216\u4EE5\u300C\u5206\u300D\u4E3A\u5355\u4F4D\u7684 BIGINT`,
          verifyCmd: `SHOW COLUMNS FROM \`${table}\` LIKE '${floatMoney[1]}';`,
          relatedTopicId: "datavalidate"
        });
      }
      const indexes = parseIndexColumns(body);
      for (let i = 0; i < indexes.length; i++) {
        for (let j = 0; j < indexes.length; j++) {
          if (i === j) continue;
          const a = indexes[i];
          const b = indexes[j];
          if (a.cols.length < b.cols.length && a.cols.every((c, k) => b.cols[k] === c)) {
            findings.push({
              ruleId: "ddl-redundant-index",
              severity: "warn",
              group: "\u7D22\u5F15\u89C4\u8303",
              table,
              line: stmt.startLine + a.lineOffset,
              title: `\u5197\u4F59\u524D\u7F00\u7D22\u5F15\uFF1A${a.name}(${a.cols.join(",")}) \u5DF2\u88AB ${b.name}(${b.cols.join(",")}) \u8986\u76D6`,
              evidence: `\u6700\u5DE6\u524D\u7F00\u5B8C\u5168\u5305\u542B`,
              why: "\u5197\u4F59\u7D22\u5F15\u4E0D\u4F1A\u5E26\u6765\u989D\u5916\u7684\u67E5\u8BE2\u52A0\u901F\uFF0C\u5374\u4F1A\u8BA9\u6BCF\u6B21 INSERT/UPDATE/DELETE \u591A\u7EF4\u62A4\u4E00\u68F5 B+ \u6811\u5E76\u6D6A\u8D39 Buffer Pool\u3002",
              suggestionSql: `ALTER TABLE \`${table}\` DROP INDEX \`${a.name}\`;`,
              verifyCmd: `SELECT * FROM sys.schema_redundant_indexes WHERE table_name='${table}';`,
              relatedTopicId: "sqlplan"
            });
            break;
          }
        }
      }
      if (/\b(?:TINY|MEDIUM|LONG)?TEXT\b[^\n,]*\bDEFAULT\b/i.test(body)) {
        findings.push({
          ruleId: "ddl-text-default",
          severity: "warn",
          group: "\u7C7B\u578B\u4E0E\u7EA6\u675F",
          table,
          line: stmt.startLine,
          title: `\u8868 ${table} \u5BF9 TEXT \u5217\u8BBE\u7F6E\u4E86 DEFAULT \u503C\uFF08MySQL 8 \u4E4B\u524D\u6216\u975E\u8868\u8FBE\u5F0F\u4F1A\u62A5\u9519\uFF09`,
          evidence: "TEXT ... DEFAULT ...",
          why: "\u4F20\u7EDF MySQL \u4E0D\u5141\u8BB8 BLOB/TEXT \u5217\u8BBE\u7F6E\u975E NULL \u5E38\u91CF\u9ED8\u8BA4\u503C\uFF0C\u8DE8\u73AF\u5883\u6267\u884C\u8FC1\u79FB\u811A\u672C\u5BB9\u6613\u76F4\u63A5\u4E2D\u65AD\u3002",
          suggestionSql: `-- \u6539\u7528 VARCHAR(N) DEFAULT ''\uFF0C\u6216\u53BB\u6389 TEXT \u7684\u5B57\u9762\u91CF DEFAULT \u6539\u4E3A\u5141\u8BB8 NULL / \u5E94\u7528\u5C42\u515C\u5E95`,
          verifyCmd: `SELECT @@version;`,
          relatedTopicId: "flyway"
        });
      }
      continue;
    }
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
          ruleId: "ddl-locking-alter",
          severity: "critical",
          group: "\u9501\u8868\u98CE\u9669",
          table,
          line: stmt.startLine,
          title: `\u9AD8\u5371 ALTER TABLE ${table} \u53EF\u80FD\u89E6\u53D1\u62F7\u8D1D\u91CD\u5EFA\u6216\u963B\u585E\u5199\u5165`,
          evidence: action.replace(/\s+/g, " ").slice(0, 72),
          why: "MODIFY/CHANGE \u5217\u7C7B\u578B\u6216\u5B57\u7B26\u96C6\u53CA\u90E8\u5206 DROP COLUMN \u64CD\u4F5C\u5F80\u5F80\u9700\u8981\u91CD\u5EFA\u6574\u5F20\u8868\u5E76\u6301\u6709 Metadata Lock\uFF0C\u5927\u8868\u4F1A\u76F4\u63A5\u62D6\u57AE\u5728\u7EBF\u5199\u5165\u4E0E\u8BFB\u67E5\u8BE2\u3002",
          suggestionSql: `-- \u5927\u8868\uFF08>= \u767E\u4E07\u884C\u6216\u6570 GB\uFF09\u52A1\u5FC5\u4F7F\u7528 gh-ost / pt-online-schema-change \u5E76\u6309 Expand-Contract \u5206\u4E24\u6B65\u53D1\u5E03\uFF1A
-- 1) \u65B0\u589E\u5F71\u5B50\u5217\uFF08ALGORITHM=INSTANT\uFF09 -> 2) \u53CC\u5199\u56DE\u586B -> 3) \u5207\u6362\u8BFB\u5199 -> 4) \u5EF6\u8FDF\u5220\u65E7\u5217`,
          verifyCmd: `ALTER TABLE \`${table}\` ..., ALGORITHM=INPLACE, LOCK=NONE; # \u9884\u53D1\u9A8C\u8BC1\u662F\u5426\u652F\u6301\u65E0\u9501`,
          relatedTopicId: "zerodowntime"
        });
      } else if (isAddIndexNoAlgo) {
        lockingDdlCount++;
        findings.push({
          ruleId: "ddl-index-no-algorithm",
          severity: "warn",
          group: "\u9501\u8868\u98CE\u9669",
          table,
          line: stmt.startLine,
          title: `\u8868 ${table} \u65B0\u589E\u7D22\u5F15\u672A\u663E\u5F0F\u58F0\u660E ALGORITHM=INPLACE, LOCK=NONE`,
          evidence: action.replace(/\s+/g, " ").slice(0, 72),
          why: "\u672A\u663E\u5F0F\u5199 LOCK=NONE \u65F6\uFF0C\u82E5\u56E0\u5386\u53F2\u7EA6\u675F\u6216\u7248\u672C\u5DEE\u5F02\u56DE\u9000\u4E3A\u9501\u8868\u62F7\u8D1D\uFF0C\u8FC1\u79FB\u811A\u672C\u4E0D\u4F1A\u7ACB\u5373\u5931\u8D25\u800C\u662F\u76F4\u63A5\u963B\u585E\u7EBF\u4E0A\u6D41\u91CF\u3002",
          suggestionSql: `${sql.replace(/;$/, "")}, ALGORITHM=INPLACE, LOCK=NONE;`,
          verifyCmd: `SHOW PROCESSLIST; # \u8FC1\u79FB\u671F\u6301\u7EED\u89C2\u5BDF Waiting for table metadata lock`,
          relatedTopicId: "zerodowntime"
        });
      }
    }
  }
  if (cleanStatements.length === 0) {
    notices.push({
      level: "warn",
      message: "\u672A\u8BC6\u522B\u5230 CREATE TABLE \u6216 ALTER TABLE \u8BED\u53E5\u3002\u652F\u6301 Flyway / Liquibase SQL \u8FC1\u79FB\u811A\u672C\u3002"
    });
  }
  const tableNames = Array.from(tableSet);
  const facts = {
    statementCount: cleanStatements.length,
    lockingDdlCount,
    tableNames
  };
  const order = { critical: 0, warn: 1, info: 2 };
  findings.sort((a, b) => order[a.severity] - order[b.severity] || a.line - b.line);
  const counts = {
    critical: findings.filter((f) => f.severity === "critical").length,
    warn: findings.filter((f) => f.severity === "warn").length,
    info: findings.filter((f) => f.severity === "info").length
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
    totalRuleCount: TOTAL_DDL_RULES
  };
}
function buildDdlNodeSummary(result) {
  const hasError = result.notices.some((n) => n.level === "error");
  if (!result.facts && !hasError) {
    return {
      nodeId: "ddl",
      status: "idle",
      counts: { critical: 0, warn: 0, info: 0 },
      passedRuleCount: 0,
      totalRuleCount: TOTAL_DDL_RULES,
      headline: "\u5F85\u8F7D\u5165 CREATE / ALTER TABLE SQL",
      findings: [],
      hasError: false
    };
  }
  const status = hasError ? "error" : result.counts.critical > 0 || result.counts.warn > 0 ? "risk" : "pass";
  const headline = hasError ? "SQL \u89E3\u6790\u8D85\u9650" : `${result.statementCount} \u6761\u8BED\u53E5 \xB7 \u9501\u8868\u98CE\u9669 ${result.lockingDdlCount}`;
  return {
    nodeId: "ddl",
    status,
    counts: result.counts,
    passedRuleCount: result.passedRuleCount,
    totalRuleCount: TOTAL_DDL_RULES,
    headline,
    findings: result.findings.map((f) => ({
      ruleId: f.ruleId,
      severity: f.severity,
      group: f.group,
      location: `${f.table} (\u7B2C ${f.line} \u884C)`,
      title: f.title
    })),
    hasError
  };
}
function buildDdlMarkdownReport(result) {
  const lines = [
    "# MySQL DDL / \u8FC1\u79FB\u811A\u672C\u4F53\u68C0\u5355",
    "",
    `- \u89E3\u6790\u8BED\u53E5\u6570\uFF1A${result.statementCount} \xB7 \u6D89\u53CA\u8868\uFF1A${result.tableNames.join(", ") || "\u65E0"}`,
    `- \u9501\u8868\u98CE\u9669\u8BED\u53E5\uFF1A${result.lockingDdlCount}`,
    `- \u98CE\u9669\u7EDF\u8BA1\uFF1A\u4E25\u91CD ${result.counts.critical} \xB7 \u9AD8\u5371 ${result.counts.warn} \xB7 \u5EFA\u8BAE ${result.counts.info}`,
    ""
  ];
  for (const f of result.findings) {
    const label = f.severity === "critical" ? "\u4E25\u91CD" : f.severity === "warn" ? "\u9AD8\u5371" : "\u5EFA\u8BAE";
    lines.push(
      `### [${label}] ${f.title}`,
      `- \u8868\uFF1A\`${f.table}\` \xB7 \u7B2C ${f.line} \u884C \xB7 \u8BC1\u636E\uFF1A\`${f.evidence}\``,
      `- \u539F\u56E0\uFF1A${f.why}`,
      "",
      "```sql",
      f.suggestionSql,
      "```",
      ""
    );
  }
  return lines.join("\n");
}

// src/lib/depsAnalyzer.ts
var MAX_DEPS_BYTES = 512 * 1024;
var DEPS_TOTAL_RULES = 9;
function parseVersionNums(ver) {
  const m = ver.match(/^(\d+)\.(\d+)(?:\.(\d+))?/);
  if (!m) return null;
  return [Number(m[1]), Number(m[2]), Number(m[3] ?? 0)];
}
function versionLessThan(ver, target) {
  const nums = parseVersionNums(ver);
  if (!nums) return false;
  for (let i = 0; i < 3; i++) {
    if (nums[i] !== target[i]) return nums[i] < target[i];
  }
  return false;
}
function detectFormatAndParse(raw) {
  const deps = [];
  if (/<project[\s>]|<dependency[\s>]|<parent[\s>]/i.test(raw)) {
    const props = /* @__PURE__ */ new Map();
    const propBlockMatch = raw.match(/<properties>([\s\S]*?)<\/properties>/i);
    if (propBlockMatch) {
      const propRe = /<([A-Za-z0-9._-]+)>([^<]+)<\/\1>/g;
      let pm;
      while ((pm = propRe.exec(propBlockMatch[1])) !== null) {
        props.set(pm[1].trim(), pm[2].trim());
      }
    }
    const resolveVer = (v) => {
      const m = v.match(/^\$\{([^}]+)\}$/);
      return m ? props.get(m[1]) ?? v : v;
    };
    const blockRe = /<(dependency|parent)>([\s\S]*?)<\/\1>/gi;
    let bm;
    while ((bm = blockRe.exec(raw)) !== null) {
      const body = bm[2];
      const g = body.match(/<groupId>([^<]+)<\/groupId>/i)?.[1]?.trim() ?? "";
      const a = body.match(/<artifactId>([^<]+)<\/artifactId>/i)?.[1]?.trim() ?? "";
      const vRaw = body.match(/<version>([^<]+)<\/version>/i)?.[1]?.trim() ?? "";
      if (g && a) deps.push({ groupId: g, artifactId: a, version: resolveVer(vRaw) });
    }
    return { format: "maven-pom", deps };
  }
  if (/\b(?:implementation|api|compileOnly|runtimeOnly|testImplementation|id)\s*[('"]/.test(raw)) {
    const bootPlugin = raw.match(/org\.springframework\.boot['"]?\s*\)?\s*version\s*['"]([^'"]+)['"]/i);
    if (bootPlugin) {
      deps.push({
        groupId: "org.springframework.boot",
        artifactId: "spring-boot-starter-parent",
        version: bootPlugin[1]
      });
    }
    const coordRe = /['"]([a-zA-Z0-9._-]+):([a-zA-Z0-9._-]+):([a-zA-Z0-9._+-]+)['"]/g;
    let cm;
    while ((cm = coordRe.exec(raw)) !== null) {
      deps.push({ groupId: cm[1], artifactId: cm[2], version: cm[3] });
    }
    return { format: "gradle", deps };
  }
  if (/^\s*\[(?:versions|libraries|plugins)\]/m.test(raw)) {
    const versions = /* @__PURE__ */ new Map();
    let section = "";
    for (const rawLine of raw.split(/\r?\n/)) {
      const line = rawLine.replace(/#.*$/, "").trim();
      if (!line) continue;
      const secMatch = line.match(/^\[([a-zA-Z0-9_-]+)\]$/);
      if (secMatch) {
        section = secMatch[1].toLowerCase();
        continue;
      }
      if (section === "versions") {
        const vm = line.match(/^([A-Za-z0-9._-]+)\s*=\s*["']([^"']+)["']/);
        if (vm) versions.set(vm[1], vm[2]);
      } else if (section === "plugins") {
        if (/org\.springframework\.boot/i.test(line)) {
          const ref = line.match(/version\.ref\s*=\s*["']([^"']+)["']/)?.[1];
          const lit = line.match(/version\s*=\s*["']([^"']+)["']/)?.[1];
          const ver = (ref ? versions.get(ref) : lit) ?? "";
          if (ver) {
            deps.push({
              groupId: "org.springframework.boot",
              artifactId: "spring-boot-starter-parent",
              version: ver
            });
          }
        }
      } else if (section === "libraries") {
        const modMatch = line.match(/module\s*=\s*["']([^"':]+):([^"':]+)["']/);
        const grpMatch = line.match(/group\s*=\s*["']([^"']+)["']/);
        const nameMatch = line.match(/name\s*=\s*["']([^"']+)["']/);
        const refMatch = line.match(/version\.ref\s*=\s*["']([^"']+)["']/);
        const litVerMatch = line.match(/(?<![.])version\s*=\s*["']([^"']+)["']/);
        const shorthandMatch = line.match(/=\s*["']([a-zA-Z0-9._-]+):([a-zA-Z0-9._-]+):([a-zA-Z0-9._+-]+)["']/);
        if (shorthandMatch) {
          deps.push({ groupId: shorthandMatch[1], artifactId: shorthandMatch[2], version: shorthandMatch[3] });
        } else if (modMatch) {
          const v = (refMatch ? versions.get(refMatch[1]) : litVerMatch?.[1]) ?? "";
          deps.push({ groupId: modMatch[1], artifactId: modMatch[2], version: v });
        } else if (grpMatch && nameMatch) {
          const v = (refMatch ? versions.get(refMatch[1]) : litVerMatch?.[1]) ?? "";
          deps.push({ groupId: grpMatch[1], artifactId: nameMatch[1], version: v });
        }
      }
    }
    return { format: "version-catalog", deps };
  }
  if (/[+|\\-]-\s*[a-zA-Z0-9._-]+:[a-zA-Z0-9._-]+:/.test(raw)) {
    const treeRe = /([a-zA-Z0-9._-]+):([a-zA-Z0-9._-]+):(?:jar|war|pom):([a-zA-Z0-9._+-]+)/g;
    let tm;
    while ((tm = treeRe.exec(raw)) !== null) {
      deps.push({ groupId: tm[1], artifactId: tm[2], version: tm[3] });
    }
    return { format: "dependency-tree", deps };
  }
  return { format: "unknown", deps };
}
function analyzeDependencies(raw) {
  const trimmed = raw.trim();
  if (!trimmed) {
    return {
      format: "unknown",
      dependencyCount: 0,
      dependencies: [],
      findings: [],
      counts: { critical: 0, warn: 0, info: 0 },
      passedRuleCount: 0,
      totalRuleCount: DEPS_TOTAL_RULES,
      facts: null,
      notices: []
    };
  }
  if (trimmed.length > MAX_DEPS_BYTES) {
    return {
      format: "unknown",
      dependencyCount: 0,
      dependencies: [],
      findings: [],
      counts: { critical: 0, warn: 0, info: 0 },
      passedRuleCount: 0,
      totalRuleCount: DEPS_TOTAL_RULES,
      facts: null,
      notices: [{ level: "error", message: `\u4F9D\u8D56\u6E05\u5355\u8D85\u8FC7 ${Math.round(MAX_DEPS_BYTES / 1024)}KB \u4E0A\u9650\u3002` }]
    };
  }
  const { format: format2, deps } = detectFormatAndParse(trimmed);
  if (format2 === "unknown" || deps.length === 0) {
    return {
      format: format2,
      dependencyCount: 0,
      dependencies: [],
      findings: [],
      counts: { critical: 0, warn: 0, info: 0 },
      passedRuleCount: 0,
      totalRuleCount: DEPS_TOTAL_RULES,
      facts: null,
      notices: [{ level: "error", message: "\u672A\u8BC6\u522B\u5230 Maven pom.xml\u3001Gradle \u6216 mvn dependency:tree \u4F9D\u8D56\u5750\u6807\u3002" }]
    };
  }
  const findings = [];
  let springBootMajor = null;
  let criticalBaselineCount = 0;
  const findAll = (pred) => deps.filter(pred);
  const bootEntries = findAll(
    (d) => d.groupId === "org.springframework.boot" && (d.artifactId === "spring-boot-starter-parent" || d.artifactId === "spring-boot-dependencies" || d.artifactId === "spring-boot") && Boolean(d.version)
  );
  if (bootEntries.length > 0) {
    const nums = parseVersionNums(bootEntries[0].version);
    if (nums) springBootMajor = nums[0];
  }
  const badLog4j2 = findAll(
    (d) => d.groupId === "org.apache.logging.log4j" && d.artifactId === "log4j-core" && Boolean(d.version) && versionLessThan(d.version, [2, 17, 1]) && parseVersionNums(d.version)?.[0] === 2
  );
  const badLog4j1 = findAll(
    (d) => d.groupId === "log4j" && d.artifactId === "log4j" && d.version.startsWith("1.")
  );
  if (badLog4j2.length > 0 || badLog4j1.length > 0) {
    criticalBaselineCount++;
    findings.push({
      nodeId: "deps",
      ruleId: "deps-log4j-baseline",
      severity: "critical",
      group: "\u5DF2\u77E5\u9AD8\u5371\u57FA\u7EBF",
      location: "log4j",
      title: "\u547D\u4E2D Log4j \u5386\u53F2\u9AD8\u5371/EOL \u7248\u672C\u7EBF\uFF08\u9759\u6001\u57FA\u7EBF\u63D0\u793A\uFF09",
      evidence: [...badLog4j2, ...badLog4j1].map((d) => `${d.groupId}:${d.artifactId}:${d.version}`).join(", "),
      why: "Log4j 2.0\u20132.17.0 \u66FE\u66B4\u9732 JNDI/RCE/DoS \u6F0F\u6D1E\uFF08\u9759\u6001\u57FA\u7EBF\uFF09\uFF0CLog4j 1.x \u5DF2\u505C\u6B62\u5B89\u5168\u7EF4\u62A4\uFF1B\u5B8C\u6574 CVE \u5217\u8868\u4ECD\u9700 CI \u4FA7 Trivy/OWASP \u590D\u6838\u3002",
      remediation: "\u5347\u7EA7\u81F3 log4j-core 2.23+ \u6216\u7EDF\u4E00\u4F7F\u7528 Spring Boot \u7BA1\u7406\u7248\u672C\u7684 Logback\u3002",
      verifyCmd: "mvn dependency:tree -Dincludes=org.apache.logging.log4j,log4j",
      relatedTopicId: "security"
    });
  }
  const badFastjson = findAll(
    (d) => d.groupId === "com.alibaba" && d.artifactId === "fastjson" && Boolean(d.version) && versionLessThan(d.version, [1, 2, 83])
  );
  if (badFastjson.length > 0) {
    criticalBaselineCount++;
    findings.push({
      nodeId: "deps",
      ruleId: "deps-fastjson1-baseline",
      severity: "critical",
      group: "\u5DF2\u77E5\u9AD8\u5371\u57FA\u7EBF",
      location: "com.alibaba:fastjson",
      title: "\u547D\u4E2D Fastjson 1.x < 1.2.83 \u9AD8\u5371\u53CD\u5E8F\u5217\u5316\u57FA\u7EBF",
      evidence: badFastjson.map((d) => `${d.artifactId}:${d.version}`).join(", "),
      why: "Fastjson 1.x \u4F4E\u4E8E 1.2.83 \u5B58\u5728\u5DF2\u77E5 autoType \u7ED5\u8FC7\u98CE\u9669\uFF0C\u4E14 1.x \u5DF2\u4E0D\u518D\u6F14\u8FDB\u65B0\u7279\u6027\u3002",
      remediation: "\u77ED\u671F\u81F3\u5C11\u5347\u7EA7\u81F3 1.2.83 \u5E76\u5F00\u542F safeMode\uFF0C\u4E2D\u957F\u671F\u8FC1\u79FB\u81F3 Jackson \u6216 fastjson2 2.0.50+\u3002",
      verifyCmd: "mvn dependency:tree -Dincludes=com.alibaba:fastjson",
      relatedTopicId: "security"
    });
  }
  const badCommons = findAll(
    (d) => d.groupId === "org.apache.commons" && d.artifactId === "commons-text" && versionLessThan(d.version, [1, 10, 0]) || d.groupId === "commons-collections" && d.artifactId === "commons-collections" && d.version.startsWith("3.")
  );
  if (badCommons.length > 0) {
    criticalBaselineCount++;
    findings.push({
      nodeId: "deps",
      ruleId: "deps-commons-baseline",
      severity: "critical",
      group: "\u5DF2\u77E5\u9AD8\u5371\u57FA\u7EBF",
      location: "Apache Commons",
      title: "\u547D\u4E2D commons-text < 1.10.0 \u6216 commons-collections 3.x \u57FA\u7EBF",
      evidence: badCommons.map((d) => `${d.groupId}:${d.artifactId}:${d.version}`).join(", "),
      why: "commons-text 1.5\u20131.9 \u5B58\u5728\u63D2\u503C\u6267\u884C\u98CE\u9669\uFF08\u9759\u6001\u57FA\u7EBF\uFF09\uFF1Bcommons-collections 3.x \u957F\u671F\u4F5C\u4E3A\u53CD\u5E8F\u5217\u5316\u5229\u7528\u94FE\u7EC4\u4EF6\u3002",
      remediation: "\u5347\u7EA7\u81F3 commons-text 1.12+\uFF0C\u5E76\u8FC1\u79FB\u81F3 commons-collections4\u3002",
      verifyCmd: "mvn dependency:tree -Dincludes=org.apache.commons:commons-text,commons-collections",
      relatedTopicId: "security"
    });
  }
  const oldSpring = findAll(
    (d) => d.groupId === "org.springframework" && (d.artifactId === "spring-beans" || d.artifactId === "spring-core" || d.artifactId === "spring-web") && Boolean(d.version) && versionLessThan(d.version, [5, 3, 18]) && parseVersionNums(d.version)?.[0] === 5
  );
  if (oldSpring.length > 0 || springBootMajor !== null && springBootMajor <= 2) {
    findings.push({
      nodeId: "deps",
      ruleId: "deps-spring-eol",
      severity: oldSpring.length > 0 ? "critical" : "warn",
      group: "\u751F\u547D\u5468\u671F\u4E0E\u517C\u5BB9",
      location: "Spring \u751F\u6001",
      title: oldSpring.length > 0 ? "Spring Framework 5.x < 5.3.18\uFF08\u547D\u4E2D\u5DF2\u77E5\u7ED1\u5B9A\u6F0F\u6D1E\u57FA\u7EBF\uFF09" : `Spring Boot ${bootEntries[0]?.version}\uFF082.x \u5F00\u6E90\u7EF4\u62A4\u671F\u5DF2\u7ED3\u675F\uFF09`,
      evidence: oldSpring.length > 0 ? oldSpring.map((d) => `${d.artifactId}:${d.version}`).join(", ") : `spring-boot=${bootEntries[0]?.version}`,
      why: "\u8001\u65E7 Spring 2.x/5.x \u4E0D\u518D\u83B7\u5F97\u514D\u8D39\u793E\u533A\u5B89\u5168\u4FEE\u590D\uFF0C\u540E\u7EED\u5347\u7EA7 JDK 17/21 \u4E0E\u865A\u62DF\u7EBF\u7A0B\u4E5F\u9700\u57FA\u4E8E Spring Boot 3.x\u3002",
      remediation: "\u89C4\u5212\u5347\u8FC1\u81F3 Spring Boot 3.3+\uFF08JDK 17/21 \u57FA\u7EBF\uFF09\uFF1B\u65E0\u6CD5\u7ACB\u5373\u5927\u5347\u7EA7\u65F6\u81F3\u5C11\u4FEE\u8865\u81F3 5.3.39+\u3002",
      verifyCmd: "mvn versions:display-parent-updates",
      relatedTopicId: "spring"
    });
  }
  const loggingBindingIds = /* @__PURE__ */ new Set();
  for (const d of deps) {
    if (d.artifactId === "logback-classic") loggingBindingIds.add("logback-classic");
    if (d.artifactId === "log4j-slf4j-impl" || d.artifactId === "log4j-slf4j2-impl") loggingBindingIds.add(d.artifactId);
    if (d.artifactId === "slf4j-log4j12" || d.artifactId === "slf4j-reload4j") loggingBindingIds.add(d.artifactId);
    if (d.artifactId === "slf4j-simple") loggingBindingIds.add("slf4j-simple");
  }
  const loggingBindings = Array.from(loggingBindingIds);
  if (loggingBindings.length > 1) {
    findings.push({
      nodeId: "deps",
      ruleId: "deps-slf4j-multi-binding",
      severity: "warn",
      group: "\u4F9D\u8D56\u51B2\u7A81",
      location: "SLF4J \u7ED1\u5B9A",
      title: `\u68C0\u6D4B\u5230\u591A\u4E2A SLF4J \u65E5\u5FD7\u5B9E\u73B0\u7ED1\u5B9A\uFF08${loggingBindings.length} \u4E2A\uFF09`,
      evidence: loggingBindings.join(" + "),
      why: "\u591A\u4E2A\u7ED1\u5B9A\u5171\u5B58\u4F1A\u89E6\u53D1 Class path contains multiple SLF4J bindings\uFF0C\u5B9E\u9645\u751F\u6548\u7684\u65E5\u5FD7\u6846\u67B6\u53D6\u51B3\u4E8E JAR \u52A0\u8F7D\u987A\u5E8F\uFF0C\u5BFC\u81F4\u8131\u654F\u89C4\u5219\u6216\u91C7\u96C6\u8DEF\u5F84\u5931\u6548\u3002",
      remediation: "\u4EC5\u4FDD\u7559\u4E00\u4E2A\u65E5\u5FD7\u5B9E\u73B0\uFF08Spring Boot \u9ED8\u8BA4 logback-classic\uFF09\uFF0C\u7528 <exclusions> \u5254\u9664\u591A\u4F59\u7ED1\u5B9A\u3002",
      verifyCmd: "mvn dependency:tree -Dincludes=ch.qos.logback,org.slf4j,org.apache.logging.log4j",
      relatedTopicId: "springpitfalls"
    });
  }
  const javaxDeps = findAll(
    (d) => ["javax.servlet", "javax.validation", "javax.persistence", "javax.annotation"].includes(d.groupId)
  );
  const hasJavaxJakartaMix = springBootMajor !== null && springBootMajor >= 3 && javaxDeps.length > 0;
  if (hasJavaxJakartaMix) {
    findings.push({
      nodeId: "deps",
      ruleId: "deps-javax-jakarta-mix",
      severity: "critical",
      group: "\u547D\u540D\u7A7A\u95F4\u51B2\u7A81",
      location: "Spring Boot 3.x",
      title: "Spring Boot 3.x \u9879\u76EE\u4ECD\u76F4\u63A5\u5F15\u5165\u4E86 javax.* \u5750\u6807",
      evidence: javaxDeps.map((d) => `${d.groupId}:${d.artifactId}`).join(", "),
      why: "Spring Boot 3 / Tomcat 10 \u5DF2\u5168\u9762\u5207\u6362\u81F3 jakarta.*\uFF0C\u6DF7\u5165\u65E7 javax.* API \u4F1A\u5F15\u53D1 NoClassDefFoundError \u6216\u8FC7\u6EE4\u5668/\u6821\u9A8C\u6CE8\u89E3\u9759\u9ED8\u5931\u6548\u3002",
      remediation: "\u5C06\u5BF9\u5E94\u4F9D\u8D56\u4E0E\u6E90\u7801\u5BFC\u5165\u8FC1\u79FB\u81F3 jakarta.servlet / jakarta.validation / jakarta.persistence\u3002",
      verifyCmd: "mvn dependency:tree -Dincludes=javax.servlet,javax.validation,javax.persistence",
      relatedTopicId: "javamodern"
    });
  }
  const jacksonVers = /* @__PURE__ */ new Map();
  for (const d of deps) {
    if (d.groupId === "com.fasterxml.jackson.core" && d.version && !d.version.startsWith("$")) {
      const list = jacksonVers.get(d.version) ?? [];
      list.push(d.artifactId);
      jacksonVers.set(d.version, list);
    }
  }
  if (jacksonVers.size > 1) {
    findings.push({
      nodeId: "deps",
      ruleId: "deps-jackson-skew",
      severity: "warn",
      group: "\u7248\u672C\u6F02\u79FB",
      location: "com.fasterxml.jackson.core",
      title: `Jackson \u540C\u7EC4\u7EC4\u4EF6\u5B58\u5728\u591A\u4E2A\u4E0D\u540C\u7248\u672C\uFF08${jacksonVers.size} \u4E2A\uFF09`,
      evidence: Array.from(jacksonVers.entries()).map(([v, arts]) => `${v}(${arts.join("/")})`).join(" vs "),
      why: "jackson-core\u3001jackson-databind \u4E0E jackson-annotations \u8DE8\u5C0F\u7248\u672C\u6DF7\u7528\u6781\u6613\u5728\u8FD0\u884C\u65F6\u629B\u51FA NoSuchMethodError\u3002",
      remediation: "\u901A\u8FC7 jackson-bom \u6216 Spring Boot BOM \u7EDF\u4E00\u7BA1\u7406\u7248\u672C\uFF0C\u5220\u9664\u96F6\u6563\u5199\u6B7B\u7684\u7248\u672C\u53F7\u3002",
      verifyCmd: "mvn dependency:tree -Dincludes=com.fasterxml.jackson.core",
      relatedTopicId: "springpitfalls"
    });
  }
  const oldMysql = findAll((d) => d.groupId === "mysql" && d.artifactId === "mysql-connector-java");
  if (oldMysql.length > 0) {
    findings.push({
      nodeId: "deps",
      ruleId: "deps-legacy-mysql-coord",
      severity: "info",
      group: "\u4F9D\u8D56\u5750\u6807\u89C4\u8303",
      location: "mysql:mysql-connector-java",
      title: "\u4F7F\u7528\u4E86\u5DF2\u8FC1\u79FB\u7684\u65E7 MySQL \u9A71\u52A8\u5750\u6807",
      evidence: oldMysql.map((d) => `${d.groupId}:${d.artifactId}:${d.version || "managed"}`).join(", "),
      why: "8.0.31 \u8D77\u5B98\u65B9\u5DF2\u5C06 Maven \u5750\u6807\u8FC1\u81F3 com.mysql:mysql-connector-j\uFF0C\u7EE7\u7EED\u5F15\u7528\u65E7\u5750\u6807\u53EF\u80FD\u540C\u65F6\u62C9\u5165\u4E24\u4EFD\u9A71\u52A8\u6216\u9519\u8FC7\u8865\u4E01\u66F4\u65B0\u3002",
      remediation: "\u5207\u6362\u4E3A com.mysql:mysql-connector-j \u5E76\u4E0E\u6570\u636E\u5E93\u4E3B\u7248\u672C\u6838\u5BF9\u517C\u5BB9\u77E9\u9635\u3002",
      verifyCmd: "mvn dependency:tree -Dincludes=mysql,com.mysql",
      relatedTopicId: "mysql"
    });
  }
  const dynamicDeps = findAll(
    (d) => Boolean(d.version) && (/SNAPSHOT|LATEST|RELEASE/i.test(d.version) || /\.\+$/.test(d.version) || /[[\]()]/.test(d.version))
  );
  const hasDynamicVersion = dynamicDeps.length > 0;
  if (hasDynamicVersion) {
    findings.push({
      nodeId: "deps",
      ruleId: "deps-dynamic-snapshot",
      severity: "warn",
      group: "\u53EF\u590D\u73B0\u6784\u5EFA",
      location: "\u7248\u672C\u8303\u56F4/SNAPSHOT",
      title: `\u5B58\u5728 SNAPSHOT \u6216\u52A8\u6001\u8303\u56F4\u4F9D\u8D56\uFF08${dynamicDeps.length} \u9879\uFF09`,
      evidence: dynamicDeps.slice(0, 5).map((d) => `${d.artifactId}:${d.version}`).join(", "),
      why: "\u53D1\u5E03\u6784\u5EFA\u5305\u542B SNAPSHOT / LATEST / \u52A8\u6001\u533A\u95F4\u4F1A\u5BFC\u81F4\u6BCF\u6B21\u6784\u5EFA\u4EA7\u7269\u4E0D\u53EF\u590D\u73B0\uFF0C\u56DE\u6EDA\u65F6\u4E5F\u53EF\u80FD\u62C9\u53D6\u5230\u4E0D\u540C\u5B57\u8282\u7801\u3002",
      remediation: "\u5728\u53D1\u7248\u95E8\u7981\u4E2D\u7981\u6B62 SNAPSHOT \u4E0E\u52A8\u6001\u7248\u672C\uFF0C\u9501\u5B9A\u786E\u5207 release \u7248\u672C\u3002",
      verifyCmd: "mvn enforcer:enforce -Drules=requireReleaseDeps",
      relatedTopicId: "cicd"
    });
  }
  const order = { critical: 0, warn: 1, info: 2 };
  findings.sort((a, b) => order[a.severity] - order[b.severity]);
  const counts = {
    critical: findings.filter((f) => f.severity === "critical").length,
    warn: findings.filter((f) => f.severity === "warn").length,
    info: findings.filter((f) => f.severity === "info").length
  };
  const triggered = new Set(findings.map((f) => f.ruleId)).size;
  return {
    format: format2,
    dependencyCount: deps.length,
    dependencies: deps,
    findings,
    counts,
    passedRuleCount: Math.max(0, DEPS_TOTAL_RULES - triggered),
    totalRuleCount: DEPS_TOTAL_RULES,
    facts: {
      springBootMajor,
      dependencyCount: deps.length,
      criticalBaselineCount,
      loggingBindings,
      hasJavaxJakartaMix,
      hasDynamicVersion
    },
    notices: []
  };
}
function buildDepsNodeSummary(result) {
  const hasError = result.notices.some((n) => n.level === "error");
  if (result.dependencyCount === 0 && !hasError) {
    return {
      nodeId: "deps",
      status: "idle",
      counts: { critical: 0, warn: 0, info: 0 },
      passedRuleCount: 0,
      totalRuleCount: DEPS_TOTAL_RULES,
      headline: "\u5F85\u8F7D\u5165 pom.xml / build.gradle",
      findings: [],
      hasError: false
    };
  }
  if (hasError) {
    return {
      nodeId: "deps",
      status: "error",
      counts: result.counts,
      passedRuleCount: 0,
      totalRuleCount: DEPS_TOTAL_RULES,
      headline: result.notices[0]?.message ?? "\u4F9D\u8D56\u6E05\u5355\u89E3\u6790\u5931\u8D25",
      findings: [],
      hasError: true
    };
  }
  const boot = result.facts?.springBootMajor ? `Boot ${result.facts.springBootMajor}.x` : "Boot \u672A\u8BC6\u522B";
  return {
    nodeId: "deps",
    status: result.counts.critical > 0 || result.counts.warn > 0 ? "risk" : "pass",
    counts: result.counts,
    passedRuleCount: result.passedRuleCount,
    totalRuleCount: result.totalRuleCount,
    headline: `${result.dependencyCount} \u4F9D\u8D56 \xB7 ${boot} \xB7 \u65E5\u5FD7\u7ED1\u5B9A ${result.facts?.loggingBindings.length ?? 0}`,
    findings: result.findings.map((f) => ({
      ruleId: f.ruleId,
      severity: f.severity,
      group: f.group,
      location: f.location,
      title: f.title
    })),
    hasError: false
  };
}
function buildDepsMarkdownReport(result) {
  const lines = [
    "# Dancing Java \xB7 \u4F9D\u8D56\u5B89\u5168\u4E0E\u5347\u7EA7\u9759\u6001\u57FA\u7EBF\u62A5\u544A",
    "",
    `> \u8BF4\u660E\uFF1A\u672C\u5DE5\u5177\u5728\u6D4F\u89C8\u5668\u672C\u5730\u505A\u9759\u6001\u89C4\u5219\u7B5B\u67E5\uFF0C\u4E0D\u66FF\u4EE3 CI \u4E2D\u7684 Trivy / OWASP Dependency-Check \u5168\u91CF CVE \u5E93\u626B\u63CF\u3002`,
    "",
    `- \u683C\u5F0F\uFF1A${result.format} \xB7 \u4F9D\u8D56\u6761\u76EE\uFF1A${result.dependencyCount} \xB7 \u98CE\u9669\u5408\u8BA1\uFF1A\u4E25\u91CD ${result.counts.critical} \xB7 \u9AD8\u5371 ${result.counts.warn} \xB7 \u5EFA\u8BAE ${result.counts.info}`,
    ""
  ];
  if (result.findings.length === 0) {
    lines.push("> \u672A\u547D\u4E2D\u9759\u6001\u57FA\u7EBF\u98CE\u9669\u3002");
  } else {
    for (const f of result.findings) {
      const sev = f.severity === "critical" ? "\u4E25\u91CD" : f.severity === "warn" ? "\u9AD8\u5371" : "\u5EFA\u8BAE";
      lines.push(`## [${sev}] ${f.title}`, `- \u89C4\u5219\uFF1A\`${f.ruleId}\` \xB7 \u8BC1\u636E\uFF1A\`${f.evidence}\``, `- \u5EFA\u8BAE\uFF1A${f.remediation}`, "");
    }
  }
  return lines.join("\n");
}

// src/lib/dockerAnalyzer.ts
var MAX_DOCKER_BYTES = 128 * 1024;
var DOCKER_TOTAL_RULES = 8;
var SECRET_ENV_KEY_RE = /^(?:.*_)?(?:PASSWORD|PASSWD|SECRET|API_KEY|ACCESS_KEY|SECRET_KEY|TOKEN|PRIVATE_KEY|JDBC_PASSWORD)$/i;
function parseJdkMajorFromImage(image) {
  const m = image.match(/(?:temurin|openjdk|corretto|zulu|liberica|semeru|java)[^:]*:(\d{1,2})\b/i) ?? image.match(/[:/-](\d{1,2})(?:\.\d+)?-(?:jdk|jre)/i) ?? image.match(/(?:jdk|jre)-?(\d{1,2})\b/i);
  if (!m) return null;
  const n = Number(m[1]);
  return n >= 7 && n <= 25 ? n : null;
}
function classifyBaseImage(image) {
  const lower = image.toLowerCase();
  if (lower.includes("distroless")) return "distroless";
  if (lower.includes("alpine") || lower.includes("musl")) return "alpine";
  if (lower.includes("jdk") || lower.includes("maven") || lower.includes("gradle")) return "jdk";
  if (lower.includes("jre") || lower.includes("slim") || lower.includes("jammy") || lower.includes("noble")) return "jre-slim";
  return "unknown";
}
function joinContinuedLines(raw) {
  const lines = raw.split(/\r?\n/);
  const result = [];
  let buf = "";
  let start = 1;
  for (let i = 0; i < lines.length; i++) {
    const trimmed = lines[i].trim();
    if (!buf && (!trimmed || trimmed.startsWith("#"))) continue;
    if (!buf) start = i + 1;
    if (trimmed.endsWith("\\")) {
      buf += trimmed.slice(0, -1) + " ";
    } else {
      buf += trimmed;
      result.push({ text: buf.trim(), startLine: start });
      buf = "";
    }
  }
  if (buf.trim()) result.push({ text: buf.trim(), startLine: start });
  return result;
}
function analyzeDockerfile(raw) {
  const trimmed = raw.trim();
  if (!trimmed) {
    return {
      lineCount: 0,
      stageCount: 0,
      baseImages: [],
      findings: [],
      counts: { critical: 0, warn: 0, info: 0 },
      passedRuleCount: 0,
      totalRuleCount: DOCKER_TOTAL_RULES,
      facts: null,
      notices: []
    };
  }
  if (trimmed.length > MAX_DOCKER_BYTES) {
    return {
      lineCount: trimmed.split(/\r?\n/).length,
      stageCount: 0,
      baseImages: [],
      findings: [],
      counts: { critical: 0, warn: 0, info: 0 },
      passedRuleCount: 0,
      totalRuleCount: DOCKER_TOTAL_RULES,
      facts: null,
      notices: [
        {
          level: "error",
          message: `Dockerfile \u5185\u5BB9\u8D85\u8FC7 ${Math.round(MAX_DOCKER_BYTES / 1024)}KB \u5B89\u5168\u4E0A\u9650\uFF0C\u8BF7\u7CBE\u7B80\u540E\u91CD\u8BD5\u3002`
        }
      ]
    };
  }
  const instructions = joinContinuedLines(trimmed);
  const fromEntries = instructions.filter((i) => /^FROM\s+/i.test(i.text));
  if (fromEntries.length === 0) {
    return {
      lineCount: trimmed.split(/\r?\n/).length,
      stageCount: 0,
      baseImages: [],
      findings: [],
      counts: { critical: 0, warn: 0, info: 0 },
      passedRuleCount: 0,
      totalRuleCount: DOCKER_TOTAL_RULES,
      facts: null,
      notices: [{ level: "error", message: "\u672A\u8BC6\u522B\u5230 FROM \u6307\u4EE4\uFF0C\u8BF7\u7C98\u8D34\u6709\u6548\u7684 Dockerfile \u5185\u5BB9\u3002" }]
    };
  }
  const findings = [];
  const baseImages = fromEntries.map((f) => f.text.replace(/^FROM\s+(?:--platform=\S+\s+)?/i, "").split(/\s+/)[0]);
  const finalFrom = fromEntries[fromEntries.length - 1];
  const finalImage = baseImages[baseImages.length - 1];
  const finalStageStart = finalFrom.startLine;
  const finalStageInsts = instructions.filter((i) => i.startLine >= finalStageStart);
  const hasMultiStage = fromEntries.length >= 2;
  const finalBaseKind = classifyBaseImage(finalImage);
  const jdkMajorHint = parseJdkMajorFromImage(finalImage);
  const entrypointInsts = finalStageInsts.filter((i) => /^(?:ENTRYPOINT|CMD)\s+/i.test(i.text));
  const lastEntrypoint = [...entrypointInsts].reverse().find((i) => /^ENTRYPOINT\s+/i.test(i.text)) ?? entrypointInsts[entrypointInsts.length - 1];
  let isShellEntrypoint = false;
  if (lastEntrypoint) {
    const rest = lastEntrypoint.text.replace(/^(?:ENTRYPOINT|CMD)\s+/i, "").trim();
    isShellEntrypoint = !rest.startsWith("[");
    if (isShellEntrypoint) {
      findings.push({
        nodeId: "docker",
        ruleId: "docker-shell-entrypoint",
        severity: "critical",
        group: "\u505C\u673A\u4FE1\u53F7",
        location: `\u7B2C ${lastEntrypoint.startLine} \u884C`,
        title: "ENTRYPOINT/CMD \u4F7F\u7528 shell \u5F62\u5F0F\uFF0CJVM \u65E0\u6CD5\u76F4\u63A5\u6536\u5230 SIGTERM",
        evidence: rest.slice(0, 80),
        why: "Docker \u4F1A\u7528 /bin/sh -c \u5305\u88C5 shell \u5F62\u5F0F\u547D\u4EE4\uFF0CPID 1 \u53D8\u6210 shell \u800C\u975E java\uFF1BK8s \u4E0B\u53D1 SIGTERM \u65F6 shell \u4E0D\u4F1A\u8F6C\u53D1\u7ED9 JVM\uFF0C\u5BFC\u81F4\u4F18\u96C5\u505C\u673A\u5F7B\u5E95\u5931\u6548\u5E76\u6700\u7EC8\u89E6\u53D1 SIGKILL\u3002",
        remediation: '\u6539\u4E3A JSON exec \u6570\u7EC4\u5F62\u5F0F\uFF1AENTRYPOINT ["java", "-jar", "/app/app.jar"]\uFF0C\u6216\u663E\u5F0F\u4F7F\u7528 exec java\u3002',
        verifyCmd: 'docker inspect --format "{{json .Config.Entrypoint}}" <image>',
        relatedTopicId: "docker"
      });
    }
  }
  const userInsts = finalStageInsts.filter((i) => /^USER\s+/i.test(i.text));
  const lastUser = userInsts[userInsts.length - 1];
  const lastUserVal = lastUser?.text.replace(/^USER\s+/i, "").trim().split(":")[0].toLowerCase() ?? "";
  const isRootUser = !lastUser || lastUserVal === "root" || lastUserVal === "0" ? finalBaseKind !== "distroless" : false;
  if (isRootUser) {
    findings.push({
      nodeId: "docker",
      ruleId: "docker-root-user",
      severity: "warn",
      group: "\u6700\u5C0F\u6743\u9650",
      location: lastUser ? `\u7B2C ${lastUser.startLine} \u884C` : `\u6700\u7EC8\u9636\u6BB5\uFF08\u7B2C ${finalStageStart} \u884C\u8D77\uFF09`,
      title: "\u6700\u7EC8\u8FD0\u884C\u955C\u50CF\u672A\u5207\u6362\u5230\u975E root \u7528\u6237",
      evidence: lastUser ? `USER ${lastUserVal}` : "\u672A\u58F0\u660E USER \u6307\u4EE4",
      why: "\u5BB9\u5668\u82E5\u4EE5 root \u8EAB\u4EFD\u8FD0\u884C\u4E14\u5B58\u5728 RCE \u6F0F\u6D1E\uFF0C\u653B\u51FB\u8005\u5C06\u62E5\u6709\u66F4\u5927\u9003\u9038\u4E0E\u6587\u4EF6\u7CFB\u7EDF\u7834\u574F\u9762\uFF1B\u591A\u6570\u4F01\u4E1A K8s \u7B56\u7565\u4E5F\u5F3A\u5236\u7981\u6B62 root \u5BB9\u5668\u3002",
      remediation: "\u5728\u6700\u7EC8\u9636\u6BB5\u521B\u5EFA\u4F4E\u6743\u9650\u7528\u6237\uFF08\u5982 useradd --system app\uFF09\u5E76\u58F0\u660E USER app\u3002",
      verifyCmd: "docker run --rm --entrypoint id <image>",
      relatedTopicId: "docker"
    });
  }
  const hasLatestTag = baseImages.some((img) => {
    if (img.includes("@sha256:")) return false;
    const tagPart = img.split("/").pop() ?? img;
    return !tagPart.includes(":") || tagPart.endsWith(":latest");
  });
  if (hasLatestTag) {
    findings.push({
      nodeId: "docker",
      ruleId: "docker-floating-latest",
      severity: "warn",
      group: "\u53EF\u590D\u73B0\u6784\u5EFA",
      location: `\u7B2C ${finalFrom.startLine} \u884C`,
      title: "\u57FA\u7840\u955C\u50CF\u4F7F\u7528 :latest \u6216\u672A\u56FA\u5B9A\u7248\u672C\u6807\u7B7E",
      evidence: baseImages.join(", "),
      why: "\u6D6E\u52A8\u6807\u7B7E\u4F1A\u5728\u4E0D\u540C\u6784\u5EFA\u65F6\u95F4\u62C9\u53D6\u5230\u4E0D\u540C JDK \u5C0F\u7248\u672C\u751A\u81F3\u5927\u7248\u672C\uFF0C\u9020\u6210\u6D4B\u8BD5\u4E0E\u751F\u4EA7\u955C\u50CF\u4E0D\u4E00\u81F4\u4EE5\u53CA\u96BE\u4EE5\u56DE\u6EDA\u3002",
      remediation: "\u56FA\u5B9A\u5230\u660E\u786E\u7684 JDK \u5C0F\u7248\u672C\u6807\u7B7E\uFF08\u5982 eclipse-temurin:21-jre-jammy\uFF09\uFF0C\u9AD8\u5408\u89C4\u573A\u666F\u5EFA\u8BAE\u8FFD\u52A0 @sha256 \u6458\u8981\u3002",
      verifyCmd: 'docker image inspect --format "{{index .RepoDigests 0}}" <image>',
      relatedTopicId: "docker"
    });
  }
  const compilesInFinal = finalStageInsts.some(
    (i) => /^RUN\s+.*(?:\bmvn\b|\bmvnw\b|\bgradle\b|\bgradlew\b|\bjavac\b)/i.test(i.text)
  );
  if (!hasMultiStage && (finalBaseKind === "jdk" || compilesInFinal)) {
    findings.push({
      nodeId: "docker",
      ruleId: "docker-single-stage-jdk",
      severity: "warn",
      group: "\u955C\u50CF\u7626\u8EAB\u4E0E\u653B\u51FB\u9762",
      location: `\u7B2C ${finalFrom.startLine} \u884C`,
      title: "\u672A\u91C7\u7528\u591A\u9636\u6BB5\u6784\u5EFA\uFF0C\u751F\u4EA7\u955C\u50CF\u643A\u5E26\u4E86 JDK/\u6784\u5EFA\u5DE5\u5177",
      evidence: `FROM ${finalImage}${compilesInFinal ? "\uFF08\u4E14\u5728\u6700\u7EC8\u9636\u6BB5\u6267\u884C\u7F16\u8BD1\uFF09" : ""}`,
      why: "\u643A\u5E26\u6E90\u7801\u3001Maven \u7F13\u5B58\u4E0E\u7F16\u8BD1\u5668\u4F1A\u8BA9\u955C\u50CF\u4F53\u79EF\u589E\u5927\u6570\u500D\uFF0C\u62C9\u53D6\u53D8\u6162\u4E14\u6269\u5927\u6F0F\u6D1E\u626B\u63CF\u9762\u3002",
      remediation: "\u62C6\u5206\u4E3A build \u9636\u6BB5\uFF08JDK/Maven\uFF09\u4E0E runtime \u9636\u6BB5\uFF08jre-jammy / jre-alpine / distroless\uFF09\uFF0C\u4EC5 COPY \u6784\u5EFA\u4EA7\u7269 JAR\u3002",
      verifyCmd: "docker images <image> && docker history <image>",
      relatedTopicId: "docker"
    });
  }
  const secretKeys = [];
  let secretLine = 0;
  for (const inst of instructions) {
    const m = inst.text.match(/^(?:ENV|ARG)\s+([A-Za-z_][A-Za-z0-9_]*)\s*[= ]\s*(.+)$/i);
    if (!m) continue;
    const key = m[1];
    const val = m[2].trim().replace(/^["']|["']$/g, "");
    if (SECRET_ENV_KEY_RE.test(key) && val && !val.startsWith("$") && val !== '""') {
      secretKeys.push(key);
      if (!secretLine) secretLine = inst.startLine;
    }
  }
  if (secretKeys.length > 0) {
    findings.push({
      nodeId: "docker",
      ruleId: "docker-hardcoded-secret-env",
      severity: "critical",
      group: "\u5B89\u5168\u4E0E\u51ED\u636E",
      location: `\u7B2C ${secretLine} \u884C`,
      title: `ENV/ARG \u7591\u4F3C\u786C\u7F16\u7801\u654F\u611F\u51ED\u636E\uFF08\u5171 ${secretKeys.length} \u9879\uFF09`,
      evidence: `\u547D\u4E2D\u952E\u540D\uFF1A${Array.from(new Set(secretKeys)).join(", ")}\uFF08\u503C\u5DF2\u8131\u654F\uFF0C\u4E0D\u56DE\u663E\uFF09`,
      why: "Dockerfile \u6784\u5EFA\u5C42\u4E2D\u7684 ENV/ARG \u4F1A\u6C38\u4E45\u5199\u5165\u955C\u50CF\u5143\u6570\u636E\uFF0C\u4EFB\u4F55\u62E5\u6709 pull \u6743\u9650\u7684\u6210\u5458\u90FD\u53EF\u901A\u8FC7 docker inspect \u8BFB\u53D6\u660E\u6587\u3002",
      remediation: "\u79FB\u9664\u955C\u50CF\u5185\u786C\u7F16\u7801\u51ED\u636E\uFF0C\u6539\u5728\u8FD0\u884C\u65F6\u901A\u8FC7 K8s Secret / Vault / \u4E91\u5382\u5546\u5BC6\u94A5\u7BA1\u7406\u670D\u52A1\u6CE8\u5165\u3002",
      verifyCmd: 'docker history --no-trunc <image> | grep -iE "password|secret|token"',
      relatedTopicId: "security"
    });
  }
  if (finalBaseKind === "alpine") {
    findings.push({
      nodeId: "docker",
      ruleId: "docker-alpine-musl",
      severity: "info",
      group: "\u8FD0\u884C\u65F6\u517C\u5BB9",
      location: `\u7B2C ${finalFrom.startLine} \u884C`,
      title: "\u8FD0\u884C\u955C\u50CF\u57FA\u4E8E Alpine (musl libc)\uFF0C\u6CE8\u610F\u539F\u751F\u5E93\u4E0E DNS \u5DEE\u5F02",
      evidence: finalImage,
      why: "Netty epoll\u3001RocksDB\u3001Snappy\u3001Pyroscope\u3001glibc \u7F16\u8BD1\u7684 JNI \u52A8\u6001\u5E93\u5728 musl \u4E0A\u53EF\u80FD\u7F3A\u5931\u6216\u89E6\u53D1 SIGSEGV\uFF0C\u4E14 DNS \u641C\u7D22\u57DF\u89E3\u6790\u884C\u4E3A\u4E0E glibc \u4E0D\u540C\u3002",
      remediation: "\u82E5\u4F9D\u8D56\u539F\u751F\u5E93\u6216\u8FFD\u6C42\u6700\u7A33 glibc \u884C\u4E3A\uFF0C\u4F18\u5148\u9009\u62E9 eclipse-temurin:21-jre-jammy \u6216 Debian slim \u955C\u50CF\u3002",
      verifyCmd: "docker run --rm --entrypoint ldd <image> /opt/java/openjdk/bin/java",
      relatedTopicId: "docker"
    });
  }
  const aptNoCleanup = finalStageInsts.find(
    (i) => /^RUN\s+.*apt-get\s+install/i.test(i.text) && !/rm\s+-rf\s+\/var\/lib\/apt\/lists/i.test(i.text)
  );
  const maintainer = instructions.find((i) => /^MAINTAINER\s+/i.test(i.text));
  if (aptNoCleanup || maintainer) {
    findings.push({
      nodeId: "docker",
      ruleId: "docker-layer-hygiene",
      severity: "info",
      group: "\u955C\u50CF\u6784\u5EFA\u536B\u751F",
      location: `\u7B2C ${(aptNoCleanup ?? maintainer).startLine} \u884C`,
      title: aptNoCleanup ? "apt-get install \u672A\u5728\u540C\u4E00 RUN \u5C42\u6E05\u7406\u7D22\u5F15\u7F13\u5B58" : "\u4F7F\u7528\u4E86\u5DF2\u5E9F\u5F03\u7684 MAINTAINER \u6307\u4EE4",
      evidence: aptNoCleanup ? "\u7F3A\u5C11 --no-install-recommends \u6216 rm -rf /var/lib/apt/lists/*" : "MAINTAINER \u5DF2\u88AB LABEL org.opencontainers.image.authors \u53D6\u4EE3",
      why: "\u672A\u6E05\u7406\u7684\u5305\u7F13\u5B58\u4F1A\u56FA\u5316\u5728\u955C\u50CF\u5C42\u4E2D\u589E\u52A0\u4F53\u79EF\uFF1B\u4F7F\u7528\u5F03\u7528\u6307\u4EE4\u4F1A\u5728 BuildKit \u5BA1\u67E5\u4E2D\u6301\u7EED\u544A\u8B66\u3002",
      remediation: "\u5728\u540C\u4E00 RUN \u5C42\u6267\u884C apt-get install -y --no-install-recommends ... && rm -rf /var/lib/apt/lists/*\uFF0C\u5E76\u5C06 MAINTAINER \u66FF\u6362\u4E3A LABEL\u3002",
      verifyCmd: "docker buildx build --check .",
      relatedTopicId: "docker"
    });
  }
  const hasHealthcheck = finalStageInsts.some((i) => /^HEALTHCHECK\s+/i.test(i.text));
  if (!hasHealthcheck) {
    findings.push({
      nodeId: "docker",
      ruleId: "docker-missing-healthcheck",
      severity: "info",
      group: "\u53EF\u89C2\u6D4B\u4E0E\u63A2\u6D3B",
      location: `\u6700\u7EC8\u9636\u6BB5\uFF08\u7B2C ${finalStageStart} \u884C\u8D77\uFF09`,
      title: "\u672A\u58F0\u660E HEALTHCHECK \u6307\u4EE4\uFF08\u975E K8s \u90E8\u7F72\u65F6\u7F3A\u5C11\u5BB9\u5668\u63A2\u6D3B\uFF09",
      evidence: "\u672A\u68C0\u6D4B\u5230 HEALTHCHECK",
      why: "\u867D\u7136 K8s \u4F7F\u7528\u81EA\u8EAB\u7684 readiness/livenessProbe \u8986\u76D6 HEALTHCHECK\uFF0C\u4F46\u5728 Docker Compose \u6216\u672C\u5730\u8054\u8C03\u573A\u666F\u4E0B\u7F3A\u5C11\u5065\u5EB7\u68C0\u67E5\u96BE\u4EE5\u5224\u65AD Spring \u662F\u5426\u542F\u52A8\u5B8C\u6210\u3002",
      remediation: "\u6309\u9700\u8865\u5145 HEALTHCHECK \u6307\u5411 /actuator/health/readiness\uFF08distroless \u53EF\u6539\u7528\u8F7B\u91CF\u63A2\u9488\u6216\u4F9D\u8D56 K8s \u63A2\u9488\uFF09\u3002",
      verifyCmd: 'docker inspect --format "{{json .Config.Healthcheck}}" <image>',
      relatedTopicId: "docker"
    });
  }
  const order = { critical: 0, warn: 1, info: 2 };
  findings.sort((a, b) => order[a.severity] - order[b.severity]);
  const counts = {
    critical: findings.filter((f) => f.severity === "critical").length,
    warn: findings.filter((f) => f.severity === "warn").length,
    info: findings.filter((f) => f.severity === "info").length
  };
  const triggeredRules = new Set(findings.map((f) => f.ruleId)).size;
  return {
    lineCount: trimmed.split(/\r?\n/).length,
    stageCount: fromEntries.length,
    baseImages,
    findings,
    counts,
    passedRuleCount: Math.max(0, DOCKER_TOTAL_RULES - triggeredRules),
    totalRuleCount: DOCKER_TOTAL_RULES,
    facts: {
      baseImageKind: finalBaseKind,
      jdkMajorHint,
      isRootUser,
      isShellEntrypoint,
      hasMultiStage,
      hasLatestTag,
      hasHealthcheck
    },
    notices: []
  };
}
function buildDockerNodeSummary(result) {
  const hasError = result.notices.some((n) => n.level === "error");
  if (result.stageCount === 0 && !hasError) {
    return {
      nodeId: "docker",
      status: "idle",
      counts: { critical: 0, warn: 0, info: 0 },
      passedRuleCount: 0,
      totalRuleCount: DOCKER_TOTAL_RULES,
      headline: "\u5F85\u8F7D\u5165 Dockerfile",
      findings: [],
      hasError: false
    };
  }
  if (hasError) {
    return {
      nodeId: "docker",
      status: "error",
      counts: result.counts,
      passedRuleCount: 0,
      totalRuleCount: DOCKER_TOTAL_RULES,
      headline: result.notices[0]?.message ?? "Dockerfile \u89E3\u6790\u5931\u8D25",
      findings: [],
      hasError: true
    };
  }
  const f = result.facts;
  const headline = `${result.stageCount} \u9636\u6BB5 \xB7 JDK ${f?.jdkMajorHint ?? "\u672A\u77E5"} \xB7 ${f?.isShellEntrypoint ? "shell \u5165\u53E3" : "exec \u5165\u53E3"} \xB7 ${f?.isRootUser ? "root" : "\u975E root"}`;
  return {
    nodeId: "docker",
    status: result.counts.critical > 0 || result.counts.warn > 0 ? "risk" : "pass",
    counts: result.counts,
    passedRuleCount: result.passedRuleCount,
    totalRuleCount: result.totalRuleCount,
    headline,
    findings: result.findings.map((item) => ({
      ruleId: item.ruleId,
      severity: item.severity,
      group: item.group,
      location: item.location,
      title: item.title
    })),
    hasError: false
  };
}
function buildDockerMarkdownReport(result) {
  const lines = [
    "# Dancing Java \xB7 Dockerfile \u955C\u50CF\u6784\u5EFA\u4F53\u68C0\u62A5\u544A",
    "",
    `- \u6784\u5EFA\u9636\u6BB5\uFF1A${result.stageCount} \xB7 \u98CE\u9669\u5408\u8BA1\uFF1A\u4E25\u91CD ${result.counts.critical} \xB7 \u9AD8\u5371 ${result.counts.warn} \xB7 \u5EFA\u8BAE ${result.counts.info}`,
    `- \u89C4\u5219\u901A\u8FC7\uFF1A${result.passedRuleCount}/${result.totalRuleCount}`,
    ""
  ];
  if (result.findings.length === 0) {
    lines.push("> \u672A\u68C0\u6D4B\u5230\u663E\u8457 Dockerfile \u98CE\u9669\u3002");
  } else {
    for (const f of result.findings) {
      const sev = f.severity === "critical" ? "\u4E25\u91CD" : f.severity === "warn" ? "\u9AD8\u5371" : "\u5EFA\u8BAE";
      lines.push(`## [${sev}] ${f.title}`, `- \u89C4\u5219\uFF1A\`${f.ruleId}\` \xB7 \u4F4D\u7F6E\uFF1A${f.location}`, `- \u8BC1\u636E\uFF1A\`${f.evidence}\``, `- \u5EFA\u8BAE\uFF1A${f.remediation}`, "");
    }
  }
  return lines.join("\n");
}

// src/lib/explainAnalyzer.ts
var MAX_EXPLAIN_BYTES = 256 * 1024;
var TOTAL_EXPLAIN_RULES = 9;
function cleanCell(v) {
  const s = (v ?? "").trim();
  return s === "NULL" || s === "null" ? "" : s;
}
function parseNumber(v, fallback = 0) {
  if (typeof v === "number") return Number.isFinite(v) ? v : fallback;
  const cleaned = (v ?? "").replace(/,/g, "").trim();
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : fallback;
}
function mapColumns(headers, values, line) {
  const idx = (candidates) => {
    for (const name of candidates) {
      const i = headers.findIndex((h) => h === name);
      if (i >= 0) return values[i] ?? "";
    }
    return "";
  };
  return {
    id: cleanCell(idx(["id"])) || "1",
    selectType: cleanCell(idx(["select_type", "selecttype"])) || "SIMPLE",
    table: cleanCell(idx(["table"])) || "(unknown)",
    partitions: cleanCell(idx(["partitions"])) || null,
    accessType: cleanCell(idx(["type", "access_type"])) || "",
    possibleKeys: cleanCell(idx(["possible_keys", "possiblekeys"])) || null,
    key: cleanCell(idx(["key"])) || null,
    keyLen: cleanCell(idx(["key_len", "keylen"])) || null,
    ref: cleanCell(idx(["ref"])) || null,
    rows: Math.max(0, Math.round(parseNumber(idx(["rows"]), 0))),
    filtered: idx(["filtered"]) ? parseNumber(idx(["filtered"]), 100) : null,
    extra: cleanCell(idx(["extra"])),
    line
  };
}
function parseAsciiTable(lines) {
  const rows = [];
  let headers = [];
  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i].trim();
    if (!raw.startsWith("|") || !raw.endsWith("|")) continue;
    const cells = raw.slice(1, -1).split("|").map((c) => c.trim());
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
function parseTsvTable(lines) {
  const nonEmpty = lines.map((text, idx) => ({ text: text.trim(), line: idx + 1 })).filter((l) => l.text && l.text.includes("	"));
  if (nonEmpty.length < 2) return [];
  const headers = nonEmpty[0].text.split("	").map((h) => h.trim().toLowerCase());
  if (!headers.includes("table") && !headers.includes("type")) return [];
  return nonEmpty.slice(1).map((entry) => {
    const cols = entry.text.split("	");
    return mapColumns(headers, cols, entry.line);
  });
}
function parseVertical(lines) {
  const blocks = [];
  let current = null;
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
  return blocks.filter((b) => Object.keys(b.kv).length >= 3).map((b) => {
    const headers = Object.keys(b.kv);
    const values = headers.map((h) => b.kv[h]);
    return mapColumns(headers, values, b.startLine);
  });
}
function collectJsonTables(node, out, inheritedFlags) {
  if (!node || typeof node !== "object") return;
  if (Array.isArray(node)) {
    for (const item of node) collectJsonTables(item, out, inheritedFlags);
    return;
  }
  const obj = node;
  const flags = {
    filesort: inheritedFlags.filesort || Boolean(obj.using_filesort),
    temp: inheritedFlags.temp || Boolean(obj.using_temporary_table),
    dupRemoval: inheritedFlags.dupRemoval || Boolean(obj.using_temporary_table),
    selectId: obj.select_id != null ? String(obj.select_id) : inheritedFlags.selectId
  };
  if (obj.table && typeof obj.table === "object" && !Array.isArray(obj.table)) {
    const t = obj.table;
    const extras = [];
    if (t.using_index) extras.push("Using index");
    if (t.using_join_buffer) extras.push(`Using join buffer (${String(t.using_join_buffer)})`);
    if (t.attached_condition) extras.push("Using where");
    if (t.using_filesort || flags.filesort) extras.push("Using filesort");
    if (t.using_temporary_table || flags.temp) extras.push("Using temporary");
    const possibleKeys = Array.isArray(t.possible_keys) ? t.possible_keys.map(String).join(",") : t.possible_keys ? String(t.possible_keys) : null;
    out.push({
      id: flags.selectId || "1",
      selectType: t.materialized_from_subquery ? "DERIVED" : "SIMPLE",
      table: String(t.table_name ?? "(unknown)"),
      partitions: Array.isArray(t.partitions) ? t.partitions.map(String).join(",") : null,
      accessType: String(t.access_type ?? ""),
      possibleKeys,
      key: t.key ? String(t.key) : null,
      keyLen: t.key_length ? String(t.key_length) : null,
      ref: Array.isArray(t.ref) ? t.ref.map(String).join(",") : t.ref ? String(t.ref) : null,
      rows: Math.max(0, Math.round(parseNumber(t.rows_examined_per_scan ?? t.rows_produced_per_join, 0))),
      filtered: t.filtered != null ? parseNumber(t.filtered, 100) : null,
      extra: extras.join("; "),
      line: 1
    });
    flags.filesort = false;
    flags.temp = false;
  }
  for (const [k, v] of Object.entries(obj)) {
    if (k === "table" || k === "cost_info" || k === "used_columns" || k === "possible_keys") continue;
    if (v && typeof v === "object") {
      collectJsonTables(v, out, flags);
    }
  }
}
function analyzeExplainAnalyzeText(lines) {
  const findings = [];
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
    if (/Table scan on\s+(\S+)/i.test(line) && actualRows * loops >= 1e3) {
      const tableMatch = line.match(/Table scan on\s+(\S+)/i);
      const table = tableMatch?.[1] ?? "(table)";
      findings.push({
        ruleId: "analyze-table-scan",
        severity: totalMs >= 100 ? "critical" : "warn",
        group: "\u5B9E\u6D4B\u8017\u65F6",
        table,
        line: i + 1,
        title: `EXPLAIN ANALYZE \u5B9E\u6D4B\u5168\u8868\u626B\u63CF\u7D2F\u8BA1 ${Math.round(actualRows * loops).toLocaleString()} \u884C`,
        evidence: `actual=${actualEndMs}ms \xD7 loops=${loops} \u2248 ${totalMs}ms`,
        why: "EXPLAIN ANALYZE \u4E0D\u4EC5\u9884\u4F30\u6210\u672C\uFF0C\u8FD8\u771F\u5B9E\u6267\u884C\u67E5\u8BE2\u3002\u7D2F\u8BA1\u626B\u63CF\u884C\u6570\u4E0E\u5FAA\u73AF\u6B21\u6570\u8FC7\u9AD8\u4F1A\u76F4\u63A5\u62C9\u957F\u5C3E\u5EF6\u8FDF\u5E76\u6253\u6EE1 Buffer Pool\u3002",
        suggestionSql: `-- \u9488\u5BF9\u8868 ${table} \u7684\u7B49\u503C/\u8303\u56F4\u8FC7\u6EE4\u5217\u8865\u5145\u590D\u5408\u7D22\u5F15\uFF0C\u5C06 Table scan \u964D\u7EA7\u4E3A Index lookup`,
        verifyCmd: "SHOW INDEX FROM <table_name>;",
        relatedTopicId: "sqlplan"
      });
    }
    if (estRows >= 10 && (actualRows > estRows * 10 || estRows > actualRows * 10)) {
      findings.push({
        ruleId: "analyze-stats-skew",
        severity: "warn",
        group: "\u5B9E\u6D4B\u8017\u65F6",
        table: line.trim().slice(0, 32),
        line: i + 1,
        title: `\u4F18\u5316\u5668\u9884\u4F30\u884C\u6570\u4E0E\u5B9E\u6D4B\u504F\u5DEE\u8D85\u8FC7 10 \u500D`,
        evidence: `est rows=${estRows} vs actual rows=${actualRows}`,
        why: "\u7EDF\u8BA1\u4FE1\u606F\u8FC7\u671F\u6216\u6570\u636E\u5206\u5E03\u9AD8\u5EA6\u503E\u659C\u65F6\uFF0CMySQL \u4F18\u5316\u5668\u53EF\u80FD\u9519\u8BEF\u9009\u62E9\u9A71\u52A8\u8868\u6216\u653E\u5F03\u7D22\u5F15\u3002",
        suggestionSql: "ANALYZE TABLE <table_name>;\n-- \u82E5\u6570\u636E\u6781\u5EA6\u503E\u659C\uFF0C\u53EF\u8003\u8651 MySQL 8.0 \u76F4\u65B9\u56FE\uFF1A\nANALYZE TABLE <table_name> UPDATE HISTOGRAM ON <column_name> WITH 64 BUCKETS;",
        verifyCmd: "SELECT * FROM information_schema.COLUMN_STATISTICS;",
        relatedTopicId: "mysql"
      });
    }
  }
  return findings;
}
function analyzeExplain(rawInput) {
  const notices = [];
  const findings = [];
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return {
      format: "unknown",
      rows: [],
      findings: [],
      notices: [],
      counts: { critical: 0, warn: 0, info: 0 },
      coveringCount: 0,
      estimatedExaminedProduct: 0,
      passedRuleCount: TOTAL_EXPLAIN_RULES,
      totalRuleCount: TOTAL_EXPLAIN_RULES
    };
  }
  const byteLen = new TextEncoder().encode(rawInput).length;
  if (byteLen > MAX_EXPLAIN_BYTES) {
    notices.push({
      level: "error",
      message: `\u8F93\u5165\u4F53\u79EF ${Math.round(byteLen / 1024)}KB \u8D85\u8FC7 ${Math.round(MAX_EXPLAIN_BYTES / 1024)}KB \u5B89\u5168\u4E0A\u9650\uFF0C\u8BF7\u4EC5\u7C98\u8D34\u5355\u6761 SQL \u7684\u6267\u884C\u8BA1\u5212\u3002`
    });
    return {
      format: "unknown",
      rows: [],
      findings: [],
      notices,
      counts: { critical: 0, warn: 0, info: 0 },
      coveringCount: 0,
      estimatedExaminedProduct: 0,
      passedRuleCount: 0,
      totalRuleCount: TOTAL_EXPLAIN_RULES
    };
  }
  const lines = rawInput.replace(/\r\n/g, "\n").split("\n");
  let format2 = "unknown";
  let rows = [];
  if (trimmed.startsWith("{") || trimmed.startsWith("[")) {
    try {
      const parsed = JSON.parse(trimmed);
      format2 = "json";
      collectJsonTables(parsed, rows, {
        filesort: false,
        temp: false,
        dupRemoval: false,
        selectId: "1"
      });
    } catch (err) {
      notices.push({
        level: "error",
        message: `JSON \u89E3\u6790\u5931\u8D25\uFF1A${err instanceof Error ? err.message : "\u8BF7\u68C0\u67E5 EXPLAIN FORMAT=JSON \u8F93\u51FA\u662F\u5426\u5B8C\u6574"}`
      });
    }
  } else if (/actual time=[\d.]+\.\.[\d.]+/i.test(trimmed)) {
    format2 = "analyze";
    findings.push(...analyzeExplainAnalyzeText(lines));
  } else if (lines.some((l) => /^\s*\|\s*id\s*\|/i.test(l) || /^\s*\|\s*[^|]+\|[^|]+\|/.test(l))) {
    format2 = "ascii";
    rows = parseAsciiTable(lines);
  } else if (/\*+\s*\d+\.\s*row\s*\*+/i.test(trimmed)) {
    format2 = "vertical";
    rows = parseVertical(lines);
  } else if (lines.some((l) => l.includes("	"))) {
    format2 = "tsv";
    rows = parseTsvTable(lines);
  }
  if (format2 === "unknown" || format2 !== "analyze" && rows.length === 0 && notices.length === 0) {
    notices.push({
      level: "warn",
      message: "\u672A\u8BC6\u522B\u5230\u6709\u6548\u7684 EXPLAIN \u8F93\u51FA\u3002\u652F\u6301 MySQL \u8868\u683C\uFF08|...|\uFF09\u3001TSV \u5236\u8868\u7B26\u3001\\G \u7AD6\u6392\u3001EXPLAIN FORMAT=JSON \u6216 EXPLAIN ANALYZE\u3002"
    });
  }
  let coveringCount = 0;
  let product = rows.length > 0 ? 1 : 0;
  for (const row of rows) {
    const typeLower = row.accessType.toLowerCase();
    const extraLower = row.extra.toLowerCase();
    product *= Math.max(row.rows, 1);
    if (extraLower.includes("using index") && !extraLower.includes("using index condition") && !extraLower.includes("using where")) {
      coveringCount++;
    }
    if (typeLower === "all") {
      const sev = row.rows >= 1e3 ? "critical" : "warn";
      findings.push({
        ruleId: "full-table-scan",
        severity: sev,
        group: "\u626B\u63CF\u65B9\u5F0F",
        table: row.table,
        line: row.line,
        title: `\u8868 ${row.table} \u89E6\u53D1\u5168\u8868\u626B\u63CF\uFF08type=ALL\uFF09`,
        evidence: `rows=${row.rows.toLocaleString()}${row.filtered != null ? `, filtered=${row.filtered}%` : ""}`,
        why: "MySQL \u672A\u627E\u5230\u53EF\u7528\u7D22\u5F15\uFF0C\u53EA\u80FD\u987A\u7740\u805A\u7C07\u7D22\u5F15\u9010\u9875\u626B\u63CF\u6574\u8868\u3002\u5927\u8868\u5168\u8868\u626B\u63CF\u4F1A\u8FC5\u901F\u6C61\u67D3 InnoDB Buffer Pool\uFF0C\u62D6\u6162\u540C\u5E93\u5176\u5B83\u5728\u7EBF\u67E5\u8BE2\u3002",
        suggestionSql: `-- \u6309\u300C\u7B49\u503C\u5217\u5728\u524D \u2192 \u8303\u56F4\u5217\u5728\u540E \u2192 \u6392\u5E8F\u5217\u6536\u5C3E\u300D\u4E3A\u8868 ${row.table} \u5EFA\u7ACB\u8054\u5408\u7D22\u5F15
ALTER TABLE \`${row.table}\` ADD INDEX idx_query_cover (eq_col, status, created_at), ALGORITHM=INPLACE, LOCK=NONE;`,
        verifyCmd: `SHOW INDEX FROM \`${row.table}\`;`,
        relatedTopicId: "sqlplan"
      });
    } else if (typeLower === "index" && !extraLower.includes("using index")) {
      findings.push({
        ruleId: "full-index-scan",
        severity: "warn",
        group: "\u626B\u63CF\u65B9\u5F0F",
        table: row.table,
        line: row.line,
        title: `\u8868 ${row.table} \u53D1\u751F\u5168\u7D22\u5F15\u626B\u63CF\uFF08type=index\uFF09\u4E14\u9700\u56DE\u8868`,
        evidence: `key=${row.key ?? "NULL"}, rows=${row.rows.toLocaleString()}`,
        why: "\u867D\u7136\u626B\u63CF\u7684\u662F\u4E8C\u7EA7\u7D22\u5F15\u6811\uFF0C\u4F46\u7F3A\u5C11\u6709\u6548\u524D\u7F00\u8FC7\u6EE4\u6761\u4EF6\u4E14\u672A\u8986\u76D6\u67E5\u8BE2\u5217\uFF0C\u5B9E\u9645 I/O \u6210\u672C\u53EF\u80FD\u63A5\u8FD1\u5168\u8868\u626B\u63CF\u3002",
        suggestionSql: `-- \u68C0\u67E5 WHERE \u6761\u4EF6\u662F\u5426\u6EE1\u8DB3\u8054\u5408\u7D22\u5F15\u6700\u5DE6\u524D\u7F00\uFF0C\u6216\u8865\u9F50 SELECT \u5217\u907F\u514D\u56DE\u8868`,
        verifyCmd: `EXPLAIN FORMAT=JSON SELECT ... FROM \`${row.table}\` WHERE ...;`,
        relatedTopicId: "sqlplan"
      });
    }
    if (row.possibleKeys && !row.key && typeLower !== "all") {
      findings.push({
        ruleId: "unused-possible-key",
        severity: "warn",
        group: "\u7D22\u5F15\u9009\u62E9",
        table: row.table,
        line: row.line,
        title: `\u5B58\u5728\u5019\u9009\u7D22\u5F15\u4F46\u672A\u88AB\u9009\u7528`,
        evidence: `possible_keys=${row.possibleKeys} -> key=NULL`,
        why: "\u5E38\u89C1\u539F\u56E0\u5305\u62EC\uFF1A\u9690\u5F0F\u7C7B\u578B\u8F6C\u6362\u3001\u5BF9\u7D22\u5F15\u5217\u4F7F\u7528\u51FD\u6570/\u8BA1\u7B97\u3001OR \u6761\u4EF6\u7F3A\u5C11\u7D22\u5F15\u6216\u4F18\u5316\u5668\u8BC4\u4F30\u56DE\u8868\u6210\u672C\u9AD8\u4E8E\u5168\u626B\u3002",
        suggestionSql: `-- \u68C0\u67E5 WHERE \u5B50\u53E5\u4E2D ${row.possibleKeys.split(",")[0]} \u5BF9\u5E94\u5217\u662F\u5426\u51FA\u73B0\u51FD\u6570\u5305\u88F9\u6216\u5B57\u7B26\u96C6/\u7C7B\u578B\u4E0D\u4E00\u81F4
-- \u793A\u4F8B\uFF1A\u907F\u514D DATE(created_at) = '2026-01-01'\uFF0C\u6539\u5199\u4E3A\u95ED\u5F00\u533A\u95F4\u8303\u56F4`,
        verifyCmd: `SHOW CREATE TABLE \`${row.table}\`\\G`,
        relatedTopicId: "mysql"
      });
    } else if (row.possibleKeys && !row.key && typeLower === "all") {
      findings.push({
        ruleId: "unused-possible-key",
        severity: "warn",
        group: "\u7D22\u5F15\u9009\u62E9",
        table: row.table,
        line: row.line,
        title: `\u8868 ${row.table} \u6709\u5019\u9009\u7D22\u5F15\u4F46\u88AB\u4F18\u5316\u5668\u653E\u5F03`,
        evidence: `possible_keys=${row.possibleKeys} -> key=NULL`,
        why: "\u5F53\u8FC7\u6EE4\u6BD4\u4F8B\u8F83\u4F4E\uFF08\u56DE\u8868\u6B21\u6570\u591A\uFF09\u6216\u5B58\u5728\u9690\u5F0F\u8F6C\u6362/\u51FD\u6570\u8BA1\u7B97\u65F6\uFF0C\u4F18\u5316\u5668\u4F1A\u9000\u56DE\u5168\u8868\u626B\u63CF\u3002",
        suggestionSql: `-- \u4F18\u5148\u6838\u67E5 SQL \u8C13\u8BCD\u662F\u5426\u5B58\u5728\u9690\u5F0F\u8F6C\u6362\uFF1B\u82E5\u9700\u907F\u514D\u56DE\u8868\uFF0C\u53EF\u5C06 SELECT \u6240\u9700\u5B57\u6BB5\u52A0\u5165\u8986\u76D6\u7D22\u5F15`,
        verifyCmd: `SHOW WARNINGS;`,
        relatedTopicId: "sqlplan"
      });
    }
    if (extraLower.includes("using join buffer")) {
      findings.push({
        ruleId: "join-buffer",
        severity: "critical",
        group: "\u5173\u8054\u4E0E\u9A71\u52A8",
        table: row.table,
        line: row.line,
        title: `\u8868 ${row.table} \u89E6\u53D1 Join Buffer\uFF08\u88AB\u9A71\u52A8\u8868\u7F3A\u5C11\u5173\u8054\u7D22\u5F15\uFF09`,
        evidence: row.extra,
        why: "\u88AB\u9A71\u52A8\u8868\u5728 JOIN ON \u5217\u4E0A\u6CA1\u6709\u53EF\u7528\u7D22\u5F15\uFF0C\u53EA\u80FD\u628A\u9A71\u52A8\u8868\u7ED3\u679C\u88C5\u5165 join_buffer \u53CD\u590D\u626B\u8868\uFF08BNL / Hash Join\uFF09\uFF0C\u884C\u6570\u76F8\u4E58\u540E CPU \u4E0E\u5185\u5B58\u5F00\u9500\u6025\u5267\u653E\u5927\u3002",
        suggestionSql: `-- \u4E3A\u88AB\u9A71\u52A8\u8868 ${row.table} \u7684 JOIN \u6761\u4EF6\u5217\u8865\u5145\u7D22\u5F15
ALTER TABLE \`${row.table}\` ADD INDEX idx_join_key (<join_col>), ALGORITHM=INPLACE, LOCK=NONE;`,
        verifyCmd: `SHOW VARIABLES LIKE 'join_buffer_size';`,
        relatedTopicId: "sqlplan"
      });
    }
    if (extraLower.includes("using temporary")) {
      findings.push({
        ruleId: "temporary",
        severity: "warn",
        group: "\u6392\u5E8F\u4E0E\u4E34\u65F6\u8868",
        table: row.table,
        line: row.line,
        title: `\u8868 ${row.table} \u9636\u6BB5\u751F\u6210\u4E34\u65F6\u8868\uFF08Using temporary\uFF09`,
        evidence: row.extra,
        why: "GROUP BY\u3001DISTINCT \u6216 UNION \u672A\u80FD\u6309\u7D22\u5F15\u6709\u5E8F\u8F93\u51FA\uFF0C\u9700\u8981\u521B\u5EFA\u5185\u5B58\u4E34\u65F6\u8868\uFF0C\u8D85\u51FA tmp_table_size \u65F6\u4F1A\u843D\u76D8\u5230 TempTable/InnoDB \u78C1\u76D8\u4E34\u65F6\u8868\u3002",
        suggestionSql: `-- \u8BA9 GROUP BY / DISTINCT \u5217\u987A\u5E8F\u4E0E\u7D22\u5F15\u987A\u5E8F\u4E00\u81F4\uFF1B\u907F\u514D\u65E0\u5173\u5927\u5B57\u6BB5\uFF08TEXT/BLOB\uFF09\u53C2\u4E0E\u805A\u5408`,
        verifyCmd: `SHOW GLOBAL STATUS LIKE 'Created_tmp%tables';`,
        relatedTopicId: "mysql"
      });
    }
    if (extraLower.includes("using filesort")) {
      findings.push({
        ruleId: "filesort",
        severity: "warn",
        group: "\u6392\u5E8F\u4E0E\u4E34\u65F6\u8868",
        table: row.table,
        line: row.line,
        title: `\u8868 ${row.table} \u89E6\u53D1\u989D\u5916\u6392\u5E8F\uFF08Using filesort\uFF09`,
        evidence: row.extra,
        why: "ORDER BY \u65E0\u6CD5\u76F4\u63A5\u5229\u7528\u7D22\u5F15\u7684\u7269\u7406\u6709\u5E8F\u6027\uFF0C\u9700\u5728 sort_buffer \u4E2D\u6392\u5E8F\uFF1B\u6570\u636E\u91CF\u8D85\u8FC7\u9608\u503C\u65F6\u4F1A\u89E6\u53D1\u78C1\u76D8\u5F52\u5E76\u6392\u5E8F\u3002",
        suggestionSql: `-- \u786E\u4FDD\u8054\u5408\u7D22\u5F15\u6309 (\u7B49\u503C\u8FC7\u6EE4\u5217..., \u6392\u5E8F\u5217) \u6392\u5217\uFF0C\u5E76\u6838\u67E5 ASC/DESC \u65B9\u5411\u662F\u5426\u4E00\u81F4\uFF08MySQL 8.0 \u652F\u6301\u964D\u5E8F\u7D22\u5F15\uFF09`,
        verifyCmd: `SHOW VARIABLES LIKE 'sort_buffer_size';`,
        relatedTopicId: "sqlplan"
      });
    }
    if (row.filtered != null && row.filtered > 0 && row.filtered < 20 && row.rows >= 500) {
      findings.push({
        ruleId: "low-filtered",
        severity: "info",
        group: "\u7D22\u5F15\u9009\u62E9",
        table: row.table,
        line: row.line,
        title: `\u8868 ${row.table} \u6709\u6548\u8FC7\u6EE4\u7387\u504F\u4F4E\uFF08filtered=${row.filtered}%\uFF09`,
        evidence: `\u9884\u8BA1\u626B\u63CF ${row.rows.toLocaleString()} \u884C\uFF0C\u4EC5\u7EA6 ${Math.round(row.rows * row.filtered / 100).toLocaleString()} \u884C\u8FDB\u5165\u540E\u7EED\u9636\u6BB5`,
        why: "\u8D85\u8FC7 80% \u7684\u626B\u63CF\u884C\u5728 Server \u5C42\u6216\u56DE\u8868\u540E\u624D\u88AB\u4E22\u5F03\uFF0C\u5B58\u5728\u660E\u663E\u7684 I/O \u6D6A\u8D39\u3002",
        suggestionSql: `-- \u68C0\u67E5\u9AD8\u9891\u7B49\u503C/\u9AD8\u533A\u5206\u5EA6\u8C13\u8BCD\u662F\u5426\u7F3A\u5931\u5728\u7D22\u5F15\u524D\u7F00\u4E2D\uFF0C\u5FC5\u8981\u65F6\u542F\u7528\u7D22\u5F15\u4E0B\u63A8\uFF08ICP\uFF09\u53CB\u597D\u5B57\u6BB5\u987A\u5E8F`,
        verifyCmd: `SELECT COUNT(DISTINCT <col>) / COUNT(*) AS selectivity FROM \`${row.table}\`;`,
        relatedTopicId: "sqlplan"
      });
    }
    if (row.rows >= 1e5 && typeLower !== "all") {
      findings.push({
        ruleId: "high-row-estimate",
        severity: "warn",
        group: "\u626B\u63CF\u65B9\u5F0F",
        table: row.table,
        line: row.line,
        title: `\u5373\u4FBF\u547D\u4E2D\u7D22\u5F15\uFF0C\u9884\u4F30\u626B\u63CF\u884C\u6570\u4ECD\u8FBE ${row.rows.toLocaleString()}`,
        evidence: `type=${row.accessType || "unknown"}, key=${row.key ?? "NULL"}`,
        why: "\u8FC7\u5BBD\u7684 range \u626B\u63CF\u6216\u4F4E\u9009\u62E9\u6027\u4E8C\u7EA7\u7D22\u5F15\u4ECD\u53EF\u80FD\u5BFC\u81F4\u5927\u91CF\u968F\u673A\u56DE\u8868\u4E0E\u957F\u4E8B\u52A1\u6301\u6709\u9501\u65F6\u95F4\u504F\u957F\u3002",
        suggestionSql: `-- \u6536\u7A84\u65F6\u95F4/\u5206\u7247\u7A97\u53E3\uFF0C\u6216\u91C7\u7528\u6E38\u6807\u5206\u9875\uFF08WHERE id > ? ORDER BY id LIMIT N\uFF09\u66FF\u4EE3\u5927 OFFSET`,
        verifyCmd: `EXPLAIN ANALYZE SELECT ... FROM \`${row.table}\` LIMIT 20;`,
        relatedTopicId: "sharding"
      });
    }
  }
  if (rows.length >= 2 && product >= 1e7) {
    findings.push({
      ruleId: "cartesian-estimate",
      severity: "critical",
      group: "\u5173\u8054\u4E0E\u9A71\u52A8",
      table: rows.map((r) => r.table).join(" \xD7 "),
      line: rows[0].line,
      title: `\u591A\u8868\u4F30\u7B97\u884C\u6570\u4E58\u79EF\u8FC7\u9AD8\uFF08\u7EA6 ${product.toExponential(1)}\uFF09`,
      evidence: rows.map((r) => `${r.table}(${r.rows})`).join(" \xD7 "),
      why: "\u5F53\u5C0F\u8868\u672A\u5148\u8FC7\u6EE4\u6216\u88AB\u9A71\u52A8\u8868\u7F3A\u5C11\u7D22\u5F15\u65F6\uFF0C\u5D4C\u5957\u5FAA\u73AF\u6210\u672C\u5448\u6307\u6570\u653E\u5927\uFF0C\u6781\u6613\u5F15\u53D1\u8FDE\u63A5\u6C60\u5360\u6EE1\u4E0E\u6570\u636E\u5E93 CPU \u98D9\u9AD8\u3002",
      suggestionSql: `-- \u786E\u8BA4\u5C0F\u7ED3\u679C\u96C6\u8868\u4F5C\u4E3A\u9A71\u52A8\u8868\uFF0C\u5E76\u4E3A\u6240\u6709\u88AB\u9A71\u52A8\u8868\u7684 ON \u5217\u5EFA\u7ACB\u7D22\u5F15\uFF1B\u5FC5\u8981\u65F6\u62C6\u5206\u67E5\u8BE2\u5728\u5E94\u7528\u5C42\u805A\u5408`,
      verifyCmd: `SHOW FULL PROCESSLIST;`,
      relatedTopicId: "zerodowntime"
    });
  }
  const order = { critical: 0, warn: 1, info: 2 };
  findings.sort((a, b) => order[a.severity] - order[b.severity] || a.line - b.line);
  const counts = {
    critical: findings.filter((f) => f.severity === "critical").length,
    warn: findings.filter((f) => f.severity === "warn").length,
    info: findings.filter((f) => f.severity === "info").length
  };
  const triggered = new Set(findings.map((f) => f.ruleId)).size;
  return {
    format: format2,
    rows,
    findings,
    notices,
    counts,
    coveringCount,
    estimatedExaminedProduct: product,
    passedRuleCount: Math.max(0, TOTAL_EXPLAIN_RULES - triggered),
    totalRuleCount: TOTAL_EXPLAIN_RULES
  };
}
function buildExplainMarkdownReport(result) {
  const lines = [
    "# MySQL EXPLAIN \u6267\u884C\u8BA1\u5212\u8BCA\u65AD\u5355",
    "",
    `- \u8F93\u5165\u683C\u5F0F\uFF1A\`${result.format}\``,
    `- \u89E3\u6790\u6B65\u9AA4\u6570\uFF1A${result.rows.length}`,
    `- \u98CE\u9669\u7EDF\u8BA1\uFF1A\u4E25\u91CD ${result.counts.critical} \xB7 \u9AD8\u5371 ${result.counts.warn} \xB7 \u5EFA\u8BAE ${result.counts.info}`,
    `- \u8986\u76D6\u7D22\u5F15\u6B65\u9AA4\uFF1A${result.coveringCount}`,
    `- \u89C4\u5219\u901A\u8FC7\uFF1A${result.passedRuleCount}/${result.totalRuleCount}`,
    ""
  ];
  if (result.findings.length === 0) {
    lines.push("> \u5F53\u524D\u8F93\u5165\u672A\u547D\u4E2D\u9AD8\u98CE\u9669\u6267\u884C\u8BA1\u5212\u53CD\u6A21\u5F0F\u3002");
    return lines.join("\n");
  }
  lines.push("## \u547D\u4E2D\u98CE\u9669\u9879", "");
  for (const f of result.findings) {
    const label = f.severity === "critical" ? "\u4E25\u91CD" : f.severity === "warn" ? "\u9AD8\u5371" : "\u5EFA\u8BAE";
    lines.push(
      `### [${label}] ${f.title}`,
      `- \u89C4\u5219 ID\uFF1A\`${f.ruleId}\` \xB7 \u8868\uFF1A\`${f.table}\` \xB7 \u7B2C ${f.line} \u884C`,
      `- \u8BC1\u636E\uFF1A\`${f.evidence}\``,
      `- \u539F\u56E0\uFF1A${f.why}`,
      "",
      "```sql",
      f.suggestionSql,
      "```",
      "",
      `\u6838\u9A8C\u547D\u4EE4\uFF1A\`${f.verifyCmd}\``,
      ""
    );
  }
  return lines.join("\n");
}
function buildExplainSanitizedSummary(result) {
  const header = `Dancing Java EXPLAIN \u8BCA\u65AD\u6458\u8981 \xB7 \u6B65\u9AA4 ${result.rows.length} \xB7 \u4E25\u91CD ${result.counts.critical} \xB7 \u9AD8\u5371 ${result.counts.warn} \xB7 \u5EFA\u8BAE ${result.counts.info}`;
  if (result.findings.length === 0) return `${header}
\u672A\u547D\u4E2D\u98CE\u9669\u9879\uFF08\u4E0D\u542B SQL \u5B57\u9762\u91CF\uFF09\u3002`;
  return [
    header,
    ...result.findings.map((f) => {
      const label = f.severity === "critical" ? "\u4E25\u91CD" : f.severity === "warn" ? "\u9AD8\u5371" : "\u5EFA\u8BAE";
      return `- [${label}] ${f.ruleId} (\u7B2C ${f.line} \u884C)\uFF1A${f.group}`;
    })
  ].join("\n");
}

// src/lib/fileAutoRouter.ts
function detectNodeForFile(fileName, content2) {
  const base = fileName.split(/[\\/]/).pop()?.toLowerCase() ?? "";
  const sample = content2.slice(0, 8192);
  if (base === "dockerfile" || base.startsWith("dockerfile.") || base.endsWith(".dockerfile")) {
    return { nodeId: "docker", reason: "\u6587\u4EF6\u540D\u5339\u914D Dockerfile", confidence: "high" };
  }
  if (base === "pom.xml" || base === "build.gradle" || base === "build.gradle.kts" || base === "libs.versions.toml" || /dependency[-_]?tree/.test(base)) {
    return { nodeId: "deps", reason: "\u6587\u4EF6\u540D\u5339\u914D\u4F9D\u8D56\u6E05\u5355", confidence: "high" };
  }
  if (base.endsWith(".java")) {
    return { nodeId: "java", reason: "\u6587\u4EF6\u540D\u5339\u914D Java \u6E90\u7801", confidence: "high" };
  }
  if (base.endsWith(".sql")) {
    if (/^\s*EXPLAIN\b/im.test(sample)) {
      return { nodeId: "explain", reason: "SQL \u5185\u5BB9\u542B EXPLAIN \u8BA1\u5212", confidence: "medium" };
    }
    return { nodeId: "ddl", reason: "\u6587\u4EF6\u540D\u5339\u914D SQL DDL \u811A\u672C", confidence: "high" };
  }
  if (base.endsWith(".json")) {
    if (/upstreamTimeoutMs|gatewayTimeoutMs|serviceReadTimeoutMs|dbAcquireTimeoutMs/.test(sample)) {
      return { nodeId: "timeout", reason: "JSON \u5339\u914D\u8D85\u65F6\u94FE\u8DEF\u9884\u7B97\u7ED3\u6784", confidence: "high" };
    }
    if (/query_block|"table_name"|"access_type"/.test(sample)) {
      return { nodeId: "explain", reason: "JSON \u5339\u914D MySQL EXPLAIN FORMAT=JSON", confidence: "high" };
    }
  }
  if (base.endsWith(".yml") || base.endsWith(".yaml")) {
    if (/^\s*kind:\s*(?:Deployment|StatefulSet|DaemonSet|PodDisruptionBudget|Service|ConfigMap)\b/m.test(sample) && /^\s*apiVersion:/m.test(sample)) {
      return { nodeId: "k8s", reason: "YAML \u5305\u542B K8s apiVersion/kind", confidence: "high" };
    }
    if (/spring\s*:\s*[\s\S]{0,120}(?:kafka|rabbitmq)\s*:/i.test(sample) || /^mq[-_]/i.test(base) || /kafka|rabbitmq/.test(base)) {
      return { nodeId: "mq", reason: "\u914D\u7F6E\u5305\u542B Kafka / RabbitMQ \u6BB5\u843D", confidence: "high" };
    }
    if (/(?:^|\.)(?:application|bootstrap)(?:-[a-z0-9_]+)?\.ya?ml$/i.test(base) || /^\s*(?:server|spring|management|logging)\s*:/m.test(sample)) {
      return { nodeId: "spring", reason: "\u5339\u914D Spring Boot YAML \u914D\u7F6E", confidence: "high" };
    }
  }
  if (base.endsWith(".properties")) {
    if (/kafka|rabbitmq/.test(base) || /(?:enable[-.]auto[-.]commit|max[-.]poll[-.]|producer\.acks|spring\.kafka\.|spring\.rabbitmq\.)/.test(sample)) {
      return { nodeId: "mq", reason: "\u5C5E\u6027\u6587\u4EF6\u5305\u542B Kafka / RabbitMQ \u952E", confidence: "high" };
    }
    return { nodeId: "spring", reason: "\u5339\u914D Spring Boot properties \u914D\u7F6E", confidence: "high" };
  }
  if (base.endsWith(".log") || /gc[-_]?\d*\.log|gclog/.test(base) || /\[gc(?:\s*,|\])|GC pause \(|Pause Young|\[Full GC \(/.test(sample)) {
    if (/\[gc(?:\s*,|\])|GC pause \(|Pause Young|\[Full GC \(/.test(sample)) {
      return { nodeId: "gc", reason: "\u5185\u5BB9\u5339\u914D JDK 8/Unified GC \u65E5\u5FD7", confidence: "high" };
    }
  }
  if (/jstack|threaddump|thread[-_]?dump/.test(base) || /java\.lang\.Thread\.State:|Full thread dump/.test(sample)) {
    return { nodeId: "jstack", reason: "\u5185\u5BB9\u5339\u914D JVM jstack \u7EBF\u7A0B\u6808", confidence: "high" };
  }
  if (/explain/.test(base) || /select_type/.test(sample) && /possible_keys/.test(sample) || /\*{10,}\s*1\.\s*row\s*\*{10,}/.test(sample)) {
    return { nodeId: "explain", reason: "\u5185\u5BB9\u5339\u914D MySQL EXPLAIN \u8F93\u51FA", confidence: "high" };
  }
  if (/jvm|java[-_]?opts/.test(base) || /(?:JAVA_OPTS|JAVA_TOOL_OPTIONS|-XX:\+Use(?:G1|Z|Parallel|ConcMarkSweep|ContainerSupport)|-XX:MaxRAMPercentage)/.test(sample)) {
    return { nodeId: "jvm", reason: "\u5185\u5BB9\u5339\u914D JVM \u542F\u52A8\u53C2\u6570", confidence: "high" };
  }
  if (/^\s*FROM\s+\S+/m.test(sample) && /^\s*(?:ENTRYPOINT|CMD|RUN|COPY)\s+/m.test(sample)) {
    return { nodeId: "docker", reason: "\u5185\u5BB9\u5339\u914D Dockerfile \u6307\u4EE4", confidence: "medium" };
  }
  if (/<project[\s>]|<dependencies[\s>]/i.test(sample)) {
    return { nodeId: "deps", reason: "\u5185\u5BB9\u5339\u914D Maven pom.xml", confidence: "medium" };
  }
  if (/\b(?:CREATE|ALTER)\s+TABLE\b/i.test(sample)) {
    return { nodeId: "ddl", reason: "\u5185\u5BB9\u5339\u914D SQL DDL \u8BED\u53E5", confidence: "medium" };
  }
  return null;
}

// src/lib/gcLogAnalyzer.ts
var MAX_GC_BYTES = 1024 * 1024;
var MAX_GC_LINES = 8e3;
var TOTAL_GC_RULES = 6;
function percentile(sorted, pct) {
  if (sorted.length === 0) return 0;
  const idx = Math.min(sorted.length - 1, Math.max(0, Math.ceil(pct / 100 * sorted.length) - 1));
  return Math.round(sorted[idx] * 100) / 100;
}
function parseMb(val, unit) {
  const n = Number(val);
  if (!Number.isFinite(n)) return 0;
  const u = unit.toUpperCase();
  if (u === "G") return Math.round(n * 1024);
  if (u === "K") return Math.round(n / 1024);
  return Math.round(n);
}
function analyzeGcLog(rawInput) {
  const notices = [];
  const findings = [];
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return {
      events: [],
      findings: [],
      notices: [],
      facts: null,
      stats: {
        pauseCount: 0,
        avgPauseMs: 0,
        p50PauseMs: 0,
        p95PauseMs: 0,
        p99PauseMs: 0,
        maxPauseMs: 0,
        totalPauseMs: 0,
        fullGcCount: 0,
        evacFailureCount: 0,
        humongousCount: 0,
        humongousRatioPct: 0
      },
      counts: { critical: 0, warn: 0, info: 0 },
      passedRuleCount: TOTAL_GC_RULES,
      totalRuleCount: TOTAL_GC_RULES,
      truncated: false
    };
  }
  const byteLen = new TextEncoder().encode(rawInput).length;
  let workingText = rawInput;
  let truncated = false;
  if (byteLen > MAX_GC_BYTES) {
    workingText = rawInput.slice(-MAX_GC_BYTES);
    truncated = true;
    notices.push({
      level: "warn",
      message: `\u65E5\u5FD7\u4F53\u79EF ${Math.round(byteLen / 1024)}KB \u8D85\u8FC7 ${Math.round(MAX_GC_BYTES / 1024)}KB \u5B89\u5168\u4E0A\u9650\uFF0C\u5DF2\u81EA\u52A8\u622A\u53D6\u672B\u5C3E\u6700\u65B0 ${Math.round(MAX_GC_BYTES / 1024)}KB \u7247\u6BB5\u5206\u6790\u3002`
    });
  }
  let lines = workingText.replace(/\r\n/g, "\n").split("\n");
  if (lines.length > MAX_GC_LINES) {
    lines = lines.slice(-MAX_GC_LINES);
    truncated = true;
    notices.push({
      level: "warn",
      message: `\u65E5\u5FD7\u884C\u6570\u8D85\u51FA ${MAX_GC_LINES} \u884C\u4E0A\u9650\uFF0C\u5DF2\u4EC5\u4FDD\u7559\u6700\u65B0 ${MAX_GC_LINES} \u884C\u53C2\u4E0E\u7EDF\u8BA1\u3002`
    });
  }
  let collectorType = "Unknown";
  let jdkGeneration = "Unknown";
  const events = [];
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (!line.trim()) continue;
    if (/Using The Z Garbage Collector|ZGC/i.test(line)) collectorType = "ZGC";
    else if (/Using G1|G1 Evacuation Pause|G1 Humongous/i.test(line)) collectorType = "G1";
    else if (/Using Parallel|PSYoungGen|ParOldGen/i.test(line)) collectorType = "Parallel";
    else if (/ConcurrentMarkSweep|ParNew/i.test(line)) collectorType = "CMS";
    const unifiedPause = line.match(/Pause\s+(Young|Mixed|Remark|Cleanup|Full|Mark Start|Mark End|Relocate Start)[^0-9]*?([\d.]+)ms/i);
    if (unifiedPause) {
      jdkGeneration = "Unified";
      const rawKind = unifiedPause[1].toLowerCase();
      const pauseMs = Number(unifiedPause[2]);
      if (!Number.isFinite(pauseMs)) continue;
      const heapMatch = line.match(/(\d+(?:\.\d+)?)([KMG])->(\d+(?:\.\d+)?)([KMG])\((\d+(?:\.\d+)?)([KMG])\)/i);
      const kind = rawKind === "full" ? "full" : rawKind === "remark" ? "remark" : rawKind === "cleanup" ? "cleanup" : line.toLowerCase().includes("(mixed)") ? "mixed" : rawKind.includes("mark") || rawKind.includes("relocate") ? "zgc" : "young";
      events.push({
        index: events.length + 1,
        label: kind === "zgc" ? `ZGC ${unifiedPause[1]}` : kind === "full" ? "Full GC" : kind === "mixed" ? "Mixed" : kind === "remark" ? "Remark" : "Young",
        kind,
        pauseMs,
        heapBeforeMb: heapMatch ? parseMb(heapMatch[1], heapMatch[2]) : null,
        heapAfterMb: heapMatch ? parseMb(heapMatch[3], heapMatch[4]) : null,
        heapCapMb: heapMatch ? parseMb(heapMatch[5], heapMatch[6]) : null,
        humongous: /humongous/i.test(line),
        evacFailure: /to-space exhausted|evacuation failure/i.test(line),
        line: i + 1
      });
      continue;
    }
    const unifiedHeapMs = line.match(/\[gc[^\]]*\].*?\b(Pause\s+\w+)[^\n]*?(\d+(?:\.\d+)?)([KMG])->(\d+(?:\.\d+)?)([KMG])\((\d+(?:\.\d+)?)([KMG])\)\s+([\d.]+)ms/i);
    if (unifiedHeapMs) {
      jdkGeneration = "Unified";
      const pauseMs = Number(unifiedHeapMs[8]);
      const kind = /full/i.test(unifiedHeapMs[1]) ? "full" : /mixed/i.test(line) ? "mixed" : /remark/i.test(line) ? "remark" : "young";
      events.push({
        index: events.length + 1,
        label: kind === "full" ? "Full GC" : kind === "mixed" ? "Mixed" : kind === "remark" ? "Remark" : "Young",
        kind,
        pauseMs,
        heapBeforeMb: parseMb(unifiedHeapMs[2], unifiedHeapMs[3]),
        heapAfterMb: parseMb(unifiedHeapMs[4], unifiedHeapMs[5]),
        heapCapMb: parseMb(unifiedHeapMs[6], unifiedHeapMs[7]),
        humongous: /humongous/i.test(line),
        evacFailure: /to-space exhausted|evacuation failure/i.test(line),
        line: i + 1
      });
      continue;
    }
    const legacyMatch = line.match(/\[(Full GC|GC pause|GC)[^\]]*?,\s*([\d.]+)\s*secs\]/i);
    if (legacyMatch) {
      jdkGeneration = "JDK8";
      const pauseMs = Math.round(Number(legacyMatch[2]) * 1e3 * 100) / 100;
      if (!Number.isFinite(pauseMs)) continue;
      const heapMatch = line.match(/(\d+(?:\.\d+)?)([KMG])->(\d+(?:\.\d+)?)([KMG])\((\d+(?:\.\d+)?)([KMG])\)/i);
      const isFull = /full gc/i.test(legacyMatch[1]);
      const isMixed = /\(mixed\)/i.test(line);
      const kind = isFull ? "full" : isMixed ? "mixed" : "young";
      events.push({
        index: events.length + 1,
        label: isFull ? "Full GC" : isMixed ? "Mixed" : "Young",
        kind,
        pauseMs,
        heapBeforeMb: heapMatch ? parseMb(heapMatch[1], heapMatch[2]) : null,
        heapAfterMb: heapMatch ? parseMb(heapMatch[3], heapMatch[4]) : null,
        heapCapMb: heapMatch ? parseMb(heapMatch[5], heapMatch[6]) : null,
        humongous: /humongous/i.test(line),
        evacFailure: /to-space exhausted|promotion failed/i.test(line),
        line: i + 1
      });
    }
  }
  if (events.length === 0) {
    notices.push({
      level: "warn",
      message: "\u672A\u8BC6\u522B\u5230\u6709\u6548\u7684 GC \u505C\u987F\u8BB0\u5F55\u3002\u652F\u6301 JDK 11\u201321 Unified \u65E5\u5FD7\uFF08-Xlog:gc*\uFF09\u4E0E JDK 8\uFF08-XX:+PrintGCDetails\uFF09\u683C\u5F0F\u3002"
    });
    return {
      events: [],
      findings: [],
      notices,
      facts: null,
      stats: {
        pauseCount: 0,
        avgPauseMs: 0,
        p50PauseMs: 0,
        p95PauseMs: 0,
        p99PauseMs: 0,
        maxPauseMs: 0,
        totalPauseMs: 0,
        fullGcCount: 0,
        evacFailureCount: 0,
        humongousCount: 0,
        humongousRatioPct: 0
      },
      counts: { critical: 0, warn: 0, info: 0 },
      passedRuleCount: TOTAL_GC_RULES,
      totalRuleCount: TOTAL_GC_RULES,
      truncated
    };
  }
  const pauses = events.map((e) => e.pauseMs).sort((a, b) => a - b);
  const totalPauseMs = Math.round(pauses.reduce((s, v) => s + v, 0) * 100) / 100;
  const avgPauseMs = Math.round(totalPauseMs / pauses.length * 100) / 100;
  const p50PauseMs = percentile(pauses, 50);
  const p95PauseMs = percentile(pauses, 95);
  const p99PauseMs = percentile(pauses, 99);
  const maxPauseMs = pauses[pauses.length - 1];
  const fullGcCount = events.filter((e) => e.kind === "full").length;
  const evacFailureCount = events.filter((e) => e.evacFailure).length;
  const humongousCount = events.filter((e) => e.humongous).length;
  const humongousRatioPct = Math.round(humongousCount / events.length * 100);
  if (fullGcCount > 0) {
    findings.push({
      ruleId: "gc-full-gc",
      severity: "critical",
      group: "Full GC / \u5931\u8D25",
      title: `\u68C0\u6D4B\u5230 ${fullGcCount} \u6B21 Full GC\uFF08\u5355\u6B21\u6700\u5927 ${maxPauseMs}ms\uFF09`,
      evidence: `Full GC=${fullGcCount}, \u603B\u6682\u505C=${Math.round(totalPauseMs)}ms`,
      why: "G1 / ZGC \u4E0B\u51FA\u73B0 Full GC \u610F\u5473\u7740\u5E76\u53D1\u56DE\u6536\u5DF2\u8FFD\u4E0D\u4E0A\u5206\u914D\u901F\u7387\uFF0C\u6216\u5927\u5BF9\u8C61/\u664B\u5347\u5931\u8D25\u8FEB\u4F7F JVM \u8FDB\u5165\u5168\u5C40 STW \u6574\u7406\uFF0C\u6781\u6613\u89E6\u53D1\u63A2\u9488\u8D85\u65F6\u91CD\u542F\u3002",
      patchSnippet: `# \u5EFA\u8BAE\u91C7\u96C6\u5806\u5185\u5BF9\u8C61\u6784\u6210\u4E0E\u5206\u914D\u901F\u7387\u540E\u9488\u5BF9\u6027\u8C03\u4F18\uFF1A
-XX:InitiatingHeapOccupancyPercent=40
-XX:+HeapDumpOnOutOfMemoryError -XX:HeapDumpPath=/tmp/oom.hprof`,
      verifyCmd: "jcmd <pid> GC.heap_info && jcmd <pid> GC.class_histogram | head -n 30",
      relatedTopicId: "jvm"
    });
  }
  if (evacFailureCount > 0) {
    findings.push({
      ruleId: "gc-evac-failure",
      severity: "critical",
      group: "Full GC / \u5931\u8D25",
      title: `\u51FA\u73B0 ${evacFailureCount} \u6B21 To-space exhausted / \u664B\u5347\u5931\u8D25`,
      evidence: `evacuationFailureCount=${evacFailureCount}`,
      why: "\u56DE\u6536\u671F\u95F4\u8001\u5E74\u4EE3\u6216\u7A7A\u95F2 Region \u4E0D\u8DB3\u4EE5\u5BB9\u7EB3\u5B58\u6D3B\u5BF9\u8C61\u590D\u5236\uFF0C\u9000\u5316\u4E3A\u6781\u6162\u7684\u539F\u5730\u5904\u7406\u5E76\u5E38\u5E38\u7D27\u968F Full GC\u3002",
      patchSnippet: `# \u9002\u5F53\u63D0\u524D\u5E76\u53D1\u6807\u8BB0\u5E76\u9884\u7559\u7A7A\u95F2 Region \u6BD4\u4F8B\uFF1A
-XX:G1ReservePercent=15
-XX:InitiatingHeapOccupancyPercent=35`,
      verifyCmd: 'jcmd <pid> VM.flags | tr " " "\\n" | grep -E "G1|Heap|IHOP"',
      relatedTopicId: "jvm"
    });
  }
  if (humongousRatioPct >= 10) {
    findings.push({
      ruleId: "gc-humongous-ratio",
      severity: "warn",
      group: "\u5927\u5BF9\u8C61\u4E0E\u533A\u57DF",
      title: `Humongous \u5927\u5BF9\u8C61\u89E6\u53D1\u5360\u6BD4\u8FBE ${humongousRatioPct}%\uFF08${humongousCount}/${events.length}\uFF09`,
      evidence: `humongousCount=${humongousCount}, ratio=${humongousRatioPct}%`,
      why: "\u8D85\u8FC7 G1 Region \u4E00\u534A\u5927\u5C0F\u7684\u5BF9\u8C61\u76F4\u63A5\u8FDB\u5165\u8001\u5E74\u4EE3\u8FDE\u7EED\u533A\u57DF\uFF0C\u5BB9\u6613\u52A0\u901F\u8001\u5E74\u4EE3\u788E\u7247\u5316\u5E76\u63D0\u524D\u8BF1\u53D1\u5E76\u53D1\u6807\u8BB0\u4E0E Full GC\u3002",
      patchSnippet: `# \u65B9\u6848 A\uFF1A\u5B9A\u4F4D\u5927\u6570\u7EC4/\u5927 JSON/\u5927\u7ED3\u679C\u96C6\u5206\u914D\u5E76\u5206\u9875\u6D41\u5F0F\u5316\uFF08\u9996\u9009\uFF09
# \u65B9\u6848 B\uFF1A\u9002\u5F53\u653E\u5927 Region\uFF08\u5982 8M \u6216 16M\uFF09\uFF1A
-XX:G1HeapRegionSize=8m`,
      verifyCmd: "# \u4F7F\u7528 async-profiler \u6293\u53D6\u5206\u914D\u706B\u7130\u56FE\uFF1Aprofiler start -e alloc -d 20",
      relatedTopicId: "jvm"
    });
  }
  if (maxPauseMs >= 200 && fullGcCount === 0) {
    findings.push({
      ruleId: "gc-high-max-pause",
      severity: maxPauseMs >= 500 ? "critical" : "warn",
      group: "\u505C\u987F\u4E0E\u541E\u5410",
      title: `\u6700\u5927\u5355\u6B21 STW \u505C\u987F\u8FBE ${maxPauseMs}ms\uFF08P95 ${p95PauseMs}ms\uFF09`,
      evidence: `max=${maxPauseMs}ms, p95=${p95PauseMs}ms, avg=${avgPauseMs}ms`,
      why: "\u5373\u4F7F\u672A\u53D1\u751F Full GC\uFF0C\u8D85\u8FC7 200ms\u2013500ms \u7684 STW \u4E5F\u4F1A\u76F4\u63A5\u51FB\u7A7F\u4F4E\u5EF6\u8FDF\u670D\u52A1\u7684 P99 SLO\uFF0C\u5E76\u8BF1\u53D1\u4E0A\u4E0B\u6E38\u91CD\u8BD5\u3002",
      patchSnippet: `# G1 \u4E0B\u53EF\u663E\u5F0F\u7EA6\u675F\u76EE\u6807\u505C\u987F\u65F6\u95F4\u5E76\u5173\u6CE8 RSet \u66F4\u65B0\u8017\u65F6\uFF1A
-XX:MaxGCPauseMillis=100
# \u5BF9\u5EF6\u8FDF\u6781\u654F\u611F\u4E14\u5806 >= 4Gi \u7684 JDK 21 \u670D\u52A1\u53EF\u8BC4\u4F30\u5206\u4EE3 ZGC\uFF1A
-XX:+UseZGC -XX:+ZGenerational`,
      verifyCmd: "jcmd <pid> VM.native_memory summary",
      relatedTopicId: "jvm"
    });
  }
  if (jdkGeneration === "JDK8") {
    findings.push({
      ruleId: "gc-jdk8-legacy-log",
      severity: "info",
      group: "\u91C7\u6837\u4E0E\u53C2\u6570",
      title: "\u8BC6\u522B\u5230 JDK 8 \u4F20\u7EDF GC \u65E5\u5FD7\u683C\u5F0F",
      evidence: "\u68C0\u6D4B\u5230 -XX:+PrintGCDetails \u98CE\u683C\u65E5\u5FD7",
      why: "\u82E5\u8BA1\u5212\u5347\u7EA7\u81F3 JDK 17/21\uFF0C\u539F\u6709 PrintGCDetails \u7B49\u53C2\u6570\u5DF2\u88AB Unified Logging \u66FF\u4EE3\uFF0C\u76F4\u63A5\u900F\u4F20\u4F1A\u5BFC\u81F4 JVM \u542F\u52A8\u62A5\u9519\u3002",
      patchSnippet: `# JDK 17/21 \u63A8\u8350\u7EDF\u4E00\u65E5\u5FD7\u53C2\u6570\uFF1A
-Xlog:gc*,gc+humongous=debug,gc+age=trace:file=/tmp/gc.log:time,uptime,level,tags:filecount=5,filesize=20m`,
      verifyCmd: "java -version",
      relatedTopicId: "k8sadv"
    });
  }
  const facts = {
    collectorType,
    jdkGeneration,
    pauseCount: events.length,
    maxPauseMs,
    p95PauseMs,
    fullGcCount,
    evacuationFailureCount: evacFailureCount,
    humongousCount,
    humongousRatioPct,
    truncated
  };
  const order = { critical: 0, warn: 1, info: 2 };
  findings.sort((a, b) => order[a.severity] - order[b.severity]);
  const counts = {
    critical: findings.filter((f) => f.severity === "critical").length,
    warn: findings.filter((f) => f.severity === "warn").length,
    info: findings.filter((f) => f.severity === "info").length
  };
  const triggered = new Set(findings.map((f) => f.ruleId)).size;
  return {
    events,
    findings,
    notices,
    facts,
    stats: {
      pauseCount: events.length,
      avgPauseMs,
      p50PauseMs,
      p95PauseMs,
      p99PauseMs,
      maxPauseMs,
      totalPauseMs,
      fullGcCount,
      evacFailureCount,
      humongousCount,
      humongousRatioPct
    },
    counts,
    passedRuleCount: Math.max(0, TOTAL_GC_RULES - triggered),
    totalRuleCount: TOTAL_GC_RULES,
    truncated
  };
}
function buildGcNodeSummary(result) {
  const hasError = result.notices.some((n) => n.level === "error");
  if (!result.facts && !hasError) {
    return {
      nodeId: "gc",
      status: "idle",
      counts: { critical: 0, warn: 0, info: 0 },
      passedRuleCount: 0,
      totalRuleCount: TOTAL_GC_RULES,
      headline: "\u5F85\u8F7D\u5165 JDK 8\u201321 GC \u65E5\u5FD7",
      findings: [],
      hasError: false
    };
  }
  const status = hasError ? "error" : result.counts.critical > 0 || result.counts.warn > 0 ? "risk" : "pass";
  const headline = result.facts ? `${result.facts.collectorType} \xB7 ${result.facts.pauseCount} \u6B21 \xB7 max ${result.facts.maxPauseMs}ms \xB7 FullGC ${result.facts.fullGcCount}` : "\u5DF2\u89E3\u6790";
  return {
    nodeId: "gc",
    status,
    counts: result.counts,
    passedRuleCount: result.passedRuleCount,
    totalRuleCount: TOTAL_GC_RULES,
    headline,
    findings: result.findings.map((f) => ({
      ruleId: f.ruleId,
      severity: f.severity,
      group: f.group,
      location: result.facts?.collectorType ?? "GC",
      title: f.title
    })),
    hasError
  };
}
function buildGcMarkdownReport(result) {
  const lines = [
    "# JVM GC \u65E5\u5FD7\u672C\u5730\u8BCA\u65AD\u5355",
    "",
    `- \u6536\u96C6\u5668\uFF1A\`${result.facts?.collectorType ?? "Unknown"}\` \xB7 \u6682\u505C\u6B21\u6570\uFF1A${result.stats.pauseCount}`,
    `- \u505C\u987F\u5206\u5E03\uFF1AP50 ${result.stats.p50PauseMs}ms \xB7 P95 ${result.stats.p95PauseMs}ms \xB7 Max ${result.stats.maxPauseMs}ms`,
    `- Full GC\uFF1A${result.stats.fullGcCount} \xB7 Evac Failure\uFF1A${result.stats.evacFailureCount} \xB7 Humongous\uFF1A${result.stats.humongousCount} (${result.stats.humongousRatioPct}%)`,
    ""
  ];
  for (const f of result.findings) {
    const label = f.severity === "critical" ? "\u4E25\u91CD" : f.severity === "warn" ? "\u9AD8\u5371" : "\u5EFA\u8BAE";
    lines.push(`### [${label}] ${f.title}`, `- \u8BC1\u636E\uFF1A\`${f.evidence}\``, `- \u539F\u56E0\uFF1A${f.why}`, "", "```text", f.patchSnippet, "```", "");
  }
  return lines.join("\n");
}

// src/lib/javaCodeAnalyzer.ts
var JAVA_MAX_BYTES = 512 * 1024;
var JAVA_TOTAL_RULES = 8;
function stripJavaCommentsAndStrings(src) {
  const out = [];
  let i = 0;
  const len = src.length;
  while (i < len) {
    const ch = src[i];
    const next = src[i + 1];
    if (ch === "/" && next === "/") {
      while (i < len && src[i] !== "\n") i++;
      continue;
    }
    if (ch === "/" && next === "*") {
      i += 2;
      while (i < len && !(src[i] === "*" && src[i + 1] === "/")) {
        if (src[i] === "\n") out.push("\n");
        i++;
      }
      i += 2;
      continue;
    }
    if (ch === '"' && next === '"' && src[i + 2] === '"') {
      i += 3;
      out.push('""');
      while (i < len && !(src[i] === '"' && src[i + 1] === '"' && src[i + 2] === '"')) {
        if (src[i] === "\n") out.push("\n");
        i++;
      }
      i += 3;
      continue;
    }
    if (ch === '"' || ch === "'") {
      const quote = ch;
      out.push(quote);
      i++;
      while (i < len && src[i] !== quote) {
        if (src[i] === "\\") {
          i += 2;
          continue;
        }
        if (src[i] === "\n") out.push("\n");
        i++;
      }
      if (i < len) {
        out.push(quote);
        i++;
      }
      continue;
    }
    out.push(ch);
    i++;
  }
  return out.join("");
}
function lineNumberAt(text, index) {
  let line = 1;
  for (let i = 0; i < index && i < text.length; i++) {
    if (text[i] === "\n") line++;
  }
  return line;
}
function splitJavaFiles(raw) {
  const markerRe = /^\/\/\s*===\s*(.+?)\s*===\s*$/gm;
  const matches = [];
  let m;
  while ((m = markerRe.exec(raw)) !== null) {
    matches.push({ name: m[1].trim(), start: m.index, bodyStart: m.index + m[0].length });
  }
  if (matches.length === 0) {
    return [{ fileName: "Source.java", raw }];
  }
  return matches.map((cur, idx) => ({
    fileName: cur.name,
    raw: raw.slice(cur.bodyStart, idx + 1 < matches.length ? matches[idx + 1].start : raw.length)
  }));
}
function analyzeJavaCode(rawInput) {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return {
      fileCount: 0,
      lineCount: 0,
      findings: [],
      counts: { critical: 0, warn: 0, info: 0 },
      passedRuleCount: 0,
      totalRuleCount: JAVA_TOTAL_RULES,
      facts: null,
      notices: []
    };
  }
  if (rawInput.length > JAVA_MAX_BYTES) {
    return {
      fileCount: 0,
      lineCount: 0,
      findings: [],
      counts: { critical: 0, warn: 0, info: 0 },
      passedRuleCount: 0,
      totalRuleCount: JAVA_TOTAL_RULES,
      facts: null,
      notices: [{ level: "error", message: `Java \u6E90\u7801\u8F93\u5165\u8D85\u8FC7 ${Math.round(JAVA_MAX_BYTES / 1024)}KB \u5B89\u5168\u4E0A\u9650\u3002` }]
    };
  }
  const chunks = splitJavaFiles(rawInput);
  const findings = [];
  let totalLines = 0;
  let txSelfCallCount = 0;
  let restTemplateNoTimeoutCount = 0;
  let unboundedPoolCount = 0;
  let unsafeDateFormatCount = 0;
  for (const chunk of chunks) {
    const cleaned = stripJavaCommentsAndStrings(chunk.raw);
    const lines = chunk.raw.split(/\r?\n/);
    totalLines += lines.length;
    const loc = (line) => `${chunk.fileName} (\u7B2C ${line} \u884C)`;
    const txMethods = /* @__PURE__ */ new Set();
    const txDeclRe = /@Transactional(?:\s*\([^)]*\))?\s+(?:@[A-Za-z0-9_]+(?:\s*\([^)]*\))?\s+)*(public|protected|private)?\s*(static\s+)?(final\s+)?[\w<>\[\],.?]+\s+([A-Za-z_][A-Za-z0-9_]*)\s*\(/g;
    let tm;
    while ((tm = txDeclRe.exec(cleaned)) !== null) {
      const visibility = tm[1] ?? "";
      const isStatic = Boolean(tm[2]);
      const isFinal = Boolean(tm[3]);
      const methodName = tm[4];
      const line = lineNumberAt(cleaned, tm.index);
      if (visibility === "private" || isFinal || isStatic) {
        txSelfCallCount++;
        findings.push({
          nodeId: "java",
          ruleId: "java-transactional-self-call",
          severity: "warn",
          group: "Spring \u4EE3\u7406\u4E0E\u4E8B\u52A1",
          location: loc(line),
          title: `@Transactional \u6807\u6CE8\u5728 ${visibility === "private" ? "private" : isStatic ? "static" : "final"} \u65B9\u6CD5 ${methodName}() \u4E0A\u4F1A\u5BFC\u81F4\u4EE3\u7406\u5931\u6548`,
          evidence: `${visibility || "package"} ${isStatic ? "static " : ""}${isFinal ? "final " : ""}${methodName}()`,
          why: "Spring AOP \u9ED8\u8BA4\u57FA\u4E8E\u52A8\u6001\u4EE3\u7406\u62E6\u622A\u5916\u90E8\u8C03\u7528\uFF0Cprivate/static/final \u65B9\u6CD5\u65E0\u6CD5\u88AB\u4EE3\u7406\u8986\u76D6\uFF0C\u4E8B\u52A1\u6CE8\u89E3\u4F1A\u9759\u9ED8\u5931\u6548\u3002",
          remediation: "\u6539\u4E3A public \u975E final \u5B9E\u4F8B\u65B9\u6CD5\u5E76\u62BD\u79BB\u5230\u72EC\u7ACB Spring Bean \u8C03\u7528\uFF0C\u6216\u663E\u5F0F\u4F7F\u7528 TransactionTemplate\u3002",
          verifyCmd: 'mvn -q test-compile && grep -rn "@Transactional" src/main/java',
          relatedTopicId: "spring"
        });
      } else {
        txMethods.add(methodName);
      }
    }
    for (const methodName of txMethods) {
      const callRe = new RegExp(`(?<!\\.)\\b(?:this\\.)?${methodName}\\s*\\(`, "g");
      const matches = [];
      let cm;
      while ((cm = callRe.exec(cleaned)) !== null) {
        const prefix = cleaned.slice(Math.max(0, cm.index - 40), cm.index);
        if (/\b(?:public|protected|private|void|boolean|int|long|String|Object|List|Map|Set|Optional)\s+$/.test(prefix)) {
          continue;
        }
        matches.push(lineNumberAt(cleaned, cm.index));
      }
      if (matches.length > 0) {
        txSelfCallCount++;
        findings.push({
          nodeId: "java",
          ruleId: "java-transactional-self-call",
          severity: "warn",
          group: "Spring \u4EE3\u7406\u4E0E\u4E8B\u52A1",
          location: loc(matches[0]),
          title: `\u7591\u4F3C\u540C\u7C7B\u81EA\u8C03\u7528 @Transactional \u65B9\u6CD5 ${methodName}()`,
          evidence: `\u540C\u6587\u4EF6\u76F4\u63A5\u8C03\u7528 ${methodName}()\uFF08\u7B2C ${matches.slice(0, 3).join("/")} \u884C\uFF09`,
          why: "\u540C\u7C7B\u5185\u90E8\u8C03\u7528\u7ED5\u8FC7\u4E86 Spring \u4EE3\u7406\u5BF9\u8C61\uFF0C\u4E8B\u52A1\u8FB9\u754C\u3001\u4F20\u64AD\u884C\u4E3A\u4E0E\u56DE\u6EDA\u5207\u9762\u5747\u4E0D\u4F1A\u751F\u6548\u3002",
          remediation: "\u5C06\u4E8B\u52A1\u65B9\u6CD5\u62C6\u5230\u72EC\u7ACB Service Bean\uFF0C\u6216\u6539\u7528\u7F16\u7A0B\u5F0F TransactionTemplate \u7BA1\u7406\u4E8B\u52A1\u8FB9\u754C\u3002",
          verifyCmd: 'grep -rnE "@Transactional|TransactionTemplate" src/main/java',
          relatedTopicId: "spring"
        });
      }
    }
    const hasTimeoutSetup = /(?:setConnectTimeout|setReadTimeout|connectTimeout|readTimeout|RequestConfig|ClientHttpRequestFactory|SimpleClientHttpRequestFactory|HttpComponentsClientHttpRequestFactory)/.test(cleaned);
    const rtRe = /new\s+RestTemplate\s*\(\s*\)/g;
    let rm;
    while ((rm = rtRe.exec(cleaned)) !== null) {
      if (!hasTimeoutSetup) {
        restTemplateNoTimeoutCount++;
        findings.push({
          nodeId: "java",
          ruleId: "java-resttemplate-no-timeout",
          severity: "critical",
          group: "\u8D85\u65F6\u4E0E\u5F39\u6027",
          location: loc(lineNumberAt(cleaned, rm.index)),
          title: "new RestTemplate() \u672A\u663E\u5F0F\u914D\u7F6E\u8FDE\u63A5/\u8BFB\u53D6\u8D85\u65F6",
          evidence: "new RestTemplate()",
          why: "\u65E0\u53C2\u6784\u9020\u9ED8\u8BA4\u4F7F\u7528\u65E0\u754C\u8D85\u65F6\uFF08\u65E0\u9650\u7B49\u5F85\uFF09\uFF0C\u4E0B\u6E38\u60AC\u6302\u4F1A\u8FC5\u901F\u6253\u6EE1 Tomcat \u5DE5\u4F5C\u7EBF\u7A0B\u5E76\u5F15\u53D1\u7EA7\u8054\u96EA\u5D29\u3002",
          remediation: "\u4F7F\u7528 RestTemplateBuilder.setConnectTimeout/setReadTimeout \u6216\u4F20\u5165\u914D\u7F6E\u4E86\u8D85\u65F6\u7684 ClientHttpRequestFactory\uFF08\u6216\u8FC1\u79FB\u81F3 RestClient\uFF09\u3002",
          verifyCmd: 'grep -rn "new RestTemplate()" src/main/java',
          relatedTopicId: "gov"
        });
      }
    }
    const execRe = /Executors\s*\.\s*(newFixedThreadPool|newSingleThreadExecutor|newCachedThreadPool)\s*\(|new\s+LinkedBlockingQueue\s*(?:<[^>]*>)?\s*\(\s*\)/g;
    let em;
    while ((em = execRe.exec(cleaned)) !== null) {
      unboundedPoolCount++;
      const expr = em[1] ? `Executors.${em[1]}(...)` : "new LinkedBlockingQueue<>()";
      findings.push({
        nodeId: "java",
        ruleId: "java-executors-unbounded",
        severity: "critical",
        group: "\u5E76\u53D1\u4E0E\u7EBF\u7A0B\u6C60",
        location: loc(lineNumberAt(cleaned, em.index)),
        title: `${expr} \u5B58\u5728\u65E0\u754C\u961F\u5217\u6216\u65E0\u754C\u7EBF\u7A0B\u6570 OOM \u98CE\u9669`,
        evidence: expr,
        why: "newFixedThreadPool / newSingleThreadExecutor \u9ED8\u8BA4\u91C7\u7528 Integer.MAX_VALUE \u961F\u5217\uFF0CnewCachedThreadPool \u53EF\u65E0\u9650\u521B\u5EFA\u7EBF\u7A0B\uFF0C\u7A81\u589E\u6D41\u91CF\u6781\u6613\u89E6\u53D1 OOM\u3002",
        remediation: "\u663E\u5F0F\u4F7F\u7528 ThreadPoolExecutor \u5E76\u4F20\u5165\u6709\u754C\u961F\u5217\uFF08\u5982 ArrayBlockingQueue<>(256) \u6216\u5E26\u5BB9\u91CF\u7684 LinkedBlockingQueue\uFF09\u53CA\u660E\u786E\u62D2\u7EDD\u7B56\u7565\u3002",
        verifyCmd: 'grep -rnE "Executors\\.new(Fixed|Single|Cached)|new LinkedBlockingQueue" src/main/java',
        relatedTopicId: "threadpool"
      });
    }
    const sdfRe = /\bstatic\b[^;]{0,60}\bSimpleDateFormat\b/g;
    let sm;
    while ((sm = sdfRe.exec(cleaned)) !== null) {
      unsafeDateFormatCount++;
      findings.push({
        nodeId: "java",
        ruleId: "java-simpledateformat-static",
        severity: "critical",
        group: "\u5E76\u53D1\u4E0E\u7EBF\u7A0B\u6C60",
        location: loc(lineNumberAt(cleaned, sm.index)),
        title: "static \u5171\u4EAB SimpleDateFormat \u975E\u7EBF\u7A0B\u5B89\u5168",
        evidence: sm[0].replace(/\s+/g, " ").trim(),
        why: "SimpleDateFormat \u5185\u90E8\u7EF4\u62A4\u53EF\u53D8\u7684 Calendar \u72B6\u6001\uFF0C\u591A\u7EBF\u7A0B\u5E76\u53D1 format/parse \u4F1A\u9020\u6210\u65E5\u671F\u9519\u4E71\u6216 NumberFormatException\u3002",
        remediation: "\u66FF\u6362\u4E3A\u7EBF\u7A0B\u5B89\u5168\u7684 java.time.format.DateTimeFormatter\uFF08\u6216\u6309\u7EBF\u7A0B\u9694\u79BB ThreadLocal\uFF09\u3002",
        verifyCmd: 'grep -rn "SimpleDateFormat" src/main/java',
        relatedTopicId: "threadpool"
      });
    }
    const catchRe = /\bcatch\s*\([^)]+\)\s*\{\s*\}/g;
    let ctm;
    while ((ctm = catchRe.exec(cleaned)) !== null) {
      findings.push({
        nodeId: "java",
        ruleId: "java-empty-catch",
        severity: "warn",
        group: "\u5F02\u5E38\u5904\u7406\u4E0E\u89C2\u6D4B",
        location: loc(lineNumberAt(cleaned, ctm.index)),
        title: "\u5B58\u5728\u7A7A catch \u5757\u9759\u9ED8\u541E\u6389\u5F02\u5E38",
        evidence: "catch (...) { }",
        why: "\u541E\u5F02\u5E38\u4F1A\u9690\u533F\u7F51\u7EDC\u6296\u52A8\u3001\u810F\u6570\u636E\u6216\u4E2D\u65AD\u4FE1\u53F7\uFF0C\u4F7F\u7EBF\u4E0A\u6545\u969C\u5931\u53BB\u6839\u56E0\u65E5\u5FD7\u5E76\u5F15\u53D1\u96BE\u4EE5\u6392\u67E5\u7684\u9759\u9ED8\u9519\u4E71\u3002",
        remediation: "\u81F3\u5C11\u8BB0\u5F55\u4E0A\u4E0B\u6587\u544A\u8B66\u65E5\u5FD7\u6216\u6309\u4E1A\u52A1\u8BED\u4E49\u91CD\u65B0\u629B\u51FA\uFF1B\u82E5\u786E\u5B9E\u9884\u671F\u5FFD\u7565\uFF0C\u8BF7\u6DFB\u52A0\u660E\u786E\u6CE8\u91CA\u4E0E\u539F\u56E0\u3002",
        verifyCmd: 'grep -rnE "catch\\s*\\([^)]+\\)\\s*\\{\\s*\\}" src/main/java',
        relatedTopicId: "obs"
      });
    }
    const asyncTxRe = /@(?:Async|Transactional)(?:\s*\([^)]*\))?\s+@(?:Async|Transactional)(?:\s*\([^)]*\))?/g;
    let am;
    while ((am = asyncTxRe.exec(cleaned)) !== null) {
      if (am[0].includes("@Async") && am[0].includes("@Transactional")) {
        findings.push({
          nodeId: "java",
          ruleId: "java-async-transactional",
          severity: "warn",
          group: "Spring \u4EE3\u7406\u4E0E\u4E8B\u52A1",
          location: loc(lineNumberAt(cleaned, am.index)),
          title: "@Async \u4E0E @Transactional \u53E0\u52A0\u5728\u540C\u4E00\u65B9\u6CD5\u4E0A",
          evidence: "@Async + @Transactional",
          why: "\u5F02\u6B65\u7EBF\u7A0B\u4E0D\u4F1A\u7EE7\u627F\u8C03\u7528\u65B9\u4E8B\u52A1\u4E0A\u4E0B\u6587\uFF0C\u4E14\u4EE3\u7406\u987A\u5E8F\u4E0D\u5F53\u6216\u5F02\u5E38\u88AB\u5F02\u6B65\u6267\u884C\u5668\u541E\u6389\u65F6\u5BB9\u6613\u51FA\u73B0\u90E8\u5206\u63D0\u4EA4\u4E0E\u72B6\u6001\u4E0D\u4E00\u81F4\u3002",
          remediation: "\u5C06\u4E8B\u52A1\u903B\u8F91\u6536\u655B\u5728\u88AB\u5F02\u6B65\u65B9\u6CD5\u8C03\u7528\u7684\u72EC\u7ACB\u540C\u6B65 Service \u4E2D\uFF0C\u5E76\u5728\u4E8B\u52A1\u63D0\u4EA4\u540E\u901A\u8FC7 @TransactionalEventListener(AFTER_COMMIT) \u89E6\u53D1\u5F02\u6B65\u4EFB\u52A1\u3002",
          verifyCmd: 'grep -rnE -A2 "@Async" src/main/java | grep "@Transactional"',
          relatedTopicId: "spring"
        });
      }
    }
    const sysOutRe = /\bSystem\s*\.\s*(?:out|err)\s*\.\s*print(?:ln|f)?\s*\(|\.printStackTrace\s*\(\s*\)/g;
    let som;
    let sysOutHit = 0;
    while ((som = sysOutRe.exec(cleaned)) !== null) {
      sysOutHit++;
      if (sysOutHit === 1) {
        findings.push({
          nodeId: "java",
          ruleId: "java-system-out-printStackTrace",
          severity: "info",
          group: "\u5F02\u5E38\u5904\u7406\u4E0E\u89C2\u6D4B",
          location: loc(lineNumberAt(cleaned, som.index)),
          title: "\u751F\u4EA7\u4EE3\u7801\u4E2D\u5B58\u5728 System.out/err \u6216 printStackTrace()",
          evidence: som[0].trim(),
          why: "\u7ED5\u8FC7 SLF4J/Logback \u65E5\u5FD7\u6846\u67B6\u4F1A\u4E22\u5931 TraceId\u3001\u65E5\u5FD7\u7EA7\u522B\u4E0E\u5F02\u6B65\u5237\u76D8\u4FDD\u62A4\uFF0C\u4E14\u540C\u6B65\u9501\u53EF\u80FD\u62D6\u6162\u9AD8\u5E76\u53D1\u8BF7\u6C42\u3002",
          remediation: '\u7EDF\u4E00\u66FF\u6362\u4E3A SLF4J Logger\uFF08\u5982 log.error("...", ex)\uFF09\u4EE5\u4FBF\u63A5\u5165\u7ED3\u6784\u5316\u65E5\u5FD7\u68C0\u7D22\u4E0E\u544A\u8B66\u3002',
          verifyCmd: 'grep -rnE "System\\.(out|err)\\.print|\\.printStackTrace\\(" src/main/java',
          relatedTopicId: "obs"
        });
      }
    }
    const psMatch = cleaned.match(/\.parallelStream\s*\(/);
    if (psMatch && /(?:Repository|RestTemplate|WebClient|JdbcTemplate|Thread\.sleep|Mapper\.)/.test(cleaned)) {
      findings.push({
        nodeId: "java",
        ruleId: "java-parallel-stream-io",
        severity: "warn",
        group: "\u5E76\u53D1\u4E0E\u7EBF\u7A0B\u6C60",
        location: loc(lineNumberAt(cleaned, psMatch.index ?? 0)),
        title: "parallelStream() \u6240\u5728\u7C7B\u540C\u65F6\u5B58\u5728\u963B\u585E I/O \u6216\u7761\u7720\u8C03\u7528",
        evidence: ".parallelStream() + I/O/DB \u5F15\u7528",
        why: "parallelStream \u5171\u7528\u5168\u5C40 ForkJoinPool.commonPool()\uFF0C\u5728\u5176\u4E2D\u6267\u884C\u963B\u585E DB/HTTP \u8C03\u7528\u4F1A\u62D6\u57AE\u5168\u8FDB\u7A0B\u5E76\u884C\u4EFB\u52A1\u3002",
        remediation: "\u5C06\u963B\u585E I/O \u63D0\u4EA4\u5230\u72EC\u7ACB\u6709\u754C\u4E1A\u52A1\u7EBF\u7A0B\u6C60\u6216\u865A\u62DF\u7EBF\u7A0B\u6267\u884C\u5668\uFF0C\u4EC5\u5728\u7EAF CPU \u5BC6\u96C6\u4E14\u65E0\u5171\u4EAB\u72B6\u6001\u65F6\u4F7F\u7528 parallelStream\u3002",
        verifyCmd: 'grep -rn "parallelStream" src/main/java',
        relatedTopicId: "threadpool"
      });
    }
  }
  const counts = {
    critical: findings.filter((f) => f.severity === "critical").length,
    warn: findings.filter((f) => f.severity === "warn").length,
    info: findings.filter((f) => f.severity === "info").length
  };
  const triggered = new Set(findings.map((f) => f.ruleId)).size;
  return {
    fileCount: chunks.length,
    lineCount: totalLines,
    findings,
    counts,
    passedRuleCount: Math.max(0, JAVA_TOTAL_RULES - triggered),
    totalRuleCount: JAVA_TOTAL_RULES,
    facts: {
      fileCount: chunks.length,
      txSelfCallCount,
      restTemplateNoTimeoutCount,
      unboundedPoolCount,
      unsafeDateFormatCount
    },
    notices: []
  };
}
function buildJavaNodeSummary(res) {
  const hasError = res.notices.some((n) => n.level === "error");
  const status = res.fileCount === 0 && !hasError ? "idle" : hasError ? "error" : res.counts.critical > 0 || res.counts.warn > 0 ? "risk" : "pass";
  return {
    nodeId: "java",
    status,
    counts: res.counts,
    passedRuleCount: res.passedRuleCount,
    totalRuleCount: res.totalRuleCount,
    headline: status === "idle" ? "\u5F85\u8F7D\u5165 Java \u6E90\u7801" : hasError ? res.notices[0]?.message ?? "Java \u89E3\u6790\u5931\u8D25" : `${res.fileCount} \u6587\u4EF6 \xB7 ${res.lineCount} \u884C \xB7 \u65E0\u8D85\u65F6 ${res.facts?.restTemplateNoTimeoutCount ?? 0} \xB7 \u65E0\u754C\u6C60 ${res.facts?.unboundedPoolCount ?? 0}`,
    findings: res.findings.map((f) => ({
      ruleId: f.ruleId,
      severity: f.severity,
      group: f.group,
      location: f.location,
      title: f.title
    })),
    hasError
  };
}
function buildJavaMarkdownReport(res) {
  const lines = [
    "# Dancing Java \xB7 Java \u6E90\u7801\u9759\u6001\u4F53\u68C0\u62A5\u544A",
    "",
    `- \u626B\u63CF\u6587\u4EF6\uFF1A${res.fileCount} \u4E2A\uFF08${res.lineCount} \u884C\uFF09`,
    `- \u98CE\u9669\u5408\u8BA1\uFF1A\u4E25\u91CD ${res.counts.critical} \xB7 \u9AD8\u5371 ${res.counts.warn} \xB7 \u5EFA\u8BAE ${res.counts.info}`,
    `- \u89C4\u5219\u901A\u8FC7\uFF1A${res.passedRuleCount}/${res.totalRuleCount}`,
    "",
    "> \u8BDA\u5B9E\u58F0\u660E\uFF1A\u672C\u5F15\u64CE\u4E3A\u7EAF\u524D\u7AEF\u8BCD\u6CD5/\u7ED3\u6784\u542F\u53D1\u5F0F\u626B\u63CF\uFF0C\u4E0D\u66FF\u4EE3\u5B8C\u6574 javac \u7C7B\u578B\u89E3\u6790\u6216 SpotBugs / ErrorProne / PMD \u6570\u636E\u6D41\u5206\u6790\u3002",
    ""
  ];
  if (res.findings.length === 0) {
    lines.push("\u672A\u547D\u4E2D\u98CE\u9669\u89C4\u5219\u3002");
  } else {
    for (const f of res.findings) {
      const sev = f.severity === "critical" ? "\u4E25\u91CD" : f.severity === "warn" ? "\u9AD8\u5371" : "\u5EFA\u8BAE";
      lines.push(
        `### [${sev}] ${f.title}`,
        `- \u89C4\u5219\uFF1A\`${f.ruleId}\` \xB7 \u4F4D\u7F6E\uFF1A${f.location}`,
        `- \u8BC1\u636E\uFF1A\`${f.evidence}\``,
        `- \u539F\u56E0\uFF1A${f.why}`,
        `- \u5EFA\u8BAE\uFF1A${f.remediation}`,
        `- \u6838\u9A8C\uFF1A\`${f.verifyCmd}\``,
        ""
      );
    }
  }
  return lines.join("\n");
}

// src/lib/jstackAnalyzer.ts
var MAX_JSTACK_BYTES = 512 * 1024;
function extractPoolPrefix(name) {
  const cleaned = name.replace(/-\d+(?:-\d+)*$/, "").replace(/\s+#\d+$/, "").replace(/-\d+-thread-\d+$/, "").trim();
  return cleaned || name;
}
function emptyStateCounts() {
  return {
    RUNNABLE: 0,
    BLOCKED: 0,
    WAITING: 0,
    TIMED_WAITING: 0,
    NEW: 0,
    TERMINATED: 0,
    UNKNOWN: 0
  };
}
function parseFooterDeadlocks(text) {
  const idx = text.search(/Found\s+(?:\d+|one)\s+Java-level deadlock/i);
  if (idx < 0) return [];
  const section = text.slice(idx);
  const names = [];
  for (const line of section.split("\n")) {
    const m = line.match(/^"([^"]+)":\s*$/);
    if (m && !names.includes(m[1])) names.push(m[1]);
  }
  if (names.length < 2) return [];
  return [
    {
      source: "jvm-footer",
      threads: names,
      description: `JVM \u660E\u786E\u62A5\u544A\u6B7B\u9501\u73AF\u6D89\u53CA\uFF1A${names.join(" \u2194 ")}`
    }
  ];
}
function detectWaitGraphCycles(threads, lockOwnerMap) {
  const waitMap = /* @__PURE__ */ new Map();
  for (const t of threads) {
    if (!t.waitingLockId) continue;
    const owner = lockOwnerMap.get(t.waitingLockId);
    if (owner && owner.name !== t.name) {
      waitMap.set(t.name, owner.name);
    }
  }
  const visited = /* @__PURE__ */ new Set();
  const cycles = [];
  const seenKeys = /* @__PURE__ */ new Set();
  for (const start of waitMap.keys()) {
    if (visited.has(start)) continue;
    const path2 = [];
    const pathIdx = /* @__PURE__ */ new Map();
    let curr = start;
    while (curr && !visited.has(curr)) {
      if (pathIdx.has(curr)) {
        const cycle = path2.slice(pathIdx.get(curr));
        const key = [...cycle].sort().join("|");
        if (!seenKeys.has(key) && cycle.length >= 2) {
          seenKeys.add(key);
          cycles.push({
            source: "wait-graph",
            threads: cycle,
            description: `\u7B49\u5F85\u56FE\u68C0\u6D4B\u5230\u9501\u73AF\uFF1A${cycle.join(" \u2192 ")} \u2192 ${cycle[0]}`
          });
        }
        break;
      }
      pathIdx.set(curr, path2.length);
      path2.push(curr);
      curr = waitMap.get(curr);
    }
    for (const p of path2) visited.add(p);
  }
  return cycles;
}
function analyzeJstack(rawInput) {
  const notices = [];
  const stateCounts = emptyStateCounts();
  if (!rawInput.trim()) {
    return {
      totalThreads: 0,
      stateCounts,
      deadlocks: [],
      lockHotspots: [],
      poolClusters: [],
      duplicateStacks: [],
      findings: [],
      notices: [],
      suggestedArthas: [],
      counts: { critical: 0, warn: 0, info: 0 }
    };
  }
  const byteLen = new TextEncoder().encode(rawInput).length;
  if (byteLen > MAX_JSTACK_BYTES) {
    notices.push({
      level: "error",
      message: `\u7EBF\u7A0B\u6808\u4F53\u79EF ${Math.round(byteLen / 1024)}KB \u8D85\u8FC7 ${Math.round(MAX_JSTACK_BYTES / 1024)}KB \u4E0A\u9650\uFF0C\u8BF7\u622A\u53D6\u5355\u6B21\u5FEB\u7167\u7C98\u8D34\u3002`
    });
    return {
      totalThreads: 0,
      stateCounts,
      deadlocks: [],
      lockHotspots: [],
      poolClusters: [],
      duplicateStacks: [],
      findings: [],
      notices,
      suggestedArthas: [],
      counts: { critical: 0, warn: 0, info: 0 }
    };
  }
  const lines = rawInput.replace(/\r\n/g, "\n").split("\n");
  const threads = [];
  let current = null;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (/^Found\s+(?:\d+|one)\s+Java-level deadlock/i.test(line.trim())) {
      break;
    }
    const headerMatch = line.match(/^"([^"]+)"(?:\s+#\d+)?(?:\s+\[\d+\])?.*$/);
    if (headerMatch && !line.trim().endsWith(":")) {
      const tidMatch = line.match(/\btid=(\S+)/);
      const nidMatch = line.match(/\bnid=(\S+)/);
      current = {
        name: headerMatch[1],
        tid: tidMatch?.[1] ?? null,
        nid: nidMatch?.[1] ?? null,
        state: "UNKNOWN",
        stateDetail: "",
        daemon: /\bdaemon\b/.test(line),
        frames: [],
        lockedIds: [],
        lockedClasses: {},
        waitingLockId: null,
        waitingLockClass: null,
        parkingId: null,
        parkingClass: null,
        line: i + 1,
        poolPrefix: extractPoolPrefix(headerMatch[1])
      };
      threads.push(current);
      continue;
    }
    if (!current) continue;
    const stateMatch = line.match(/java\.lang\.Thread\.State:\s*([A-Z_]+)(?:\s*\(([^)]*)\))?/);
    if (stateMatch) {
      const s = stateMatch[1];
      current.state = s in stateCounts ? s : "UNKNOWN";
      current.stateDetail = stateMatch[2] ?? "";
      continue;
    }
    const frameMatch = line.match(/^\s*at\s+(.+)$/);
    if (frameMatch) {
      current.frames.push(frameMatch[1].trim());
      continue;
    }
    const lockedMatch = line.match(/-\s*locked\s+<([^>]+)>\s*\(a\s+([^)]+)\)/);
    if (lockedMatch) {
      current.lockedIds.push(lockedMatch[1]);
      current.lockedClasses[lockedMatch[1]] = lockedMatch[2];
      continue;
    }
    const waitMatch = line.match(/-\s*waiting to lock\s+<([^>]+)>\s*\(a\s+([^)]+)\)/);
    if (waitMatch) {
      current.waitingLockId = waitMatch[1];
      current.waitingLockClass = waitMatch[2];
      continue;
    }
    const parkMatch = line.match(/-\s*parking to wait for\s+<([^>]+)>\s*\(a\s+([^)]+)\)/);
    if (parkMatch) {
      current.parkingId = parkMatch[1];
      current.parkingClass = parkMatch[2];
    }
  }
  if (threads.length === 0) {
    notices.push({
      level: "warn",
      message: '\u672A\u8BC6\u522B\u5230 HotSpot \u7EBF\u7A0B\u5934\uFF08\u5F62\u5982 "http-nio-8080-exec-1" #31 ...\uFF09\u3002\u8BF7\u7C98\u8D34 jstack -l <pid> \u6216 jcmd <pid> Thread.print \u8F93\u51FA\u3002'
    });
  }
  const lockOwnerMap = /* @__PURE__ */ new Map();
  const waitersByLock = /* @__PURE__ */ new Map();
  const poolMap = /* @__PURE__ */ new Map();
  const stackMap = /* @__PURE__ */ new Map();
  for (const t of threads) {
    stateCounts[t.state]++;
    for (const lid of t.lockedIds) {
      lockOwnerMap.set(lid, t);
    }
    if (t.waitingLockId) {
      const existing = waitersByLock.get(t.waitingLockId) ?? {
        lockClass: t.waitingLockClass ?? "java.lang.Object",
        waiters: []
      };
      existing.waiters.push(t.name);
      waitersByLock.set(t.waitingLockId, existing);
    }
    const pool = poolMap.get(t.poolPrefix) ?? {
      prefix: t.poolPrefix,
      count: 0,
      runnable: 0,
      blocked: 0,
      waiting: 0
    };
    pool.count++;
    if (t.state === "RUNNABLE") pool.runnable++;
    else if (t.state === "BLOCKED") pool.blocked++;
    else if (t.state === "WAITING" || t.state === "TIMED_WAITING") pool.waiting++;
    poolMap.set(t.poolPrefix, pool);
    if (t.frames.length > 0) {
      const topFrames = t.frames.slice(0, 4);
      const sig = `${t.state}|${topFrames.join(" <- ")}`;
      const existingStack = stackMap.get(sig) ?? {
        signature: sig,
        topFrames,
        count: 0,
        state: t.state,
        sampleThreads: []
      };
      existingStack.count++;
      if (existingStack.sampleThreads.length < 3) {
        existingStack.sampleThreads.push(t.name);
      }
      stackMap.set(sig, existingStack);
    }
  }
  const lockHotspots = Array.from(waitersByLock.entries()).map(([lockId, info]) => {
    const owner = lockOwnerMap.get(lockId) ?? null;
    return {
      lockId,
      lockClass: info.lockClass,
      ownerName: owner?.name ?? null,
      ownerNid: owner?.nid ?? null,
      waiters: info.waiters
    };
  }).sort((a, b) => b.waiters.length - a.waiters.length);
  const footerDeadlocks = parseFooterDeadlocks(rawInput);
  const graphDeadlocks = footerDeadlocks.length === 0 ? detectWaitGraphCycles(threads, lockOwnerMap) : [];
  const deadlocks = [...footerDeadlocks, ...graphDeadlocks];
  const poolClusters = Array.from(poolMap.values()).sort((a, b) => b.count - a.count);
  const duplicateStacks = Array.from(stackMap.values()).filter((s) => s.count >= 2).sort((a, b) => b.count - a.count);
  const findings = [];
  const suggestedArthas = /* @__PURE__ */ new Set();
  for (const dl of deadlocks) {
    findings.push({
      ruleId: "deadlock-cycle",
      severity: "critical",
      group: "\u6B7B\u9501",
      title: `\u68C0\u6D4B\u5230\u7EBF\u7A0B\u6B7B\u9501\u73AF\uFF08\u6D89\u53CA ${dl.threads.length} \u6761\u7EBF\u7A0B\uFF09`,
      evidence: dl.description,
      why: "\u7EBF\u7A0B\u4E92\u6301\u5BF9\u65B9\u7B49\u5F85\u7684\u76D1\u63A7\u5668\u9501\uFF0C\u5728\u6CA1\u6709\u91CD\u542F\u6216\u6253\u65AD\u7684\u60C5\u51B5\u4E0B\u6C38\u4E0D\u4F1A\u81EA\u884C\u6062\u590D\uFF0C\u76F8\u5173\u4E1A\u52A1\u8BF7\u6C42\u4F1A\u6C38\u4E45\u6302\u8D77\u3002",
      arthasCmd: "thread -b",
      relatedTopicId: "sync"
    });
    suggestedArthas.add("thread -b");
  }
  for (const hs of lockHotspots) {
    if (hs.waiters.length >= 2) {
      findings.push({
        ruleId: "lock-contention",
        severity: hs.waiters.length >= 4 ? "critical" : "warn",
        group: "\u9501\u7ADE\u4E89",
        title: `\u9501 <${hs.lockId}>\uFF08${hs.lockClass}\uFF09\u5806\u79EF ${hs.waiters.length} \u6761\u7B49\u5F85\u7EBF\u7A0B`,
        evidence: `\u6301\u6709\u8005\uFF1A${hs.ownerName ?? "\u672A\u5728\u5F53\u524D\u5FEB\u7167\u6355\u83B7"}${hs.ownerNid ? ` (nid=${hs.ownerNid})` : ""}`,
        why: "\u540C\u6B65\u5757\u5185\u82E5\u6267\u884C\u8FDC\u7A0B RPC\u3001\u6570\u636E\u5E93\u67E5\u8BE2\u6216\u78C1\u76D8 I/O\uFF0C\u4F1A\u628A\u5E76\u53D1\u8BF7\u6C42\u4E32\u884C\u5316\uFF0C\u77AC\u95F4\u6253\u6EE1\u4E0A\u6E38\u5DE5\u4F5C\u7EBF\u7A0B\u6C60\u3002",
        arthasCmd: hs.ownerName ? `thread -b
# \u5982\u65E0\u6B7B\u9501\uFF0C\u8FDB\u4E00\u6B65\u67E5\u770B\u6301\u9501\u70ED\u70B9\uFF1A
thread -n 3 -i 1000` : "thread -b",
        relatedTopicId: "aqs"
      });
      suggestedArthas.add("thread -b");
      suggestedArthas.add("thread --state BLOCKED");
    }
  }
  const regexRunnable = threads.filter(
    (t) => t.state === "RUNNABLE" && t.frames.some((f) => f.includes("java.util.regex.Pattern"))
  );
  if (regexRunnable.length >= 1) {
    findings.push({
      ruleId: "regex-redos",
      severity: regexRunnable.length >= 2 ? "critical" : "warn",
      group: "CPU / \u70ED\u70B9",
      title: `\u53D1\u73B0 ${regexRunnable.length} \u6761 RUNNABLE \u7EBF\u7A0B\u505C\u7559\u5728\u6B63\u5219\u5F15\u64CE\uFF08\u7591\u4F3C ReDoS \u56DE\u6EAF\uFF09`,
      evidence: `\u6837\u672C\u7EBF\u7A0B\uFF1A${regexRunnable.slice(0, 3).map((t) => t.name).join(", ")}`,
      why: "\u5305\u542B\u5D4C\u5957\u91CF\u8BCD\u6216\u91CD\u53E0\u5206\u652F\u7684 Java \u6B63\u5219\u5728\u6076\u610F\u6216\u8D85\u957F\u8F93\u5165\u4E0B\u4F1A\u89E6\u53D1\u6307\u6570\u7EA7\u56DE\u6EAF\uFF0C\u5355\u6761\u8BF7\u6C42\u5373\u53EF\u6253\u6EE1\u5355\u6838 CPU\u3002",
      arthasCmd: "thread -n 5 -i 2000\n# \u91C7\u6837\u706B\u7130\u56FE\u5B9A\u4F4D\u8C03\u7528\u65B9\uFF1A\nprofiler start --event cpu --duration 15",
      relatedTopicId: "obs"
    });
    suggestedArthas.add("thread -n 5 -i 2000");
    suggestedArthas.add("profiler start --event cpu --duration 15");
  }
  for (const ds of duplicateStacks) {
    const isIdleWait = (ds.state === "WAITING" || ds.state === "TIMED_WAITING") && ds.topFrames.some((f) => f.includes("Unsafe.park") || f.includes("Object.wait"));
    if (!isIdleWait && ds.count >= 3) {
      findings.push({
        ruleId: "duplicate-hot-stack",
        severity: ds.state === "RUNNABLE" ? "warn" : "info",
        group: "\u91CD\u590D\u6808",
        title: `${ds.count} \u6761 ${ds.state} \u7EBF\u7A0B\u5361\u5728\u5B8C\u5168\u76F8\u540C\u7684\u9876\u5C42\u6808\u5E27`,
        evidence: ds.topFrames[0] ?? "",
        why: "\u5927\u91CF\u975E\u7A7A\u95F2\u7EBF\u7A0B\u505C\u5728\u540C\u4E00\u8C03\u7528\u70B9\uFF0C\u901A\u5E38\u610F\u5473\u7740\u5171\u4EAB\u8D44\u6E90\u74F6\u9888\uFF08\u4E0B\u6E38\u63A5\u53E3\u8D85\u65F6\u3001\u8FDE\u63A5\u6C60\u8017\u5C3D\u3001\u540C\u4E00\u628A\u9501\u6216\u70ED\u5FAA\u73AF\uFF09\u3002",
        arthasCmd: `thread --state ${ds.state}`,
        relatedTopicId: "threadpool"
      });
      suggestedArthas.add(`thread --state ${ds.state}`);
    }
  }
  const blockedRatio = threads.length > 0 ? stateCounts.BLOCKED / threads.length : 0;
  if (stateCounts.BLOCKED >= 3 && blockedRatio >= 0.25 && deadlocks.length === 0) {
    findings.push({
      ruleId: "high-blocked-ratio",
      severity: "warn",
      group: "\u7EBF\u7A0B\u6C60",
      title: `BLOCKED \u7EBF\u7A0B\u5360\u6BD4\u8FBE ${Math.round(blockedRatio * 100)}%\uFF08${stateCounts.BLOCKED}/${threads.length}\uFF09`,
      evidence: `RUNNABLE=${stateCounts.RUNNABLE}, WAITING=${stateCounts.WAITING}, TIMED_WAITING=${stateCounts.TIMED_WAITING}`,
      why: "\u8D85\u8FC7\u56DB\u5206\u4E4B\u4E00\u7EBF\u7A0B\u5904\u4E8E\u5BF9\u8C61\u76D1\u63A7\u5668\u963B\u585E\u6001\uFF0C\u670D\u52A1\u541E\u5410\u5DF2\u53D7\u9501\u7C92\u5EA6\u9650\u5236\u3002",
      arthasCmd: "thread --state BLOCKED",
      relatedTopicId: "threadpool"
    });
  }
  if (suggestedArthas.size === 0 && threads.length > 0) {
    suggestedArthas.add("thread -n 3 -i 1000");
  }
  const sevOrder = { critical: 0, warn: 1, info: 2 };
  findings.sort((a, b) => sevOrder[a.severity] - sevOrder[b.severity]);
  return {
    totalThreads: threads.length,
    stateCounts,
    deadlocks,
    lockHotspots,
    poolClusters,
    duplicateStacks,
    findings,
    notices,
    suggestedArthas: Array.from(suggestedArthas),
    counts: {
      critical: findings.filter((f) => f.severity === "critical").length,
      warn: findings.filter((f) => f.severity === "warn").length,
      info: findings.filter((f) => f.severity === "info").length
    }
  };
}
function buildJstackMarkdownReport(result) {
  const lines = [
    "# jstack \u7EBF\u7A0B\u6808\u4E0E\u963B\u585E\u5206\u6790\u5355",
    "",
    `- \u603B\u7EBF\u7A0B\u6570\uFF1A${result.totalThreads}`,
    `- \u72B6\u6001\u5206\u5E03\uFF1ARUNNABLE ${result.stateCounts.RUNNABLE} \xB7 BLOCKED ${result.stateCounts.BLOCKED} \xB7 WAITING ${result.stateCounts.WAITING} \xB7 TIMED_WAITING ${result.stateCounts.TIMED_WAITING}`,
    `- \u6B7B\u9501\u73AF\uFF1A${result.deadlocks.length}`,
    `- \u9501\u7ADE\u4E89\u70ED\u70B9\uFF1A${result.lockHotspots.filter((h) => h.waiters.length >= 2).length}`,
    ""
  ];
  if (result.findings.length === 0) {
    lines.push("> \u5F53\u524D\u7EBF\u7A0B\u6808\u5FEB\u7167\u672A\u53D1\u73B0\u6B7B\u9501\u3001\u4E25\u91CD\u9501\u5806\u79EF\u6216\u5DF2\u77E5\u70ED\u70B9\u53CD\u6A21\u5F0F\u3002");
    return lines.join("\n");
  }
  lines.push("## \u547D\u4E2D\u98CE\u9669\u9879", "");
  for (const f of result.findings) {
    const label = f.severity === "critical" ? "\u4E25\u91CD" : f.severity === "warn" ? "\u9AD8\u5371" : "\u5EFA\u8BAE";
    lines.push(
      `### [${label}] ${f.title}`,
      `- \u8BC1\u636E\uFF1A\`${f.evidence}\``,
      `- \u539F\u56E0\uFF1A${f.why}`,
      "",
      "```bash",
      f.arthasCmd,
      "```",
      ""
    );
  }
  return lines.join("\n");
}

// src/lib/jvmFlagsAnalyzer.ts
var MAX_JVM_BYTES = 64 * 1024;
var JVM_TOTAL_RULES = 10;
function parseSizeToMi(val) {
  const m = val.trim().match(/^(\d+(?:\.\d+)?)([kKmMgG]?)$/);
  if (!m) return null;
  const num = Number(m[1]);
  const unit = m[2].toLowerCase();
  if (unit === "g") return Math.round(num * 1024);
  if (unit === "k") return Math.round(num / 1024);
  if (unit === "m") return Math.round(num);
  return Math.round(num / (1024 * 1024));
}
function tokenizeJvmInput(raw) {
  const cleaned = raw.replace(/^(?:export\s+)?(?:JAVA_OPTS|JAVA_TOOL_OPTIONS|JVM_OPTS|JDK_JAVA_OPTIONS)\s*=\s*/i, "").replace(/^["']|["']$/g, "").replace(/\\\r?\n/g, " ");
  const tokens = [];
  const re = /"([^"]*)"|'([^']*)'|(\S+)/g;
  let match;
  while ((match = re.exec(cleaned)) !== null) {
    const tok = (match[1] ?? match[2] ?? match[3] ?? "").trim();
    if (tok && tok !== ",") tokens.push(tok);
  }
  return tokens;
}
function analyzeJvmFlags(raw) {
  const trimmed = raw.trim();
  if (!trimmed) {
    return {
      tokenCount: 0,
      flagCount: 0,
      detectedCollector: "Unknown",
      detectedJdkTarget: null,
      findings: [],
      counts: { critical: 0, warn: 0, info: 0 },
      passedRuleCount: 0,
      totalRuleCount: JVM_TOTAL_RULES,
      facts: null,
      notices: []
    };
  }
  if (trimmed.length > MAX_JVM_BYTES) {
    return {
      tokenCount: 0,
      flagCount: 0,
      detectedCollector: "Unknown",
      detectedJdkTarget: null,
      findings: [],
      counts: { critical: 0, warn: 0, info: 0 },
      passedRuleCount: 0,
      totalRuleCount: JVM_TOTAL_RULES,
      facts: null,
      notices: [{ level: "error", message: `JVM \u53C2\u6570\u6587\u672C\u8D85\u8FC7 ${Math.round(MAX_JVM_BYTES / 1024)}KB \u4E0A\u9650\u3002` }]
    };
  }
  const tokens = tokenizeJvmInput(trimmed);
  const flags = tokens.filter((t) => t.startsWith("-"));
  if (flags.length === 0) {
    return {
      tokenCount: tokens.length,
      flagCount: 0,
      detectedCollector: "Unknown",
      detectedJdkTarget: null,
      findings: [],
      counts: { critical: 0, warn: 0, info: 0 },
      passedRuleCount: 0,
      totalRuleCount: JVM_TOTAL_RULES,
      facts: null,
      notices: [{ level: "error", message: "\u672A\u68C0\u6D4B\u5230 JVM \u53C2\u6570\uFF08\u5982 -Xmx\u3001-XX:+UseG1GC\u3001-Xlog:gc*\uFF09\u3002" }]
    };
  }
  const joined = flags.join(" ");
  const findings = [];
  const collectors = [];
  if (flags.some((f) => f === "-XX:+UseG1GC")) collectors.push("G1");
  if (flags.some((f) => f === "-XX:+UseZGC")) collectors.push("ZGC");
  if (flags.some((f) => f === "-XX:+UseParallelGC" || f === "-XX:+UseParallelOldGC")) collectors.push("Parallel");
  if (flags.some((f) => f === "-XX:+UseConcMarkSweepGC")) collectors.push("CMS");
  if (flags.some((f) => f === "-XX:+UseSerialGC")) collectors.push("Serial");
  const collector = collectors.length === 1 ? collectors[0] : collectors.length > 1 ? collectors[0] : "Unknown";
  let xmxMi = null;
  let xmsMi = null;
  let maxRamPercentage = null;
  let directMemMi = null;
  for (const f of flags) {
    if (f.startsWith("-Xmx")) xmxMi = parseSizeToMi(f.slice(4));
    else if (f.startsWith("-Xms")) xmsMi = parseSizeToMi(f.slice(4));
    else if (/^-XX:MaxRAMPercentage=/i.test(f)) {
      const v = Number(f.split("=")[1]);
      if (Number.isFinite(v)) maxRamPercentage = v;
    } else if (/^-XX:MaxDirectMemorySize=/i.test(f)) {
      directMemMi = parseSizeToMi(f.split("=")[1]);
    }
  }
  const hasHeapDump = flags.some((f) => f === "-XX:+HeapDumpOnOutOfMemoryError");
  const hasExitOnOom = flags.some((f) => f === "-XX:+ExitOnOutOfMemoryError" || f === "-XX:+CrashOnOutOfMemoryError");
  const hasUnifiedGcLog = flags.some((f) => f.startsWith("-Xlog:gc"));
  const hasLegacyGcLog = flags.some((f) => /^-XX:\+PrintGC(?:Details|DateStamps|TimeStamps)?$/i.test(f));
  const hasGcLog = hasUnifiedGcLog || hasLegacyGcLog;
  const hasJdwp = flags.some((f) => f.includes("jdwp"));
  const hasUnauthJmx = flags.some((f) => f.includes("com.sun.management.jmxremote.port=")) && flags.some((f) => f.toLowerCase().includes("jmxremote.authenticate=false"));
  const usesJdk8OnlyFlags = hasLegacyGcLog || flags.some((f) => /^-XX:(?:Max)?PermSize=/i.test(f)) || flags.some((f) => f === "-XX:+UseConcMarkSweepGC" || f === "-XX:+UseParNewGC" || f === "-XX:+AggressiveOpts");
  const detectedJdkTarget = hasUnifiedGcLog || collectors.includes("ZGC") ? 17 : usesJdk8OnlyFlags ? 8 : null;
  if (collectors.length > 1) {
    findings.push({
      nodeId: "jvm",
      ruleId: "jvm-conflicting-collectors",
      severity: "critical",
      group: "GC \u9009\u9879\u51B2\u7A81",
      location: "JAVA_OPTS",
      title: `\u540C\u65F6\u6307\u5B9A\u4E86\u591A\u4E2A\u51B2\u7A81\u7684\u5783\u573E\u56DE\u6536\u5668\uFF1A${collectors.join(" / ")}`,
      evidence: collectors.join(", "),
      why: "HotSpot \u542F\u52A8\u65F6\u4F1A\u76F4\u63A5\u62A5\u9519 Conflicting collector combinations \u5E76\u62D2\u7EDD\u542F\u52A8\u5BB9\u5668\uFF0C\u5BFC\u81F4\u53D1\u5E03 CrashLoopBackOff\u3002",
      remediation: "\u4EC5\u4FDD\u7559\u4E00\u4E2A\u56DE\u6536\u5668\u53C2\u6570\uFF08JDK 17/21 \u901A\u7528\u63A8\u8350 -XX:+UseG1GC \u6216\u4F4E\u5EF6\u8FDF\u573A\u666F -XX:+UseZGC\uFF09\u3002",
      verifyCmd: 'java -XX:+PrintFlagsFinal -version | grep -E "Use(G1|Z|Parallel|Serial)GC"',
      relatedTopicId: "jvm"
    });
  }
  const deprecatedMatches = [];
  if (flags.some((f) => f === "-XX:+UseConcMarkSweepGC" || f === "-XX:+UseParNewGC")) deprecatedMatches.push("CMS/ParNew\uFF08JDK 14 \u79FB\u9664\uFF09");
  if (flags.some((f) => /^-XX:(?:Max)?PermSize=/i.test(f))) deprecatedMatches.push("PermSize\uFF08JDK 8 \u8D77\u5FFD\u7565\uFF0C\u5E94\u6539\u7528 MetaspaceSize\uFF09");
  if (flags.some((f) => f === "-XX:+AggressiveOpts")) deprecatedMatches.push("AggressiveOpts\uFF08JDK 12 \u79FB\u9664\uFF09");
  if (flags.some((f) => f === "-XX:+UseBiasedLocking")) deprecatedMatches.push("UseBiasedLocking\uFF08JDK 15 \u5E9F\u5F03\uFF09");
  if (deprecatedMatches.length > 0) {
    findings.push({
      nodeId: "jvm",
      ruleId: "jvm-removed-flags",
      severity: "critical",
      group: "JDK \u5347\u7EA7\u517C\u5BB9",
      location: "JAVA_OPTS",
      title: `\u5B58\u5728\u5DF2\u5E9F\u5F03\u6216\u65B0\u7248\u672C\u79FB\u9664\u7684 JVM \u53C2\u6570\uFF08${deprecatedMatches.length} \u7C7B\uFF09`,
      evidence: deprecatedMatches.join(" \xB7 "),
      why: "\u4ECE JDK 8 \u5347\u8FC1\u5230 17/21 \u65F6\uFF0C\u79FB\u9664\u53C2\u6570\u4F1A\u5BFC\u81F4 VM \u76F4\u63A5\u9000\u51FA\uFF08Unrecognized VM option\uFF09\uFF0C\u5373\u4F7F\u5FFD\u7565\u53C2\u6570\u4E5F\u4F1A\u8BEF\u5BFC\u8C03\u4F18\u9884\u671F\u3002",
      remediation: "\u5220\u9664 CMS/ParNew/PermSize/AggressiveOpts\uFF0C\u6539\u7528 -XX:+UseG1GC \u4E0E -XX:MaxMetaspaceSize\u3002",
      verifyCmd: "java -XX:+IgnoreUnrecognizedVMOptions -version",
      relatedTopicId: "javamodern"
    });
  }
  if (hasJdwp) {
    findings.push({
      nodeId: "jvm",
      ruleId: "jvm-jdwp-exposed",
      severity: "critical",
      group: "\u5B89\u5168\u4E0E\u51ED\u636E",
      location: "-agentlib:jdwp",
      title: "\u751F\u4EA7\u53C2\u6570\u5F00\u542F\u4E86 JDWP \u8FDC\u7A0B\u8C03\u8BD5\u7AEF\u53E3",
      evidence: flags.find((f) => f.includes("jdwp")) ?? "-agentlib:jdwp",
      why: "JDWP \u534F\u8BAE\u6CA1\u6709\u4EFB\u4F55\u8EAB\u4EFD\u8BA4\u8BC1\uFF0C\u4E00\u65E6\u7F51\u7EDC\u53EF\u8FBE\u5373\u53EF\u76F4\u63A5\u6267\u884C\u4EFB\u610F\u5B57\u8282\u7801\u5B9E\u73B0 RCE\u3002",
      remediation: "\u7ACB\u5373\u79FB\u9664\u751F\u4EA7\u542F\u52A8\u547D\u4EE4\u4E2D\u7684 JDWP \u53C2\u6570\uFF0C\u6392\u969C\u4F18\u5148\u4F7F\u7528 Arthas\uFF08\u5185\u7F51/\u672C\u5730 attach\uFF09\u6216 JFR\u3002",
      verifyCmd: "ps aux | grep -i jdwp",
      relatedTopicId: "security"
    });
  }
  if (hasUnauthJmx) {
    findings.push({
      nodeId: "jvm",
      ruleId: "jvm-unauth-jmx",
      severity: "critical",
      group: "\u5B89\u5168\u4E0E\u51ED\u636E",
      location: "jmxremote",
      title: "JMX \u8FDC\u7A0B\u7AEF\u53E3\u5173\u95ED\u4E86\u8EAB\u4EFD\u8BA4\u8BC1\uFF08authenticate=false\uFF09",
      evidence: "com.sun.management.jmxremote.authenticate=false",
      why: "\u65E0\u8BA4\u8BC1 JMX \u66B4\u9732\u53EF\u88AB\u7528\u4E8E\u53CD\u5E8F\u5217\u5316\u653B\u51FB\u3001\u8BFB\u53D6\u654F\u611F MBean \u751A\u81F3\u89E6\u53D1\u4EFB\u610F\u65B9\u6CD5\u8C03\u7528\u3002",
      remediation: "\u751F\u4EA7\u73AF\u5883\u5173\u95ED\u8FDC\u7A0B JMX \u6539\u7528 Actuator/Prometheus Micrometer\uFF0C\u6216\u5F3A\u5236\u542F\u7528\u8BA4\u8BC1\u4E0E TLS\u3002",
      verifyCmd: "jcmd <pid> VM.flags",
      relatedTopicId: "security"
    });
  }
  if (maxRamPercentage != null && maxRamPercentage > 80) {
    findings.push({
      nodeId: "jvm",
      ruleId: "jvm-ram-pct-high",
      severity: "critical",
      group: "\u5BB9\u5668\u5185\u5B58",
      location: `-XX:MaxRAMPercentage=${maxRamPercentage}`,
      title: `MaxRAMPercentage (${maxRamPercentage}%) \u8FC7\u9AD8\uFF0C\u5806\u5916\u5185\u5B58\u4F59\u91CF\u4E0D\u8DB3`,
      evidence: `-XX:MaxRAMPercentage=${maxRamPercentage}`,
      why: "JVM \u9664\u5806\u5916\u8FD8\u9700\u6D88\u8017 Metaspace\u3001\u7EBF\u7A0B\u6808\u3001DirectBuffer\u3001CodeCache \u4E0E Native \u5206\u914D\uFF1B\u5728 K8s \u4E2D\u5806\u5360\u8D85 80% \u6781\u6613\u89E6\u53D1 cgroup OOMKilled (Exit 137)\u3002",
      remediation: "\u4E00\u822C\u5EFA\u8BAE\u5C06 MaxRAMPercentage \u63A7\u5236\u5728 65%\u201375%\uFF0C\u5E76\u6309\u5B9E\u4F8B\u5B9E\u6D4B RSS \u6821\u9A8C\u5806\u5916\u4F59\u91CF\u3002",
      verifyCmd: "jcmd <pid> VM.native_memory summary",
      relatedTopicId: "linuxoffheap"
    });
  } else if (xmxMi != null && xmsMi != null && xmxMi !== xmsMi) {
    findings.push({
      nodeId: "jvm",
      ruleId: "jvm-xms-xmx-unequal",
      severity: "info",
      group: "\u5185\u5B58\u7A33\u5B9A\u6027",
      location: `-Xms${xmsMi}m / -Xmx${xmxMi}m`,
      title: "Xms \u4E0E Xmx \u4E0D\u76F8\u7B49\uFF0C\u8FD0\u884C\u65F6\u53EF\u80FD\u53D1\u751F\u5806\u6269\u7F29\u5BB9\u6296\u52A8",
      evidence: `Xms=${xmsMi}Mi, Xmx=${xmxMi}Mi`,
      why: "\u5806\u5728\u6D41\u91CF\u6CE2\u5CF0\u6269\u5BB9\u671F\u95F4\u4F1A\u89E6\u53D1 OS \u7F3A\u9875\u4E2D\u65AD\u4E0E\u989D\u5916 GC \u505C\u987F\uFF1B\u56FA\u5B9A\u4E0A\u4E0B\u754C\u6709\u52A9\u4E8E\u964D\u4F4E\u9996\u6CE2\u7A81\u53D1\u6BDB\u523A\u3002",
      remediation: "\u5BB9\u5668\u573A\u666F\u4F18\u5148\u4F7F\u7528\u6210\u5BF9\u7684 -XX:InitialRAMPercentage \u4E0E -XX:MaxRAMPercentage\uFF08\u5982 70.0\uFF09\u3002",
      verifyCmd: "jcmd <pid> GC.heap_info",
      relatedTopicId: "jvm"
    });
  }
  if (hasLegacyGcLog && hasUnifiedGcLog) {
    findings.push({
      nodeId: "jvm",
      ruleId: "jvm-mixed-gc-log-flags",
      severity: "warn",
      group: "GC \u65E5\u5FD7",
      location: "-Xlog:gc / -XX:+PrintGCDetails",
      title: "\u6DF7\u7528\u4E86 JDK 8 PrintGCDetails \u4E0E JDK 9+ Unified Logging (-Xlog:gc)",
      evidence: "\u540C\u65F6\u51FA\u73B0 -Xlog:gc* \u4E0E -XX:+PrintGCDetails",
      why: "JDK 9 \u53CA\u4EE5\u4E0A\u5DF2\u79FB\u9664 PrintGCDetails\uFF0C\u6DF7\u7528\u4F1A\u5BFC\u81F4\u542F\u52A8\u62A5\u9519\uFF1BJDK 8 \u5219\u4E0D\u8BC6\u522B -Xlog \u8BED\u6CD5\u3002",
      remediation: "JDK 8 \u4FDD\u7559 PrintGCDetails + GCLogFileSize\uFF1BJDK 11/17/21 \u7EDF\u4E00\u4F7F\u7528 -Xlog:gc* \u5E76\u914D\u7F6E filecount/filesize \u6EDA\u52A8\u3002",
      verifyCmd: "java -Xlog:help",
      relatedTopicId: "jvm"
    });
  } else if (hasUnifiedGcLog && /file=/i.test(joined) && (!/filecount=/i.test(joined) || !/filesize=/i.test(joined))) {
    findings.push({
      nodeId: "jvm",
      ruleId: "jvm-gclog-unrotated",
      severity: "warn",
      group: "GC \u65E5\u5FD7",
      location: "-Xlog:gc",
      title: "GC \u65E5\u5FD7\u5199\u5165\u6587\u4EF6\u4F46\u672A\u914D\u7F6E filecount/filesize \u6EDA\u52A8\u7B56\u7565",
      evidence: flags.find((f) => f.startsWith("-Xlog:gc")) ?? "-Xlog:gc",
      why: "\u957F\u5468\u671F\u8FD0\u884C\u7684\u5B9E\u4F8B\u82E5\u4E0D\u9650\u5236 GC \u65E5\u5FD7\u603B\u91CF\uFF0C\u53EF\u80FD\u6491\u7206\u5BB9\u5668\u4E34\u65F6\u5B58\u50A8\uFF08ephemeral-storage\uFF09\u5E76\u89E6\u53D1 Pod \u9A71\u9010\u3002",
      remediation: "\u8FFD\u52A0 :filecount=5,filesize=20M\uFF08\u6216\u6302\u8F7D\u6EDA\u52A8\u65E5\u5FD7\u76EE\u5F55\uFF09\u3002",
      verifyCmd: "ls -lh /logs/gc*.log",
      relatedTopicId: "jvm"
    });
  } else if (!hasGcLog) {
    findings.push({
      nodeId: "jvm",
      ruleId: "jvm-missing-gc-log",
      severity: "info",
      group: "\u53EF\u89C2\u6D4B\u53D6\u8BC1",
      location: "JAVA_OPTS",
      title: "\u672A\u5F00\u542F GC \u65E5\u5FD7\uFF0C\u51FA\u73B0 STW \u5C16\u523A\u6216 OOM \u524D\u5146\u65F6\u7F3A\u5C11\u590D\u76D8\u8BC1\u636E",
      evidence: "\u672A\u68C0\u6D4B\u5230 -Xlog:gc* \u6216 -XX:+PrintGCDetails",
      why: "GC \u65E5\u5FD7\u5F00\u9500\u6781\u4F4E\uFF0C\u5374\u80FD\u76F4\u63A5\u8FD8\u539F Full GC\u3001Humongous \u5206\u914D\u4E0E\u664B\u5347\u5931\u8D25\u73B0\u573A\u3002",
      remediation: "JDK 11+ \u6DFB\u52A0 -Xlog:gc*,gc+age=trace:file=/logs/gc-%t.log:time,uptime,level,tags:filecount=5,filesize=20M\u3002",
      verifyCmd: "jcmd <pid> VM.log list",
      relatedTopicId: "jvm"
    });
  }
  if (!hasHeapDump || !hasExitOnOom) {
    findings.push({
      nodeId: "jvm",
      ruleId: "jvm-missing-oom-forensics",
      severity: "warn",
      group: "\u53EF\u89C2\u6D4B\u53D6\u8BC1",
      location: "JAVA_OPTS",
      title: `\u7F3A\u5931 OOM \u515C\u5E95\u53C2\u6570\uFF1A${[!hasHeapDump && "HeapDumpOnOutOfMemoryError", !hasExitOnOom && "ExitOnOutOfMemoryError"].filter(Boolean).join("\u3001")}`,
      evidence: `hasHeapDump=${hasHeapDump}, hasExitOnOom=${hasExitOnOom}`,
      why: "\u7F3A\u5C11 HeapDump \u4F1A\u4E22\u5931\u5185\u5B58\u6CC4\u6F0F\u6839\u56E0\u73B0\u573A\uFF1B\u7F3A\u5C11 ExitOnOutOfMemoryError \u4F1A\u4F7F\u53D1\u751F OOM \u7684\u5B9E\u4F8B\u7EE7\u7EED\u5904\u4E8E\u534A\u6B7B\u4E0D\u6D3B\u72B6\u6001\u5E76\u6301\u7EED\u8FD4\u56DE 500\u3002",
      remediation: "\u5EFA\u8BAE\u914D\u7F6E -XX:+HeapDumpOnOutOfMemoryError -XX:HeapDumpPath=/dumps/heap.hprof\uFF08\u6CE8\u610F\u6302\u8F7D\u72EC\u7ACB\u5377\u4E0E\u5927\u5C0F\u89C4\u5212\uFF09\u4E0E -XX:+ExitOnOutOfMemoryError\u3002",
      verifyCmd: "jcmd <pid> VM.flags | grep OutOfMemory",
      relatedTopicId: "playbook"
    });
  }
  if (directMemMi != null && xmxMi != null && directMemMi > xmxMi) {
    findings.push({
      nodeId: "jvm",
      ruleId: "jvm-direct-mem-large",
      severity: "warn",
      group: "\u5BB9\u5668\u5185\u5B58",
      location: `-XX:MaxDirectMemorySize=${directMemMi}m`,
      title: "\u5806\u5916 DirectMemory \u4E0A\u9650\u5927\u4E8E -Xmx\uFF0C\u5BB9\u5668\u603B\u5185\u5B58\u6838\u7B97\u6613\u88AB\u5FFD\u7565",
      evidence: `Direct=${directMemMi}Mi > Xmx=${xmxMi}Mi`,
      why: "DirectByteBuffer \u4E0D\u8BA1\u5165\u5806\u76D1\u63A7\u9762\u677F\uFF0C\u4F46\u5728 K8s cgroup \u4E2D\u4F1A\u76F4\u63A5\u8BA1\u5165 Pod RSS\uFF0C\u6613\u9020\u6210\u8BEF\u5224\u201C\u5806\u660E\u660E\u5F88\u7A7A\u5374\u88AB OOMKilled\u201D\u3002",
      remediation: "\u7ED3\u5408\u5BB9\u5668 limits.memory \u91CD\u65B0\u6838\u7B97\uFF1AXmx + MaxDirectMemorySize + Metaspace + \u7EBF\u7A0B\u6808 + \u7F13\u51B2 < limit\u3002",
      verifyCmd: "jcmd <pid> VM.native_memory detail",
      relatedTopicId: "linuxoffheap"
    });
  }
  if (!flags.some((f) => f.includes("networkaddress.cache.ttl") || f.includes("sun.net.inetaddr.ttl"))) {
    findings.push({
      nodeId: "jvm",
      ruleId: "jvm-dns-ttl-unset",
      severity: "info",
      group: "\u4E91\u539F\u751F\u7F51\u7EDC",
      location: "JAVA_OPTS",
      title: "\u672A\u663E\u5F0F\u8BBE\u7F6E DNS \u7F13\u5B58 TTL\uFF0C\u540E\u7AEF\u5207\u6362 IP \u65F6\u53EF\u80FD\u77ED\u6682\u8FDE\u5411\u65E7\u5730\u5740",
      evidence: "\u672A\u68C0\u6D4B\u5230 -Dsun.net.inetaddr.ttl \u6216 networkaddress.cache.ttl",
      why: "\u5728 K8s headless service\u3001RDS \u4E3B\u4ECE\u5207\u6362\u6216 CDN \u6269\u7F29\u5BB9\u65F6\uFF0C\u663E\u5F0F\u63A7\u5236 DNS \u7F13\u5B58\u65F6\u95F4\u53EF\u7F29\u77ED\u6545\u969C\u81EA\u6108\u7A97\u53E3\u3002",
      remediation: "\u89C6\u73AF\u5883\u6DFB\u52A0 -Dsun.net.inetaddr.ttl=30\uFF08\u6216\u5728 java.security \u4E2D\u8BBE\u7F6E networkaddress.cache.ttl=30\uFF09\u3002",
      verifyCmd: "jcmd <pid> VM.system_properties | grep inetaddr",
      relatedTopicId: "tcp"
    });
  }
  const order = { critical: 0, warn: 1, info: 2 };
  findings.sort((a, b) => order[a.severity] - order[b.severity]);
  const counts = {
    critical: findings.filter((f) => f.severity === "critical").length,
    warn: findings.filter((f) => f.severity === "warn").length,
    info: findings.filter((f) => f.severity === "info").length
  };
  const triggered = new Set(findings.map((f) => f.ruleId)).size;
  return {
    tokenCount: tokens.length,
    flagCount: flags.length,
    detectedCollector: collector,
    detectedJdkTarget,
    findings,
    counts,
    passedRuleCount: Math.max(0, JVM_TOTAL_RULES - triggered),
    totalRuleCount: JVM_TOTAL_RULES,
    facts: {
      collector,
      detectedJdkTarget,
      xmxMi,
      xmsMi,
      maxRamPercentage,
      directMemMi,
      hasHeapDump,
      hasExitOnOom,
      hasGcLog,
      hasUnifiedGcLog,
      hasLegacyGcLog,
      hasJdwp,
      hasUnauthJmx
    },
    notices: []
  };
}
function buildJvmNodeSummary(result) {
  const hasError = result.notices.some((n) => n.level === "error");
  if (result.flagCount === 0 && !hasError) {
    return {
      nodeId: "jvm",
      status: "idle",
      counts: { critical: 0, warn: 0, info: 0 },
      passedRuleCount: 0,
      totalRuleCount: JVM_TOTAL_RULES,
      headline: "\u5F85\u8F7D\u5165 JVM \u542F\u52A8\u53C2\u6570",
      findings: [],
      hasError: false
    };
  }
  if (hasError) {
    return {
      nodeId: "jvm",
      status: "error",
      counts: result.counts,
      passedRuleCount: 0,
      totalRuleCount: JVM_TOTAL_RULES,
      headline: result.notices[0]?.message ?? "JVM \u53C2\u6570\u89E3\u6790\u5931\u8D25",
      findings: [],
      hasError: true
    };
  }
  const heapDesc = result.facts?.maxRamPercentage != null ? `RAM ${result.facts.maxRamPercentage}%` : result.facts?.xmxMi != null ? `Xmx ${result.facts.xmxMi}Mi` : "\u5806\u672A\u663E\u5F0F\u8BBE\u5B9A";
  return {
    nodeId: "jvm",
    status: result.counts.critical > 0 || result.counts.warn > 0 ? "risk" : "pass",
    counts: result.counts,
    passedRuleCount: result.passedRuleCount,
    totalRuleCount: result.totalRuleCount,
    headline: `${result.flagCount} \u53C2\u6570 \xB7 ${result.detectedCollector} \xB7 ${heapDesc}`,
    findings: result.findings.map((f) => ({
      ruleId: f.ruleId,
      severity: f.severity,
      group: f.group,
      location: f.location,
      title: f.title
    })),
    hasError: false
  };
}
function buildJvmMarkdownReport(result) {
  const lines = [
    "# Dancing Java \xB7 JVM \u542F\u52A8\u53C2\u6570\u4F53\u68C0\u62A5\u544A",
    "",
    `- \u53C2\u6570\u6570\uFF1A${result.flagCount} \xB7 \u56DE\u6536\u5668\uFF1A${result.detectedCollector} \xB7 \u98CE\u9669\u5408\u8BA1\uFF1A\u4E25\u91CD ${result.counts.critical} \xB7 \u9AD8\u5371 ${result.counts.warn} \xB7 \u5EFA\u8BAE ${result.counts.info}`,
    ""
  ];
  if (result.findings.length === 0) {
    lines.push("> \u672A\u68C0\u6D4B\u5230\u663E\u8457 JVM \u53C2\u6570\u98CE\u9669\u3002");
  } else {
    for (const f of result.findings) {
      const sev = f.severity === "critical" ? "\u4E25\u91CD" : f.severity === "warn" ? "\u9AD8\u5371" : "\u5EFA\u8BAE";
      lines.push(`## [${sev}] ${f.title}`, `- \u89C4\u5219\uFF1A\`${f.ruleId}\` \xB7 \u8BC1\u636E\uFF1A\`${f.evidence}\``, `- \u5EFA\u8BAE\uFF1A${f.remediation}`, "");
    }
  }
  return lines.join("\n");
}

// src/lib/k8sAnalyzer.ts
import { LineCounter, isMap, isScalar, isSeq, parseAllDocuments } from "yaml";
var MAX_INPUT_BYTES = 256 * 1024;
var TOTAL_RULE_COUNT = 14;
var SERVICE_KINDS = /* @__PURE__ */ new Set(["Deployment", "StatefulSet", "DaemonSet"]);
var NON_SERVICE_KINDS = /* @__PURE__ */ new Set(["Job", "CronJob"]);
var SENSITIVE_ENV_REGEX = /(PASSWORD|PASSWD|SECRET|TOKEN|PRIVATE_KEY|API_KEY|ACCESS_KEY|CREDENTIAL)/i;
var HELM_TEMPLATE_REGEX = /\{\{[\s\S]*?\}\}/;
function getLine(node, lineCounter) {
  if (!node || !node.range) return 1;
  return lineCounter.linePos(node.range[0]).line;
}
function getMapEntry(mapNode, key) {
  if (!isMap(mapNode)) return null;
  for (const pair of mapNode.items) {
    if (isScalar(pair.key) && String(pair.key.value) === key && pair.value) {
      return { keyNode: pair.key, valueNode: pair.value };
    }
  }
  return null;
}
function getAt(mapNode, path2) {
  let curr = mapNode;
  for (const seg of path2) {
    const entry = getMapEntry(curr, seg);
    if (!entry) return null;
    curr = entry.valueNode;
  }
  return curr ?? null;
}
function getString(node) {
  if (!isScalar(node) || node.value == null) return null;
  return String(node.value);
}
function getNumber(node) {
  if (!isScalar(node) || node.value == null) return null;
  const n = Number(node.value);
  return Number.isFinite(n) ? n : null;
}
function getBoolean(node) {
  if (!isScalar(node) || node.value == null) return null;
  if (typeof node.value === "boolean") return node.value;
  if (node.value === "true") return true;
  if (node.value === "false") return false;
  return null;
}
function getStringSeq(node) {
  if (!isSeq(node)) return [];
  const out = [];
  for (const item of node.items) {
    const s = getString(item);
    if (s !== null) out.push(s);
  }
  return out;
}
function parseMemoryToMi(raw) {
  if (!raw) return null;
  const trimmed = raw.trim();
  const match = /^(\d+(?:\.\d+)?)\s*(Ki|Mi|Gi|Ti|K|M|G|T|k|m|g|t)?$/.exec(trimmed);
  if (!match) return null;
  const value = Number(match[1]);
  const unit = match[2] ?? "";
  if (!Number.isFinite(value) || value < 0) return null;
  switch (unit) {
    case "Ti":
      return value * 1024 * 1024;
    case "Gi":
      return value * 1024;
    case "Mi":
      return value;
    case "Ki":
      return value / 1024;
    case "T":
    case "t":
      return value * 1e12 / (1024 * 1024);
    case "G":
    case "g":
      return value * 1e9 / (1024 * 1024);
    case "M":
    case "m":
      return value * 1e6 / (1024 * 1024);
    case "K":
    case "k":
      return value * 1e3 / (1024 * 1024);
    default:
      return value / (1024 * 1024);
  }
}
function parseJvmSizeMi(raw) {
  const m = /^(\d+(?:\.\d+)?)([kKmMgG])$/.exec(raw.trim());
  if (!m) return null;
  const v = Number(m[1]);
  const unit = m[2].toLowerCase();
  if (unit === "g") return v * 1024;
  if (unit === "m") return v;
  return v / 1024;
}
function extractPreStopSleepSec(containerNode) {
  const preStopNode = getAt(containerNode, ["lifecycle", "preStop"]);
  if (!preStopNode) return null;
  const cmdNode = getAt(preStopNode, ["exec", "command"]);
  const joined = getStringSeq(cmdNode).join(" ");
  const sleepMatch = /\bsleep\s+(\d+(?:\.\d+)?)/.exec(joined);
  const httpGetNode = getAt(preStopNode, ["httpGet"]);
  const sleepActionNode = getAt(preStopNode, ["sleep", "seconds"]);
  if (sleepActionNode) {
    return { found: true, sleepSec: getNumber(sleepActionNode) };
  }
  if (sleepMatch) {
    return { found: true, sleepSec: Number(sleepMatch[1]) };
  }
  if (httpGetNode) {
    return { found: true, sleepSec: null };
  }
  return { found: true, sleepSec: null };
}
function probeSignature(probeNode) {
  if (!probeNode || !isMap(probeNode)) return null;
  const httpPath = getString(getAt(probeNode, ["httpGet", "path"]));
  const httpPort = getString(getAt(probeNode, ["httpGet", "port"]));
  if (httpPath) return `http:${httpPath}:${httpPort ?? ""}`;
  const tcpPort = getString(getAt(probeNode, ["tcpSocket", "port"]));
  if (tcpPort) return `tcp:${tcpPort}`;
  const execCmd = getStringSeq(getAt(probeNode, ["exec", "command"])).join(" ");
  if (execCmd) return `exec:${execCmd}`;
  return null;
}
function selectorMatches(pdbSelector, podLabels) {
  const keys = Object.keys(pdbSelector);
  if (keys.length === 0) return false;
  return keys.every((k) => podLabels[k] === pdbSelector[k]);
}
function extractLabels(mapNode) {
  const out = {};
  if (!isMap(mapNode)) return out;
  for (const pair of mapNode.items) {
    if (isScalar(pair.key) && isScalar(pair.value) && pair.value.value != null) {
      out[String(pair.key.value)] = String(pair.value.value);
    }
  }
  return out;
}
function analyzeK8sYaml(input, options = {}) {
  const springGraceSec2 = options.springGraceSec ?? 25;
  const poolAwaitSec2 = options.poolAwaitSec ?? 15;
  const exitBufferSec = 10;
  const notices = [];
  const findings = [];
  const memoryBudgets = [];
  const shutdownBudgets = [];
  const skippedNonServiceKinds = [];
  const trimmed = input.trim();
  if (!trimmed) {
    return {
      findings,
      notices,
      memoryBudgets,
      shutdownBudgets,
      workloadCount: 0,
      hasHelmTemplates: false,
      skippedNonServiceKinds,
      counts: { critical: 0, warn: 0, info: 0 },
      passedRuleCount: 0,
      totalRuleCount: TOTAL_RULE_COUNT
    };
  }
  if (new TextEncoder().encode(input).length > MAX_INPUT_BYTES) {
    return {
      findings,
      notices: [
        {
          level: "error",
          message: `\u8F93\u5165\u4F53\u79EF\u8D85\u8FC7 ${Math.round(MAX_INPUT_BYTES / 1024)}KB \u4E0A\u9650\uFF0C\u8BF7\u4EC5\u7C98\u8D34\u76EE\u6807\u670D\u52A1\u7684 Deployment / PDB \u6E05\u5355\u3002`
        }
      ],
      memoryBudgets,
      shutdownBudgets,
      workloadCount: 0,
      hasHelmTemplates: false,
      skippedNonServiceKinds,
      counts: { critical: 0, warn: 0, info: 0 },
      passedRuleCount: 0,
      totalRuleCount: TOTAL_RULE_COUNT
    };
  }
  const hasHelmTemplates = HELM_TEMPLATE_REGEX.test(input);
  if (hasHelmTemplates) {
    notices.push({
      level: "warn",
      message: "\u68C0\u6D4B\u5230 Helm / \u6A21\u677F\u5360\u4F4D\u7B26\uFF08{{ ... }}\uFF09\uFF1A\u8BF7\u5148\u8FD0\u884C helm template \u6E32\u67D3\u540E\u518D\u4F53\u68C0\uFF0C\u6D89\u53CA\u6A21\u677F\u53D8\u91CF\u7684\u89C4\u5219\u5DF2\u5C3D\u91CF\u4FDD\u5B88\u5904\u7406\u3002"
    });
  }
  const lineCounter = new LineCounter();
  const docs = parseAllDocuments(input, { lineCounter, prettyErrors: false });
  for (const doc of docs) {
    for (const err of doc.errors) {
      const line = err.pos ? lineCounter.linePos(err.pos[0]).line : 1;
      notices.push({
        level: "error",
        message: `YAML \u8BED\u6CD5\u9519\u8BEF\uFF08\u7B2C ${line} \u884C\uFF09\uFF1A${err.message.split("\n")[0]}`,
        line
      });
    }
  }
  const pdbSelectors = [];
  for (const doc of docs) {
    if (doc.errors.length > 0 || !doc.contents) continue;
    const root = doc.contents;
    const kind = getString(getAt(root, ["kind"]));
    if (kind === "PodDisruptionBudget") {
      const matchLabels = extractLabels(getAt(root, ["spec", "selector", "matchLabels"]));
      if (Object.keys(matchLabels).length > 0) {
        pdbSelectors.push(matchLabels);
      }
    }
  }
  let workloadCount = 0;
  const triggeredRuleIds = /* @__PURE__ */ new Set();
  const pushFinding = (f) => {
    triggeredRuleIds.add(f.ruleId);
    findings.push(f);
  };
  for (const doc of docs) {
    if (doc.errors.length > 0 || !doc.contents) continue;
    const root = doc.contents;
    const kind = getString(getAt(root, ["kind"]));
    const name = getString(getAt(root, ["metadata", "name"])) ?? "unnamed-workload";
    if (kind && NON_SERVICE_KINDS.has(kind)) {
      skippedNonServiceKinds.push(`${kind}/${name}`);
      continue;
    }
    if (!kind || !SERVICE_KINDS.has(kind)) continue;
    workloadCount += 1;
    const specNode = getAt(root, ["spec"]);
    const podSpecNode = getAt(root, ["spec", "template", "spec"]);
    const podLabels = extractLabels(getAt(root, ["spec", "template", "metadata", "labels"]));
    if (!podSpecNode) continue;
    const replicasNode = getAt(specNode, ["replicas"]);
    const replicasRaw = getString(replicasNode);
    const replicas = replicasNode ? getNumber(replicasNode) : 1;
    if (kind !== "DaemonSet" && replicas !== null && !(hasHelmTemplates && replicasRaw && HELM_TEMPLATE_REGEX.test(replicasRaw))) {
      if (replicas < 2) {
        pushFinding({
          ruleId: "ha-replicas",
          workloadName: name,
          group: "\u9AD8\u53EF\u7528\u97E7\u6027",
          severity: "warn",
          title: "\u5DE5\u4F5C\u8D1F\u8F7D\u5355\u526F\u672C\u8FD0\u884C\uFF08\u65E0\u6EDA\u52A8\u4E0E\u8282\u70B9\u6545\u969C\u5197\u4F59\uFF09",
          line: getLine(replicasNode ?? specNode, lineCounter),
          evidence: `replicas: ${replicas}`,
          why: "\u5355\u526F\u672C\u5728\u6EDA\u52A8\u53D1\u5E03\u3001\u5BBF\u4E3B\u673A\u9A71\u9010\u6216\u7A81\u53D1 GC \u505C\u987F\u671F\u95F4\u4F1A\u76F4\u63A5\u5BFC\u81F4\u670D\u52A1\u77ED\u65F6\u5B8C\u5168\u4E2D\u65AD\u3002",
          patchSnippet: `spec:
  replicas: 2`,
          verifyCmd: `kubectl get deploy ${name} -o jsonpath='{.spec.replicas}/{.status.availableReplicas}\\n'`,
          relatedTopicId: "release"
        });
      }
    }
    if (kind !== "DaemonSet" && (replicas ?? 1) >= 2) {
      const hasAntiAffinity = Boolean(getAt(podSpecNode, ["affinity", "podAntiAffinity"]));
      const hasSpread = Boolean(getAt(podSpecNode, ["topologySpreadConstraints"]));
      if (!hasAntiAffinity && !hasSpread) {
        pushFinding({
          ruleId: "ha-spread",
          workloadName: name,
          group: "\u9AD8\u53EF\u7528\u97E7\u6027",
          severity: "info",
          title: "\u591A\u526F\u672C\u7F3A\u5C11\u8282\u70B9/\u53EF\u7528\u533A\u6253\u6563\u7B56\u7565",
          line: getLine(podSpecNode, lineCounter),
          evidence: `replicas: ${replicas}\uFF0C\u672A\u914D\u7F6E podAntiAffinity \u6216 topologySpreadConstraints`,
          why: "\u591A\u4E2A\u526F\u672C\u53EF\u80FD\u88AB\u8C03\u5EA6\u5230\u540C\u4E00\u53F0\u5BBF\u4E3B\u673A\u4E0A\uFF0C\u5355\u8282\u70B9\u5B95\u673A\u6216\u7EF4\u62A4\u4ECD\u4F1A\u5BFC\u81F4\u670D\u52A1\u5168\u706D\u3002",
          patchSnippet: `topologySpreadConstraints:
  - maxSkew: 1
    topologyKey: kubernetes.io/hostname
    whenUnsatisfiable: ScheduleAnyway
    labelSelector:
      matchLabels:
        app: ${podLabels.app ?? name}`,
          verifyCmd: `kubectl get pods -l app=${podLabels.app ?? name} -o wide`,
          relatedTopicId: "k8sspring"
        });
      }
      const hasMatchingPdb = pdbSelectors.some((sel) => selectorMatches(sel, podLabels));
      if (!hasMatchingPdb) {
        pushFinding({
          ruleId: "ha-pdb",
          workloadName: name,
          group: "\u9AD8\u53EF\u7528\u97E7\u6027",
          severity: "info",
          title: "\u591A\u6587\u6863\u6E05\u5355\u7F3A\u5C11\u914D\u5957 PodDisruptionBudget",
          line: getLine(specNode ?? root, lineCounter),
          evidence: `\u5DF2\u58F0\u660E ${replicas} \u526F\u672C\uFF0C\u4F46\u5F53\u524D\u6E05\u5355\u5185\u672A\u627E\u5230\u5339\u914D\u7684 PDB`,
          why: "\u96C6\u7FA4\u5347\u7EA7\u6216\u8282\u70B9\u6392\u7A7A\uFF08drain\uFF09\u65F6\uFF0C\u7F3A\u4E4F PDB \u4FDD\u62A4\u53EF\u80FD\u540C\u65F6\u9A71\u9010\u6240\u6709\u526F\u672C\u9020\u6210\u4E1A\u52A1\u4E2D\u65AD\u3002",
          patchSnippet: `---
apiVersion: policy/v1
kind: PodDisruptionBudget
metadata:
  name: ${name}-pdb
spec:
  minAvailable: 1
  selector:
    matchLabels:
      app: ${podLabels.app ?? name}`,
          verifyCmd: `kubectl get pdb -n <namespace>`,
          relatedTopicId: "k8sspring"
        });
      }
    }
    const podSecNode = getAt(podSpecNode, ["securityContext"]);
    const podRunAsNonRoot = getBoolean(getAt(podSecNode, ["runAsNonRoot"]));
    const podRunAsUser = getNumber(getAt(podSecNode, ["runAsUser"]));
    const graceNode = getAt(podSpecNode, ["terminationGracePeriodSeconds"]);
    const gracePeriodSec = graceNode ? getNumber(graceNode) ?? 30 : 30;
    const containersNode = getAt(podSpecNode, ["containers"]);
    if (!isSeq(containersNode)) continue;
    let maxPreStopSec = 0;
    for (const item of containersNode.items) {
      const c = item;
      if (!isMap(c)) continue;
      const cName = getString(getAt(c, ["name"])) ?? "app";
      const label = `${name}/${cName}`;
      const envNode = getAt(c, ["env"]);
      const envPairs = [];
      let combinedJvmFlags = "";
      if (isSeq(envNode)) {
        for (const eItem of envNode.items) {
          const e = eItem;
          if (!isMap(e)) continue;
          const eName = getString(getAt(e, ["name"])) ?? "";
          const eVal = getString(getAt(e, ["value"]));
          const hasValueFrom = Boolean(getAt(e, ["valueFrom"]));
          const eLine = getLine(e, lineCounter);
          envPairs.push({ name: eName, value: eVal, hasValueFrom, line: eLine });
          if (eVal && /(JAVA_OPTS|JAVA_TOOL_OPTIONS|JVM_OPTS|_JAVA_OPTIONS)/i.test(eName)) {
            combinedJvmFlags += ` ${eVal}`;
          }
        }
      }
      const commandSeq = getStringSeq(getAt(c, ["command"]));
      const argsSeq = getStringSeq(getAt(c, ["args"]));
      const cmdLineText = [...commandSeq, ...argsSeq].join(" ");
      if (cmdLineText) {
        combinedJvmFlags += ` ${cmdLineText}`;
      }
      const preStopNode = getAt(c, ["lifecycle", "preStop"]);
      let containerPreStopSec = 0;
      if (!preStopNode) {
        pushFinding({
          ruleId: "grace-prestop",
          workloadName: label,
          group: "\u505C\u673A\u4E0E\u6D41\u91CF",
          severity: "critical",
          title: "\u7F3A\u5C11 lifecycle.preStop \u6458\u6D41\u7F13\u51B2",
          line: getLine(c, lineCounter),
          evidence: "\u672A\u914D\u7F6E preStop sleep \u6216\u6458\u6D41\u94A9\u5B50",
          why: "K8s \u53D1\u9001 SIGTERM \u4E0E EndpointSlice / Ingress \u6458\u6D41\u662F\u5E76\u884C\u5F02\u6B65\u7684\uFF1B\u6CA1\u6709 preStop \u7B49\u5F85\uFF0C\u5E94\u7528\u505C\u673A\u671F\u95F4\u4ECD\u4F1A\u6536\u5230\u65B0\u8BF7\u6C42\u5E76\u4EA7\u751F 502\u3002",
          patchSnippet: `lifecycle:
  preStop:
    exec:
      command: ["sh", "-c", "sleep 15"]`,
          verifyCmd: `kubectl rollout restart deploy/${name} # \u540C\u65F6\u6301\u7EED\u538B\u6D4B\u89C2\u5BDF HTTP 502/504 \u5360\u6BD4`,
          relatedTopicId: "k8s"
        });
      } else {
        const parsedPre = extractPreStopSleepSec(c);
        containerPreStopSec = parsedPre?.sleepSec ?? 15;
      }
      if (typeof options.preStopOverrideSec === "number") {
        containerPreStopSec = options.preStopOverrideSec;
      }
      if (containerPreStopSec > maxPreStopSec) maxPreStopSec = containerPreStopSec;
      const cmdNode = getAt(c, ["command"]);
      const argsNode = getAt(c, ["args"]);
      const fullCmdStr = [...commandSeq, ...argsSeq].join(" ");
      const isShellWrapper = commandSeq.length > 0 && /^(sh|bash|\/bin\/sh|\/bin\/bash)$/.test(commandSeq[0]) && commandSeq.includes("-c") || commandSeq.length === 1 && /\s+/.test(commandSeq[0]);
      if (isShellWrapper && /\bjava\b/.test(fullCmdStr) && !/\bexec\s+java\b/.test(fullCmdStr)) {
        pushFinding({
          ruleId: "grace-shell-exec",
          workloadName: label,
          group: "\u505C\u673A\u4E0E\u6D41\u91CF",
          severity: "warn",
          title: "Shell \u542F\u52A8\u547D\u4EE4\u672A\u52A0 exec\uFF0C\u53EF\u80FD\u541E\u6389 SIGTERM",
          line: getLine(cmdNode ?? argsNode ?? c, lineCounter),
          evidence: fullCmdStr.slice(0, 96),
          why: '\u4EE5 sh -c "java ..." \u542F\u52A8\u65F6\uFF0CPID 1 \u662F shell \u8FDB\u7A0B\u800C\u4E0D\u662F JVM\uFF0CK8s \u505C\u673A\u4FE1\u53F7\u4E0D\u4F1A\u8F6C\u53D1\u7ED9 Spring Boot\uFF0C\u6700\u7EC8\u53EA\u80FD\u7B49\u6EE1\u5BBD\u9650\u671F\u88AB SIGKILL \u5F3A\u6740\u3002',
          patchSnippet: `command: ["sh", "-c", "exec java $JAVA_OPTS -jar /app/app.jar"]`,
          verifyCmd: `kubectl exec <pod> -- ps -ef # \u786E\u8BA4 PID 1 \u4E3A java \u800C\u975E sh`,
          relatedTopicId: "k8s"
        });
      }
      const readinessNode = getAt(c, ["readinessProbe"]);
      const livenessNode = getAt(c, ["livenessProbe"]);
      const startupNode = getAt(c, ["startupProbe"]);
      if (!readinessNode) {
        pushFinding({
          ruleId: "probe-config",
          workloadName: label,
          group: "\u505C\u673A\u4E0E\u6D41\u91CF",
          severity: "warn",
          title: "\u7F3A\u5C11 readinessProbe \u5C31\u7EEA\u63A2\u9488",
          line: getLine(c, lineCounter),
          evidence: "\u672A\u914D\u7F6E readinessProbe",
          why: "\u6CA1\u6709\u5C31\u7EEA\u63A2\u9488\u65F6\uFF0C\u5BB9\u5668\u521A\u62C9\u8D77\u5C31\u4F1A\u7ACB\u5373\u627F\u63A5\u4E1A\u52A1\u6D41\u91CF\uFF0CSpring Boot \u542F\u52A8\u5B8C\u6210\u524D\u4F1A\u4EA7\u751F\u5927\u91CF Connection Refused / 502\u3002",
          patchSnippet: `startupProbe:
  httpGet:
    path: /actuator/health/liveness
    port: 8080
  periodSeconds: 3
  failureThreshold: 30
readinessProbe:
  httpGet:
    path: /actuator/health/readiness
    port: 8080
  periodSeconds: 5`,
          verifyCmd: `kubectl describe pod <pod> | grep -A 6 "Readiness"`,
          relatedTopicId: "k8s"
        });
      } else if (livenessNode) {
        const rSig = probeSignature(readinessNode);
        const lSig = probeSignature(livenessNode);
        if (rSig && lSig && rSig === lSig && !startupNode) {
          pushFinding({
            ruleId: "probe-config",
            workloadName: label,
            group: "\u505C\u673A\u4E0E\u6D41\u91CF",
            severity: "warn",
            title: "readiness \u4E0E liveness \u5171\u7528\u540C\u4E00\u7AEF\u70B9\u4E14\u7F3A startupProbe",
            line: getLine(livenessNode, lineCounter),
            evidence: `\u4E24\u8005\u5747\u63A2\u6D4B ${rSig.replace(/^http:/, "")}`,
            why: "\u5F53 DB/Redis \u77ED\u6682\u6296\u52A8\u6216\u6162\u542F\u52A8\u65F6\uFF0C\u5171\u7528\u63A2\u9488\u4F1A\u8BA9 liveness \u8BEF\u6740\u5065\u5EB7\u5B9E\u4F8B\u5F15\u53D1\u96EA\u5D29\u5F0F CrashLoopBackOff\u3002",
            patchSnippet: `startupProbe:
  httpGet:
    path: /actuator/health/liveness
    port: 8080
  periodSeconds: 3
  failureThreshold: 30
readinessProbe:
  httpGet:
    path: /actuator/health/readiness
    port: 8080
livenessProbe:
  httpGet:
    path: /actuator/health/liveness
    port: 8080`,
            verifyCmd: `kubectl get events --field-selector reason=Unhealthy --sort-by='.lastTimestamp'`,
            relatedTopicId: "k8s"
          });
        }
      }
      const limitMemNode = getAt(c, ["resources", "limits", "memory"]);
      const reqMemNode = getAt(c, ["resources", "requests", "memory"]);
      const limitMemStr = getString(limitMemNode);
      const reqMemStr = getString(reqMemNode);
      const limitMi = parseMemoryToMi(limitMemStr);
      const reqMi = parseMemoryToMi(reqMemStr);
      if (!limitMemNode || !reqMemNode) {
        pushFinding({
          ruleId: "mem-limits",
          workloadName: label,
          group: "\u5185\u5B58\u4E0E\u7F51\u7EDC",
          severity: "critical",
          title: "\u7F3A\u5C11\u5185\u5B58 requests \u6216 limits \u914D\u989D",
          line: getLine(getAt(c, ["resources"]) ?? c, lineCounter),
          evidence: `requests.memory=${reqMemStr ?? "\u7F3A\u5931"}, limits.memory=${limitMemStr ?? "\u7F3A\u5931"}`,
          why: "\u7F3A\u5C11 memory limit \u4F1A\u5BFC\u81F4\u5355\u670D\u52A1\u5185\u5B58\u6CC4\u6F0F\u62D6\u57AE\u6574\u53F0\u5BBF\u4E3B\u673A\uFF1B\u7F3A\u5C11 requests \u4F1A\u8BA9\u8C03\u5EA6\u5668\u8BEF\u5224\u8282\u70B9\u5BB9\u91CF\u5E76\u5728\u9AD8\u538B\u4E0B\u4F18\u5148\u9A71\u9010\u8BE5 Pod\u3002",
          patchSnippet: `resources:
  requests:
    cpu: 500m
    memory: 2Gi
  limits:
    cpu: "2"
    memory: 2Gi`,
          verifyCmd: `kubectl describe pod <pod> | grep -A 8 "Limits"`,
          relatedTopicId: "k8sadv"
        });
      }
      const xmxMatch = /-Xmx(\d+(?:\.\d+)?[kKmMgG])/.exec(combinedJvmFlags);
      const maxRamPctMatch = /-XX:MaxRAMPercentage=(\d+(?:\.\d+)?)/.exec(combinedJvmFlags);
      let estimatedHeapMi = null;
      let heapSource = "unknown";
      let heapPct = null;
      if (xmxMatch) {
        estimatedHeapMi = parseJvmSizeMi(xmxMatch[1]);
        heapSource = "xmx";
        if (limitMi && estimatedHeapMi !== null) {
          heapPct = Math.round(estimatedHeapMi / limitMi * 1e3) / 10;
        }
      } else if (maxRamPctMatch) {
        const pct = Number(maxRamPctMatch[1]);
        heapSource = "max-ram-pct";
        heapPct = pct;
        if (limitMi && Number.isFinite(pct)) {
          estimatedHeapMi = Math.round(limitMi * pct / 100);
        }
      } else if (limitMi) {
        heapSource = "jvm-default";
        heapPct = 25;
        estimatedHeapMi = Math.round(limitMi * 0.25);
      }
      const headroomMi = limitMi !== null && estimatedHeapMi !== null ? Math.round(limitMi - estimatedHeapMi) : null;
      let memRisk = "ok";
      if (limitMi === null) {
        memRisk = "missing";
      } else if (heapPct !== null && heapPct > 75) {
        memRisk = "critical";
        pushFinding({
          ruleId: "mem-jvm-conflict",
          workloadName: label,
          group: "\u5185\u5B58\u4E0E\u7F51\u7EDC",
          severity: "critical",
          title: "JVM \u5806\u4E0A\u9650\u5360\u5BB9\u5668\u5185\u5B58\u8FC7\u9AD8\uFF0C\u6781\u6613\u89E6\u53D1 OOMKilled (Exit 137)",
          line: getLine(limitMemNode ?? envNode ?? c, lineCounter),
          evidence: heapSource === "xmx" ? `-Xmx${xmxMatch?.[1]} / limits.memory=${limitMemStr}\uFF08\u5360\u6BD4 ${heapPct}%\uFF0C\u5806\u5916\u4EC5\u5269 ${headroomMi}Mi\uFF09` : `MaxRAMPercentage=${heapPct}%\uFF08\u5806\u5916\u4EC5\u5269 ${headroomMi}Mi\uFF09`,
          why: "JVM \u771F\u5B9E RSS = \u5806 + Metaspace + DirectBuffer + \u7EBF\u7A0B\u6808 + CodeCache\uFF1B\u5806\u5360\u6BD4\u8D85\u8FC7 75% \u65F6\uFF0C\u9AD8\u5E76\u53D1\u5806\u5916\u5206\u914D\u6216 Netty \u7F13\u51B2\u4F1A\u76F4\u63A5\u51FB\u7A7F cgroup \u4E0A\u9650\u88AB\u5185\u6838\u5F3A\u6740\u3002",
          patchSnippet: `env:
  - name: JAVA_TOOL_OPTIONS
    value: "-XX:MaxRAMPercentage=65.0 -XX:InitialRAMPercentage=65.0"`,
          verifyCmd: `kubectl exec <pod> -- jcmd 1 VM.native_memory summary`,
          relatedTopicId: "linuxoffheap"
        });
      } else if (heapSource === "jvm-default") {
        memRisk = "warn";
        pushFinding({
          ruleId: "mem-jvm-conflict",
          workloadName: label,
          group: "\u5185\u5B58\u4E0E\u7F51\u7EDC",
          severity: "warn",
          title: "\u672A\u663E\u5F0F\u58F0\u660E MaxRAMPercentage\uFF0C\u5BB9\u5668\u53EF\u80FD\u4EC5\u7528 25% \u5185\u5B58",
          line: getLine(limitMemNode ?? c, lineCounter),
          evidence: `limits.memory=${limitMemStr}\uFF0C\u672A\u68C0\u6D4B\u5230 -Xmx \u6216 -XX:MaxRAMPercentage`,
          why: "\u73B0\u4EE3 JDK \u9ED8\u8BA4\u5BB9\u5668\u611F\u77E5\u5806\u4E0A\u9650\u4EC5\u7EA6 25%\uFF0C\u65E2\u6D6A\u8D39\u8D2D\u4E70\u7684\u5185\u5B58\u8D44\u6E90\uFF0C\u53C8\u5BB9\u6613\u56E0\u5806\u8FC7\u5C0F\u89E6\u53D1\u9891\u7E41 GC\u3002",
          patchSnippet: `env:
  - name: JAVA_TOOL_OPTIONS
    value: "-XX:MaxRAMPercentage=65.0 -XX:InitialRAMPercentage=65.0"`,
          verifyCmd: `kubectl exec <pod> -- java -XX:+PrintFlagsFinal -version | grep -E "MaxHeapSize|MaxRAMPercentage"`,
          relatedTopicId: "k8sadv"
        });
      }
      memoryBudgets.push({
        workloadName: label,
        limitMi: limitMi !== null ? Math.round(limitMi) : null,
        requestMi: reqMi !== null ? Math.round(reqMi) : null,
        estimatedHeapMi: estimatedHeapMi !== null ? Math.round(estimatedHeapMi) : null,
        heapSource,
        heapPct,
        headroomMi,
        risk: memRisk
      });
      if (!/sun\.net\.inetaddr\.ttl|networkaddress\.cache\.ttl/.test(combinedJvmFlags)) {
        pushFinding({
          ruleId: "net-dns-ttl",
          workloadName: label,
          group: "\u5185\u5B58\u4E0E\u7F51\u7EDC",
          severity: "info",
          title: "\u672A\u663E\u5F0F\u9650\u5236 JVM DNS \u7F13\u5B58 TTL\uFF08CoreDNS \u9ED8\u8BA4 30s\uFF09",
          line: getLine(envNode ?? c, lineCounter),
          evidence: "\u672A\u68C0\u6D4B\u5230 -Dsun.net.inetaddr.ttl",
          why: "\u5728 Headless Service \u6216\u57DF\u540D\u76F4\u8FDE\u573A\u666F\u4E0B\uFF0CJVM \u9ED8\u8BA4\u957F/\u65E0\u9650 DNS \u7F13\u5B58\u4F1A\u5BFC\u81F4\u6269\u7F29\u5BB9\u6216\u53D1\u5E03\u540E\u6D41\u91CF\u6301\u7EED\u6253\u5411\u5DF2\u9500\u6BC1 Pod IP\u3002",
          patchSnippet: `env:
  - name: JAVA_TOOL_OPTIONS
    value: "-XX:MaxRAMPercentage=65.0 -Dsun.net.inetaddr.ttl=30 -Dsun.net.inetaddr.negative.ttl=10"`,
          verifyCmd: `kubectl exec <pod> -- jcmd 1 VM.system_properties | grep inetaddr`,
          relatedTopicId: "k8sspring"
        });
      }
      const mountsNode = getAt(c, ["volumeMounts"]);
      if (isSeq(mountsNode)) {
        for (const mItem of mountsNode.items) {
          const m = mItem;
          const subPathVal = getString(getAt(m, ["subPath"]));
          if (subPathVal) {
            pushFinding({
              ruleId: "cfg-subpath",
              workloadName: label,
              group: "\u914D\u7F6E\u4E0E\u5B89\u5168",
              severity: "warn",
              title: "volumeMounts \u4F7F\u7528 subPath\uFF0CConfigMap/Secret \u4E0D\u4F1A\u81EA\u52A8\u66F4\u65B0",
              line: getLine(getAt(m, ["subPath"]) ?? m, lineCounter),
              evidence: `subPath: ${subPathVal}`,
              why: "Kubelet \u4F9D\u8D56\u539F\u5B50\u7B26\u53F7\u94FE\u63A5\u66FF\u6362\u5237\u65B0\u914D\u7F6E\u5377\uFF1BsubPath \u5C5E\u4E8E\u5355\u6587\u4EF6 bind mount\uFF0C\u96C6\u7FA4\u4FA7\u6539\u5B8C\u914D\u7F6E\u540E\u5BB9\u5668\u5185\u6C38\u8FDC\u505C\u7559\u5728\u65E7\u503C\u3002",
              patchSnippet: `volumeMounts:
  - name: app-config
    mountPath: /config
    readOnly: true
# \u542F\u52A8\u53C2\u6570\u914D\u5408 spring.config.additional-location=file:/config/`,
              verifyCmd: `kubectl exec <pod> -- stat /config`,
              relatedTopicId: "k8sspring"
            });
          }
        }
      }
      const cSecNode = getAt(c, ["securityContext"]);
      const cRunAsNonRoot = getBoolean(getAt(cSecNode, ["runAsNonRoot"]));
      const cRunAsUser = getNumber(getAt(cSecNode, ["runAsUser"]));
      const effectiveNonRoot = cRunAsNonRoot ?? podRunAsNonRoot;
      const effectiveUid = cRunAsUser ?? podRunAsUser;
      if (effectiveUid === 0 || effectiveNonRoot !== true) {
        pushFinding({
          ruleId: "sec-nonroot",
          workloadName: label,
          group: "\u914D\u7F6E\u4E0E\u5B89\u5168",
          severity: "warn",
          title: effectiveUid === 0 ? "\u5BB9\u5668\u663E\u5F0F\u4EE5 root (UID 0) \u8FD0\u884C" : "\u672A\u663E\u5F0F\u58F0\u660E runAsNonRoot: true",
          line: getLine(cSecNode ?? podSecNode ?? c, lineCounter),
          evidence: effectiveUid === 0 ? "runAsUser: 0" : `runAsNonRoot=${String(effectiveNonRoot ?? "\u672A\u8BBE\u7F6E")}`,
          why: "\u4EE5 root \u8EAB\u4EFD\u8FD0\u884C Java \u5E94\u7528\u4F1A\u663E\u8457\u653E\u5927\u4F9D\u8D56\u6F0F\u6D1E\u6216\u547D\u4EE4\u6CE8\u5165\u88AB\u5BB9\u5668\u9003\u9038\u7684\u7206\u70B8\u534A\u5F84\uFF0C\u4E5F\u8FDD\u80CC\u591A\u6570\u751F\u4EA7\u5B89\u5168\u5BA1\u8BA1\u57FA\u7EBF\u3002",
          patchSnippet: `securityContext:
  runAsNonRoot: true
  runAsUser: 10001
  fsGroup: 10001
  seccompProfile:
    type: RuntimeDefault`,
          verifyCmd: `kubectl exec <pod> -- id`,
          relatedTopicId: "docker"
        });
      }
      const imageNode = getAt(c, ["image"]);
      const imageStr = getString(imageNode);
      if (imageStr && !(hasHelmTemplates && HELM_TEMPLATE_REGEX.test(imageStr))) {
        const hasDigest = imageStr.includes("@sha256:");
        const afterSlash = imageStr.split("/").pop() ?? imageStr;
        const hasExplicitTag = afterSlash.includes(":") && !afterSlash.endsWith(":latest");
        if (!hasDigest && !hasExplicitTag) {
          pushFinding({
            ruleId: "sec-image-tag",
            workloadName: label,
            group: "\u914D\u7F6E\u4E0E\u5B89\u5168",
            severity: "info",
            title: "\u955C\u50CF\u4F7F\u7528\u53EF\u53D8 :latest \u6807\u7B7E\u6216\u7F3A\u5C11\u660E\u786E\u7248\u672C\u53F7",
            line: getLine(imageNode ?? c, lineCounter),
            evidence: `image: ${imageStr}`,
            why: "\u53EF\u53D8\u6807\u7B7E\u7834\u574F\u4E86\u201C\u4E00\u6B21\u6784\u5EFA\u3001\u4E0D\u53EF\u53D8\u664B\u5347\u201D\uFF0C\u5BFC\u81F4\u56DE\u6EDA\u65F6\u65E0\u6CD5\u786E\u4FDD\u62C9\u56DE\u7684\u662F\u54EA\u4E00\u7248\u5236\u54C1\uFF0C\u5404\u8282\u70B9\u8FD8\u53EF\u80FD\u8DD1\u51FA\u4E0D\u540C\u7248\u672C\u3002",
            patchSnippet: `image: registry.example.com/backend/${cName}:v1.4.2-sha8f3a1c`,
            verifyCmd: `kubectl get deploy ${name} -o jsonpath='{.spec.template.spec.containers[*].image}\\n'`,
            relatedTopicId: "cicd"
          });
        }
      }
      for (const ep of envPairs) {
        if (!ep.hasValueFrom && ep.value && SENSITIVE_ENV_REGEX.test(ep.name) && !(hasHelmTemplates && HELM_TEMPLATE_REGEX.test(ep.value))) {
          pushFinding({
            ruleId: "sec-plain-secret",
            workloadName: label,
            group: "\u914D\u7F6E\u4E0E\u5B89\u5168",
            severity: "warn",
            title: `\u73AF\u5883\u53D8\u91CF ${ep.name} \u7591\u4F3C\u660E\u6587\u786C\u7F16\u7801\u51ED\u8BC1`,
            line: ep.line,
            evidence: `${ep.name}: (\u660E\u6587 value\uFF0C\u672A\u901A\u8FC7 secretKeyRef \u5F15\u7528)`,
            why: "\u660E\u6587\u51ED\u8BC1\u76F4\u63A5\u8FDB\u5165 Git \u4ED3\u5E93\u4E0E Deploy \u5B9A\u4E49\uFF0C\u4EFB\u4F55\u6709\u53EA\u8BFB\u6743\u9650\u7684\u5E73\u53F0\u6216 CI \u65E5\u5FD7\u90FD\u53EF\u80FD\u6CC4\u6F0F\u654F\u611F\u5BC6\u94A5\u3002",
            patchSnippet: `- name: ${ep.name}
  valueFrom:
    secretKeyRef:
      name: ${name}-secret
      key: ${ep.name.toLowerCase()}`,
            verifyCmd: `kubectl get deploy ${name} -o yaml | grep -n -C 2 "${ep.name}"`,
            relatedTopicId: "security"
          });
          break;
        }
      }
    }
    const serialTotalSec = maxPreStopSec + springGraceSec2 + poolAwaitSec2 + exitBufferSec;
    const marginSec = gracePeriodSec - serialTotalSec;
    const willSigkill = marginSec < 0;
    shutdownBudgets.push({
      workloadName: name,
      preStopSec: maxPreStopSec,
      springGraceSec: springGraceSec2,
      poolAwaitSec: poolAwaitSec2,
      exitBufferSec,
      serialTotalSec,
      gracePeriodSec,
      marginSec,
      willSigkill
    });
    if (willSigkill) {
      pushFinding({
        ruleId: "grace-budget",
        workloadName: name,
        group: "\u505C\u673A\u4E0E\u6D41\u91CF",
        severity: "critical",
        title: `\u505C\u673A\u5BBD\u9650\u671F\u4E0D\u8DB3\uFF08\u7F3A\u53E3 ${Math.abs(marginSec)}s\uFF0C\u5B58\u5728 SIGKILL \u98CE\u9669\uFF09`,
        line: getLine(graceNode ?? podSpecNode, lineCounter),
        evidence: `terminationGracePeriodSeconds=${gracePeriodSec}s < \u4E32\u884C\u9700\u6C42 ${serialTotalSec}s\uFF08preStop ${maxPreStopSec}s + Spring ${springGraceSec2}s + \u7EBF\u7A0B\u6C60 ${poolAwaitSec2}s + \u7F13\u51B2 ${exitBufferSec}s\uFF09`,
        why: "K8s \u505C\u673A\u9884\u7B97\u4E25\u683C\u4E32\u884C\u6D88\u8017\uFF1B\u603B\u65F6\u957F\u8D85\u51FA\u5BBD\u9650\u671F\u540E\uFF0C\u4ECD\u5728\u5904\u7406\u4E2D\u7684\u8BF7\u6C42\u548C\u5B9A\u65F6\u4EFB\u52A1\u4F1A\u88AB\u5185\u6838\u5F3A\u6740\u4E2D\u65AD\uFF08Exit 137\uFF09\u3002",
        patchSnippet: `spec:
  template:
    spec:
      terminationGracePeriodSeconds: ${Math.max(serialTotalSec + 5, 60)}`,
        verifyCmd: `kubectl describe pod <pod> | grep -E "Last State|Exit Code|Reason"`,
        relatedTopicId: "k8sspring"
      });
    }
  }
  const severityRank = {
    critical: 0,
    warn: 1,
    info: 2
  };
  findings.sort((a, b) => severityRank[a.severity] - severityRank[b.severity] || a.line - b.line);
  const counts = {
    critical: findings.filter((f) => f.severity === "critical").length,
    warn: findings.filter((f) => f.severity === "warn").length,
    info: findings.filter((f) => f.severity === "info").length
  };
  const passedRuleCount = workloadCount > 0 ? Math.max(0, TOTAL_RULE_COUNT - triggeredRuleIds.size) : 0;
  return {
    findings,
    notices,
    memoryBudgets,
    shutdownBudgets,
    workloadCount,
    hasHelmTemplates,
    skippedNonServiceKinds,
    counts,
    passedRuleCount,
    totalRuleCount: TOTAL_RULE_COUNT
  };
}
function buildMarkdownReport(result) {
  const lines = [
    "# K8s + JVM + Spring Boot \u914D\u7F6E\u4F53\u68C0\u5355",
    "",
    `- \u626B\u63CF\u5DE5\u4F5C\u8D1F\u8F7D\uFF1A${result.workloadCount} \u4E2A`,
    `- \u4E25\u91CD\u963B\u65AD\uFF1A${result.counts.critical} \xB7 \u9AD8\u5371\u98CE\u9669\uFF1A${result.counts.warn} \xB7 \u5EFA\u8BAE\u52A0\u56FA\uFF1A${result.counts.info}`,
    `- \u5DF2\u901A\u8FC7\u89C4\u5219\uFF1A${result.passedRuleCount} / ${result.totalRuleCount}`,
    ""
  ];
  if (result.findings.length === 0) {
    lines.push("\u5F53\u524D\u6E05\u5355\u672A\u547D\u4E2D\u963B\u65AD\u9879\u3001\u9AD8\u5371\u9879\u6216\u52A0\u56FA\u5EFA\u8BAE\u3002");
    return lines.join("\n");
  }
  for (const f of result.findings) {
    const sev = f.severity === "critical" ? "\u4E25\u91CD" : f.severity === "warn" ? "\u9AD8\u5371" : "\u5EFA\u8BAE";
    lines.push(`## [${sev}] ${f.title}`);
    lines.push(`- \u4F4D\u7F6E\uFF1A\`${f.workloadName}\` \u7B2C ${f.line} \u884C\uFF08${f.group}\uFF09`);
    lines.push(`- \u73B0\u72B6\uFF1A${f.evidence}`);
    lines.push(`- \u539F\u56E0\uFF1A${f.why}`);
    lines.push(`- \u6838\u9A8C\u547D\u4EE4\uFF1A\`${f.verifyCmd}\``);
    lines.push("```yaml");
    lines.push(f.patchSnippet);
    lines.push("```");
    lines.push("");
  }
  return lines.join("\n");
}

// src/lib/k8sPatcher.ts
import { parseAllDocuments as parseAllDocuments2, stringify } from "yaml";
function buildSanitizedSummary(result) {
  const header = `Dancing Java K8s/JVM/Spring \u4F53\u68C0\u6458\u8981 \xB7 \u5DE5\u4F5C\u8D1F\u8F7D ${result.workloadCount} \xB7 \u4E25\u91CD ${result.counts.critical} \xB7 \u9AD8\u5371 ${result.counts.warn} \xB7 \u5EFA\u8BAE ${result.counts.info} \xB7 \u901A\u8FC7 ${result.passedRuleCount}/${result.totalRuleCount}`;
  if (result.findings.length === 0) {
    return `${header}
\u672A\u547D\u4E2D\u98CE\u9669\u9879\uFF08\u4EC5\u542B\u89C4\u5219\u5143\u6570\u636E\uFF0C\u4E0D\u542B\u539F\u59CB YAML\uFF09\u3002`;
  }
  const rows = result.findings.map((f) => {
    const sev = f.severity === "critical" ? "\u4E25\u91CD" : f.severity === "warn" ? "\u9AD8\u5371" : "\u5EFA\u8BAE";
    return `- [${sev}] ${f.ruleId} (\u7B2C ${f.line} \u884C)\uFF1A${f.title}`;
  });
  return [header, ...rows, "", "\u8BF4\u660E\uFF1A\u6B64\u6458\u8981\u5DF2\u5254\u9664\u5168\u90E8\u539F\u59CB YAML \u952E\u503C\uFF0C\u53EF\u5B89\u5168\u7C98\u8D34\u81F3 PR \u6216\u6392\u969C\u7FA4\u3002"].join("\n");
}

// src/lib/mqConfigAnalyzer.ts
import { parse as parseYaml } from "yaml";
var MAX_MQ_BYTES = 128 * 1024;
var MQ_TOTAL_RULES = 9;
function flattenObject(obj, prefix = "", out = {}) {
  if (!obj || typeof obj !== "object" || Array.isArray(obj)) return out;
  for (const [k, v] of Object.entries(obj)) {
    const key = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === "object" && !Array.isArray(v)) {
      flattenObject(v, key, out);
    } else if (v !== void 0 && v !== null) {
      out[key] = String(v).trim();
    }
  }
  return out;
}
function parseKv(raw) {
  const looksLikeYaml = /^\s*[a-zA-Z0-9_-]+\s*:\s*(?:$|\S)/m.test(raw) && !raw.trim().match(/^[a-zA-Z0-9._-]+\s*=/m);
  if (looksLikeYaml) {
    try {
      const doc = parseYaml(raw);
      return { map: flattenObject(doc) };
    } catch (err) {
      return { map: {}, error: `YAML \u89E3\u6790\u5931\u8D25\uFF1A${err instanceof Error ? err.message : "\u683C\u5F0F\u9519\u8BEF"}` };
    }
  }
  const map = {};
  for (const line of raw.split(/\r?\n/)) {
    const t = line.trim();
    if (!t || t.startsWith("#") || t.startsWith("!")) continue;
    const eq = t.indexOf("=");
    const sep = eq > 0 ? eq : t.indexOf(":");
    if (sep <= 0) continue;
    map[t.slice(0, sep).trim()] = t.slice(sep + 1).trim();
  }
  return { map };
}
function normKey(k) {
  return k.toLowerCase().replace(/_/g, "-").replace(/\.properties\./g, ".");
}
function lookup(entries, suffixes) {
  for (const suf of suffixes) {
    const n = suf.toLowerCase();
    const hit = entries.find(([k]) => k === n || k.endsWith(`.${n}`));
    if (hit) return hit[1];
  }
  return null;
}
function parseNum(v) {
  if (v == null || v === "") return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}
function analyzeMqConfig(raw) {
  const trimmed = raw.trim();
  if (!trimmed) {
    return {
      broker: "unknown",
      keyCount: 0,
      findings: [],
      counts: { critical: 0, warn: 0, info: 0 },
      passedRuleCount: 0,
      totalRuleCount: MQ_TOTAL_RULES,
      facts: null,
      notices: []
    };
  }
  if (trimmed.length > MAX_MQ_BYTES) {
    return {
      broker: "unknown",
      keyCount: 0,
      findings: [],
      counts: { critical: 0, warn: 0, info: 0 },
      passedRuleCount: 0,
      totalRuleCount: MQ_TOTAL_RULES,
      facts: null,
      notices: [{ level: "error", message: `MQ \u914D\u7F6E\u8D85\u8FC7 ${Math.round(MAX_MQ_BYTES / 1024)}KB \u4E0A\u9650\u3002` }]
    };
  }
  const parsed = parseKv(trimmed);
  if (parsed.error) {
    return {
      broker: "unknown",
      keyCount: 0,
      findings: [],
      counts: { critical: 0, warn: 0, info: 0 },
      passedRuleCount: 0,
      totalRuleCount: MQ_TOTAL_RULES,
      facts: null,
      notices: [{ level: "error", message: parsed.error }]
    };
  }
  const entries = Object.entries(parsed.map).map(([k, v]) => [normKey(k), v]);
  if (entries.length === 0) {
    return {
      broker: "unknown",
      keyCount: 0,
      findings: [],
      counts: { critical: 0, warn: 0, info: 0 },
      passedRuleCount: 0,
      totalRuleCount: MQ_TOTAL_RULES,
      facts: null,
      notices: [{ level: "error", message: "\u672A\u89E3\u6790\u5230\u6709\u6548\u7684 Kafka \u6216 RabbitMQ \u914D\u7F6E\u9879\u3002" }]
    };
  }
  const hasKafka = entries.some(
    ([k]) => k.includes("kafka") || k.includes("max.poll") || k.includes("enable.auto.commit") || k.includes("enable.idempotence") || k.includes("session.timeout.ms") || k === "acks" || k.endsWith(".acks")
  );
  const hasRabbit = entries.some(
    ([k]) => k.includes("rabbitmq") || k.includes("publisher-confirm") || k.includes("publisher-returns") || k.includes("acknowledge-mode") || k.includes("prefetch")
  );
  const broker = hasKafka && hasRabbit ? "both" : hasKafka ? "kafka" : hasRabbit ? "rabbitmq" : "unknown";
  const findings = [];
  const acks = lookup(entries, ["producer.acks", "acks"]);
  const retries = parseNum(lookup(entries, ["producer.retries", "retries"]));
  const idempotenceStr = lookup(entries, ["enable.idempotence", "enable-idempotence"]);
  const idempotence = idempotenceStr ? idempotenceStr.toLowerCase() === "true" : null;
  const maxInFlight = parseNum(
    lookup(entries, ["max.in.flight.requests.per.connection", "max-in-flight-requests-per-connection"])
  );
  const autoCommitStr = lookup(entries, ["enable-auto-commit", "enable.auto.commit"]);
  const autoCommitEnabled = autoCommitStr ? autoCommitStr.toLowerCase() === "true" : null;
  const autoOffsetReset = lookup(entries, ["auto-offset-reset", "auto.offset.reset"]);
  const maxPollRecords = parseNum(lookup(entries, ["max-poll-records", "max.poll.records"]));
  const maxPollIntervalMs = parseNum(lookup(entries, ["max.poll.interval.ms", "max-poll-interval-ms"]));
  const sessionTimeoutMs = parseNum(lookup(entries, ["session.timeout.ms", "session-timeout-ms"]));
  const heartbeatMs = parseNum(lookup(entries, ["heartbeat.interval.ms", "heartbeat-interval-ms"]));
  const confirmType = lookup(entries, ["publisher-confirm-type"]);
  const pubReturns = lookup(entries, ["publisher-returns"]);
  const ackMode = lookup(entries, ["acknowledge-mode"]);
  const prefetch = parseNum(lookup(entries, ["prefetch"]));
  if (hasKafka) {
    if (acks === "0" || acks === "1") {
      findings.push({
        nodeId: "mq",
        ruleId: "mq-kafka-weak-acks",
        severity: "critical",
        group: "\u6D88\u606F\u9632\u4E22\u5931",
        location: "producer.acks",
        title: `Kafka \u751F\u4EA7\u8005 acks=${acks}\uFF0CBroker \u5B95\u673A\u6216\u4E3B\u4ECE\u5207\u6362\u53EF\u80FD\u4E22\u6D88\u606F`,
        evidence: `acks=${acks}`,
        why: "acks=0 \u5B8C\u5168\u4E0D\u7B49\u5F85\u786E\u8BA4\uFF1Backs=1 \u4EC5\u7B49 Leader \u843D\u9875\u7F13\u5B58\uFF0C\u82E5 Leader \u5728 ISR \u526F\u672C\u540C\u6B65\u524D\u5B95\u673A\uFF0C\u5DF2\u8FD4\u56DE\u6210\u529F\u7684\u6D88\u606F\u5C06\u6C38\u4E45\u4E22\u5931\u3002",
        remediation: "\u5173\u952E\u4E1A\u52A1\u8BBE\u7F6E acks=all \u5E76\u7ED3\u5408 Broker min.insync.replicas=2\u3002",
        verifyCmd: "kafka-configs.sh --describe --bootstrap-server <host> --topic <topic>",
        relatedTopicId: "mq"
      });
    }
    if (retries === 0 || idempotence === false && maxInFlight != null && maxInFlight > 5) {
      findings.push({
        nodeId: "mq",
        ruleId: "mq-kafka-idempotence-order",
        severity: "warn",
        group: "\u53EF\u9760\u6027\u4E0E\u4E71\u5E8F",
        location: "producer",
        title: retries === 0 ? "Kafka \u751F\u4EA7\u8005 retries=0\uFF0C\u7F51\u7EDC\u6296\u52A8\u5373\u76F4\u63A5\u4E22\u5F03\u53D1\u9001" : `\u5173\u95ED\u5E42\u7B49\u6027\u4E14 max.in.flight.requests=${maxInFlight} > 5\uFF0C\u91CD\u8BD5\u53EF\u80FD\u4E71\u5E8F`,
        evidence: `retries=${retries ?? "default"}, enable.idempotence=${idempotence ?? "default"}, max.in.flight=${maxInFlight ?? "default"}`,
        why: "\u65E0\u91CD\u8BD5\u4F1A\u653E\u5927\u77AC\u65F6\u6296\u52A8\uFF1B\u975E\u5E42\u7B49\u4E14\u5E76\u53D1 inflight > 1\uFF08Kafka 3.x \u9ED8\u8BA4\u5E42\u7B49\u4E0A\u9650 5\uFF09\u65F6\uFF0C\u524D\u4E00\u6279\u5931\u8D25\u91CD\u8BD5\u4F1A\u5BFC\u81F4\u5206\u533A\u5185\u4E71\u5E8F\u3002",
        remediation: "\u5F00\u542F enable.idempotence=true\u3001acks=all\uFF0C\u4FDD\u6301 max.in.flight.requests.per.connection <= 5\u3002",
        verifyCmd: "kafka-producer-perf-test.sh --topic <topic> --producer-props acks=all enable.idempotence=true",
        relatedTopicId: "mq"
      });
    }
    if (autoCommitEnabled === true) {
      findings.push({
        nodeId: "mq",
        ruleId: "mq-kafka-auto-commit",
        severity: "critical",
        group: "\u6D88\u606F\u9632\u4E22\u5931",
        location: "consumer.enable-auto-commit",
        title: "Kafka \u6D88\u8D39\u7AEF\u5F00\u542F\u4E86\u81EA\u52A8\u63D0\u4EA4\u4F4D\u70B9\uFF08enable-auto-commit=true\uFF09",
        evidence: "enable-auto-commit=true",
        why: "\u540E\u53F0\u7EBF\u7A0B\u4F1A\u5B9A\u65F6\u63D0\u4EA4\u62C9\u53D6\u5230\u7684\u6700\u5927\u4F4D\u70B9\uFF0C\u82E5\u4E1A\u52A1\u5904\u7406\u5C1A\u672A\u5B8C\u6210\u3001\u5F02\u6B65\u843D\u5E93\u5931\u8D25\u6216\u53D1\u751F\u91CD\u542F\uFF0C\u672A\u6D88\u8D39\u5B8C\u7684\u6D88\u606F\u5C06\u88AB\u6C38\u4E45\u8DF3\u8FC7\u3002",
        remediation: "\u8BBE\u4E3A false\uFF0C\u6539\u4E3A Spring Listener ack-mode: manual_immediate\uFF0C\u5728\u4E1A\u52A1\u4E8B\u52A1\u6210\u529F\u540E\u663E\u5F0F ack\u3002",
        verifyCmd: "kafka-consumer-groups.sh --describe --group <group> --bootstrap-server <host>",
        relatedTopicId: "mq"
      });
    }
    if (sessionTimeoutMs != null && heartbeatMs != null && heartbeatMs * 3 > sessionTimeoutMs) {
      findings.push({
        nodeId: "mq",
        ruleId: "mq-kafka-heartbeat-ratio",
        severity: "warn",
        group: "Rebalance \u98CE\u9669",
        location: "heartbeat / session timeout",
        title: "Kafka heartbeat.interval.ms > session.timeout.ms / 3\uFF0C\u6613\u89E6\u53D1\u8BEF\u5224\u5047\u6B7B",
        evidence: `heartbeat=${heartbeatMs}ms, session.timeout=${sessionTimeoutMs}ms`,
        why: "\u4E00\u6B21\u77ED\u6682\u7F51\u7EDC\u6BDB\u523A\u6216 GC \u505C\u987F\u5C31\u53EF\u80FD\u9519\u8FC7\u8DB3\u591F\u6B21\u6570\u7684\u5FC3\u8DF3\u786E\u8BA4\uFF0C\u5BFC\u81F4\u6D88\u8D39\u7EC4\u9891\u7E41 Rebalance \u4E0E\u91CD\u590D\u6D88\u8D39\u3002",
        remediation: "\u9075\u5FAA heartbeat.interval.ms <= session.timeout.ms / 3\uFF08\u5982 10000ms \u914D 30000ms\uFF09\u3002",
        verifyCmd: "kafka-consumer-groups.sh --describe --members --group <group> --bootstrap-server <host>",
        relatedTopicId: "mq"
      });
    }
    if (maxPollRecords != null && maxPollIntervalMs != null) {
      const budgetPerRecordMs = maxPollIntervalMs / Math.max(1, maxPollRecords);
      if (maxPollRecords >= 200 && budgetPerRecordMs < 150) {
        findings.push({
          nodeId: "mq",
          ruleId: "mq-kafka-poll-budget",
          severity: "warn",
          group: "Rebalance \u98CE\u9669",
          location: "max.poll.records / max.poll.interval.ms",
          title: `\u5355\u6279\u62C9\u53D6 ${maxPollRecords} \u6761\uFF0C\u6BCF\u6761\u5E73\u5747\u5904\u7406\u9884\u7B97\u4EC5 ${Math.round(budgetPerRecordMs)}ms`,
          evidence: `max.poll.records=${maxPollRecords}, max.poll.interval.ms=${maxPollIntervalMs}ms`,
          why: "\u53EA\u8981\u6BCF\u6761\u6D88\u606F\u6D89\u53CA\u4E00\u6B21\u6162 DB \u6216 RPC \u8C03\u7528\uFF0C\u6574\u6279\u8017\u65F6\u5C31\u4F1A\u7A81\u7834 max.poll.interval.ms\uFF0C\u6D88\u8D39\u8005\u88AB\u5F3A\u5236\u8E22\u51FA\u7EC4\u89E6\u53D1\u98CE\u66B4\u5F0F Rebalance\u3002",
          remediation: "\u8C03\u5C0F max-poll-records\uFF08\u5982 50\u2013100\uFF09\u6216\u8C03\u5927 max.poll.interval.ms\uFF0C\u786E\u4FDD\u6700\u574F\u6279\u6B21\u8017\u65F6\u7559\u6709\u5B89\u5168\u4F59\u91CF\u3002",
          verifyCmd: "kafka-consumer-groups.sh --describe --state --group <group> --bootstrap-server <host>",
          relatedTopicId: "mq"
        });
      }
    }
    if (autoOffsetReset?.toLowerCase() === "latest") {
      findings.push({
        nodeId: "mq",
        ruleId: "mq-kafka-offset-latest",
        severity: "info",
        group: "\u4F4D\u70B9\u8BED\u4E49",
        location: "auto-offset-reset",
        title: "\u65B0\u6D88\u8D39\u7EC4\u4F4D\u70B9\u7B56\u7565\u4E3A latest\uFF0C\u4E0A\u7EBF\u524D\u5DF2\u5199\u5165\u7684\u6D88\u606F\u4F1A\u88AB\u8DF3\u8FC7",
        evidence: "auto-offset-reset=latest",
        why: "\u9996\u6B21\u4E0A\u7EBF\u65B0\u6D88\u8D39\u7EC4\u6216\u4F4D\u70B9\u8FC7\u671F\u91CD\u5EFA\u65F6\uFF0Clatest \u4F1A\u4ECE\u5F53\u524D\u5C3E\u90E8\u5F00\u59CB\u6D88\u8D39\uFF0C\u53EF\u80FD\u6F0F\u6389\u5386\u53F2\u5F85\u5904\u7406\u4E8B\u4EF6\u3002",
        remediation: "\u9700\u5168\u91CF/\u96F6\u4E22\u5931\u8BED\u4E49\u65F6\u786E\u8BA4\u4F7F\u7528 earliest\uFF08\u914D\u5408\u4E1A\u52A1\u5E42\u7B49\uFF09\uFF0C\u6216\u660E\u786E\u8BB0\u5F55 latest \u8C41\u514D\u539F\u56E0\u3002",
        verifyCmd: "kafka-consumer-groups.sh --describe --group <group> --bootstrap-server <host>",
        relatedTopicId: "mq"
      });
    }
  }
  if (hasRabbit) {
    if (confirmType?.toLowerCase() === "none" || pubReturns?.toLowerCase() === "false") {
      findings.push({
        nodeId: "mq",
        ruleId: "mq-rabbit-publisher-confirm",
        severity: "critical",
        group: "\u6D88\u606F\u9632\u4E22\u5931",
        location: "spring.rabbitmq",
        title: "RabbitMQ \u672A\u5F00\u542F correlated \u53D1\u5E03\u786E\u8BA4\u6216 returns \u56DE\u8C03",
        evidence: `confirm-type=${confirmType ?? "unset"}, returns=${pubReturns ?? "unset"}`,
        why: "\u8DEF\u7531\u952E\u4E0D\u5339\u914D\u6216 Broker \u5199\u5165\u5931\u8D25\u65F6\u6D88\u606F\u4F1A\u88AB\u9759\u9ED8\u4E22\u5F03\uFF0C\u751F\u4EA7\u7AEF\u65E0\u4ECE\u611F\u77E5\u548C\u8865\u507F\u3002",
        remediation: "\u542F\u7528 publisher-confirm-type: correlated \u4E0E publisher-returns: true\uFF0C\u5E76\u914D\u7F6E mandatory: true\u3002",
        verifyCmd: "rabbitmqctl list_queues name messages_ready messages_unacknowledged",
        relatedTopicId: "rabbitmq"
      });
    }
    if (ackMode && (ackMode.toLowerCase() === "auto" || ackMode.toLowerCase() === "none")) {
      findings.push({
        nodeId: "mq",
        ruleId: "mq-rabbit-ack-mode",
        severity: "warn",
        group: "\u6D88\u8D39\u53EF\u9760\u6027",
        location: "listener.simple.acknowledge-mode",
        title: `RabbitMQ \u786E\u8BA4\u6A21\u5F0F\u4E3A ${ackMode}\uFF0C\u5EFA\u8BAE\u663E\u5F0F manual \u786E\u8BA4`,
        evidence: `acknowledge-mode=${ackMode}`,
        why: "none \u6A21\u5F0F\u53D1\u5373\u786E\u8BA4\uFF0C\u6613\u4E22\u6D88\u606F\uFF1Bauto \u6A21\u5F0F\u9047\u5230\u672A\u6355\u83B7\u5F02\u5E38\u53EF\u80FD\u89E6\u53D1\u65E0\u9650\u5FEB\u901F\u91CD\u6295\u6253\u6EE1 CPU\u3002",
        remediation: "\u5207\u6362\u4E3A manual \u5E76\u5728\u4E1A\u52A1\u4E8B\u52A1\u6210\u529F\u540E basicAck\uFF0C\u5931\u8D25\u7ED3\u5408\u6709\u9650\u91CD\u8BD5\u8FDB\u5165\u6B7B\u4FE1\u4EA4\u6362\u673A\uFF08DLX\uFF09\u3002",
        verifyCmd: "rabbitmqctl list_consumers",
        relatedTopicId: "rabbitmq"
      });
    }
    if (prefetch != null && (prefetch === 0 || prefetch > 250)) {
      findings.push({
        nodeId: "mq",
        ruleId: "mq-rabbit-prefetch",
        severity: "critical",
        group: "\u6D88\u8D39\u7A33\u5B9A\u6027",
        location: "listener.simple.prefetch",
        title: prefetch === 0 ? "RabbitMQ prefetch=0\uFF08\u65E0\u754C\uFF09\uFF0C\u5806\u79EF\u6D88\u606F\u4F1A\u77AC\u95F4\u6253\u7206\u6D88\u8D39\u7AEF JVM \u5806" : `RabbitMQ prefetch=${prefetch} \u8FC7\u9AD8\uFF0C\u5355\u8282\u70B9\u6613\u5185\u5B58\u5806\u79EF\u4E0E\u8D1F\u8F7D\u4E0D\u5747`,
        evidence: `prefetch=${prefetch}`,
        why: "\u65E0\u754C\u9884\u53D6\u4F1A\u628A\u961F\u5217\u91CC\u6240\u6709\u79EF\u538B\u6D88\u606F\u4E00\u6B21\u6027\u63A8\u5165\u6D88\u8D39\u7AEF\u5185\u5B58\uFF0C\u76F4\u63A5\u5F15\u53D1 OOMKilled \u4E0E\u961F\u5217\u6D88\u606F\u518D\u6B21\u56DE\u5230 ready \u5FAA\u73AF\u5D29\u76D8\u3002",
        remediation: "\u5C06 prefetch \u6536\u7D27\u81F3 10\u2013100\uFF08\u6162\u6D88\u8D39\u63A5\u53E3\u5EFA\u8BAE 1\u201320\uFF09\u3002",
        verifyCmd: "rabbitmqctl list_queues name messages consumers",
        relatedTopicId: "rabbitmq"
      });
    }
  }
  const order = { critical: 0, warn: 1, info: 2 };
  findings.sort((a, b) => order[a.severity] - order[b.severity]);
  const counts = {
    critical: findings.filter((f) => f.severity === "critical").length,
    warn: findings.filter((f) => f.severity === "warn").length,
    info: findings.filter((f) => f.severity === "info").length
  };
  const triggered = new Set(findings.map((f) => f.ruleId)).size;
  return {
    broker,
    keyCount: entries.length,
    findings,
    counts,
    passedRuleCount: Math.max(0, MQ_TOTAL_RULES - triggered),
    totalRuleCount: MQ_TOTAL_RULES,
    facts: {
      broker,
      acks,
      autoCommitEnabled,
      maxPollRecords,
      maxPollIntervalMs,
      prefetch,
      publisherConfirmEnabled: confirmType?.toLowerCase() === "correlated"
    },
    notices: []
  };
}
function buildMqNodeSummary(result) {
  const hasError = result.notices.some((n) => n.level === "error");
  if (result.keyCount === 0 && !hasError) {
    return {
      nodeId: "mq",
      status: "idle",
      counts: { critical: 0, warn: 0, info: 0 },
      passedRuleCount: 0,
      totalRuleCount: MQ_TOTAL_RULES,
      headline: "\u5F85\u8F7D\u5165 Kafka / RabbitMQ \u914D\u7F6E",
      findings: [],
      hasError: false
    };
  }
  if (hasError) {
    return {
      nodeId: "mq",
      status: "error",
      counts: result.counts,
      passedRuleCount: 0,
      totalRuleCount: MQ_TOTAL_RULES,
      headline: result.notices[0]?.message ?? "MQ \u914D\u7F6E\u89E3\u6790\u5931\u8D25",
      findings: [],
      hasError: true
    };
  }
  const bName = result.broker === "both" ? "Kafka + RabbitMQ" : result.broker === "kafka" ? "Kafka" : result.broker === "rabbitmq" ? "RabbitMQ" : "MQ";
  return {
    nodeId: "mq",
    status: result.counts.critical > 0 || result.counts.warn > 0 ? "risk" : "pass",
    counts: result.counts,
    passedRuleCount: result.passedRuleCount,
    totalRuleCount: result.totalRuleCount,
    headline: `${bName} \xB7 ${result.keyCount} \u9879\u914D\u7F6E${result.facts?.maxPollRecords ? ` \xB7 poll ${result.facts.maxPollRecords}` : ""}${result.facts?.prefetch != null ? ` \xB7 prefetch ${result.facts.prefetch}` : ""}`,
    findings: result.findings.map((f) => ({
      ruleId: f.ruleId,
      severity: f.severity,
      group: f.group,
      location: f.location,
      title: f.title
    })),
    hasError: false
  };
}
function buildMqMarkdownReport(result) {
  const lines = [
    "# Dancing Java \xB7 MQ \u6D88\u8D39\u4E0E\u53EF\u9760\u6027\u4F53\u68C0\u62A5\u544A",
    "",
    `- Broker\uFF1A${result.broker} \xB7 \u914D\u7F6E\u9879\uFF1A${result.keyCount} \xB7 \u98CE\u9669\u5408\u8BA1\uFF1A\u4E25\u91CD ${result.counts.critical} \xB7 \u9AD8\u5371 ${result.counts.warn} \xB7 \u5EFA\u8BAE ${result.counts.info}`,
    ""
  ];
  if (result.findings.length === 0) {
    lines.push("> \u672A\u68C0\u6D4B\u5230\u663E\u8457 MQ \u914D\u7F6E\u98CE\u9669\u3002");
  } else {
    for (const f of result.findings) {
      const sev = f.severity === "critical" ? "\u4E25\u91CD" : f.severity === "warn" ? "\u9AD8\u5371" : "\u5EFA\u8BAE";
      lines.push(`## [${sev}] ${f.title}`, `- \u89C4\u5219\uFF1A\`${f.ruleId}\` \xB7 \u8BC1\u636E\uFF1A\`${f.evidence}\``, `- \u5EFA\u8BAE\uFF1A${f.remediation}`, "");
    }
  }
  return lines.join("\n");
}

// src/lib/nodeReportAdapters.ts
function adaptK8sResult(k8) {
  const pm = k8.memoryBudgets[0] ?? null;
  const ps = k8.shutdownBudgets[0] ?? null;
  const hasError = k8.notices.some((n) => n.level === "error");
  const status = k8.workloadCount === 0 && !hasError ? "idle" : hasError ? "error" : k8.counts.critical > 0 || k8.counts.warn > 0 ? "risk" : "pass";
  return {
    hasError,
    summary: {
      nodeId: "k8s",
      status,
      counts: k8.counts,
      passedRuleCount: k8.passedRuleCount,
      totalRuleCount: k8.totalRuleCount,
      headline: status === "idle" ? "\u5F85\u8F7D\u5165 K8s YAML" : hasError ? k8.notices.find((n) => n.level === "error")?.message ?? "YAML \u89E3\u6790\u5931\u8D25" : `${k8.workloadCount} \u5DE5\u4F5C\u8D1F\u8F7D \xB7 \u505C\u673A ${ps ? `${ps.serialTotalSec}/${ps.gracePeriodSec}s` : "-"}`,
      findings: k8.findings.map((f) => ({
        ruleId: f.ruleId,
        severity: f.severity,
        group: f.group,
        location: `${f.workloadName} (\u7B2C ${f.line} \u884C)`,
        title: f.title
      })),
      hasError
    },
    facts: k8.workloadCount > 0 ? {
      workloadCount: k8.workloadCount,
      terminationGracePeriodSec: ps?.gracePeriodSec ?? null,
      preStopSec: ps?.preStopSec ?? null,
      memoryLimitMi: pm?.limitMi ?? null,
      estimatedHeapMi: pm?.estimatedHeapMi ?? null,
      replicas: null,
      headroomMi: pm?.headroomMi ?? null,
      willSigkill: ps?.willSigkill ?? false
    } : null
  };
}
function adaptExplainResult(ex) {
  const hasError = ex.notices.some((n) => n.level === "error");
  const fullScanCount = ex.findings.filter((f) => f.ruleId === "full-table-scan").length;
  const status = ex.rows.length === 0 && !hasError ? "idle" : hasError ? "error" : ex.counts.critical > 0 || ex.counts.warn > 0 ? "risk" : "pass";
  return {
    hasError,
    summary: {
      nodeId: "explain",
      status,
      counts: ex.counts,
      passedRuleCount: ex.passedRuleCount,
      totalRuleCount: ex.totalRuleCount,
      headline: status === "idle" ? "\u5F85\u8F7D\u5165 EXPLAIN \u8F93\u51FA" : hasError ? ex.notices.find((n) => n.level === "error")?.message ?? "EXPLAIN \u89E3\u6790\u5931\u8D25" : `${ex.rows.length} \u6B65 \xB7 \u5168\u626B ${fullScanCount} \xB7 \u8986\u76D6 ${ex.coveringCount}`,
      findings: ex.findings.map((f) => ({
        ruleId: f.ruleId,
        severity: f.severity,
        group: f.group,
        location: f.table,
        title: f.title
      })),
      hasError
    },
    facts: ex.rows.length > 0 ? {
      rowCount: ex.rows.length,
      fullScanCount,
      hasJoinBuffer: ex.findings.some((f) => f.ruleId === "join-buffer"),
      coveringCount: ex.coveringCount,
      tableNames: Array.from(new Set(ex.rows.map((r) => r.table)))
    } : null
  };
}
function adaptJstackResult(js) {
  const hasError = js.notices.some((n) => n.level === "error");
  const status = js.totalThreads === 0 && !hasError ? "idle" : hasError ? "error" : js.counts.critical > 0 || js.counts.warn > 0 ? "risk" : "pass";
  return {
    hasError,
    summary: {
      nodeId: "jstack",
      status,
      counts: js.counts,
      passedRuleCount: Math.max(0, 5 - new Set(js.findings.map((f) => f.ruleId)).size),
      totalRuleCount: 5,
      headline: status === "idle" ? "\u5F85\u8F7D\u5165 jstack \u8F93\u51FA" : hasError ? js.notices.find((n) => n.level === "error")?.message ?? "jstack \u89E3\u6790\u5931\u8D25" : `${js.totalThreads} \u7EBF\u7A0B \xB7 \u6B7B\u9501 ${js.deadlocks.length} \xB7 BLOCKED ${js.stateCounts.BLOCKED}`,
      findings: js.findings.map((f) => ({
        ruleId: f.ruleId,
        severity: f.severity,
        group: f.group,
        location: f.group,
        title: f.title
      })),
      hasError
    },
    facts: js.totalThreads > 0 ? {
      totalThreads: js.totalThreads,
      blockedCount: js.stateCounts.BLOCKED,
      runnableCount: js.stateCounts.RUNNABLE,
      deadlockCount: js.deadlocks.length,
      maxWaitersOnSingleLock: js.lockHotspots[0]?.waiters.length ?? 0
    } : null
  };
}

// src/lib/preflightTypes.ts
var DIAGNOSTIC_NODE_ORDER = [
  "spring",
  "k8s",
  "docker",
  "jvm",
  "deps",
  "timeout",
  "mq",
  "gc",
  "jstack",
  "ddl",
  "explain",
  "java"
];
var DIAGNOSTIC_NODE_META = {
  spring: {
    id: "spring",
    label: "Spring Boot \u914D\u7F6E",
    shortLabel: "Spring \u914D\u7F6E",
    stage: "\u914D\u7F6E\u4E0E\u5BB9\u5668",
    sublabel: "Graceful \xB7 \u8FDE\u63A5\u6C60 \xB7 \u5B89\u5168",
    summaryHint: "\u540C\u6B65\u505C\u673A\u7A97\u53E3\u4E0E\u7EBF\u7A0B/\u8FDE\u63A5\u6C60\u53C2\u6570\u81F3 K8s \u4E0E\u8D85\u65F6\u8282\u70B9"
  },
  k8s: {
    id: "k8s",
    label: "K8s / JVM / Spring YAML",
    shortLabel: "K8s YAML",
    stage: "\u914D\u7F6E\u4E0E\u5BB9\u5668",
    sublabel: "14 \u89C4\u5219 \xB7 Diff \u8865\u4E01",
    summaryHint: "\u4F18\u96C5\u505C\u673A\u9884\u7B97\u3001cgroup \u5806\u5916\u5B89\u5168\u4F59\u91CF\u3001\u63A2\u9488\u4E0E PDB"
  },
  docker: {
    id: "docker",
    label: "Dockerfile \u955C\u50CF\u6784\u5EFA",
    shortLabel: "Dockerfile",
    stage: "\u914D\u7F6E\u4E0E\u5BB9\u5668",
    sublabel: "SIGTERM \xB7 \u975E root \xB7 \u5206\u5C42",
    summaryHint: "\u68C0\u6D4B shell ENTRYPOINT \u541E\u4FE1\u53F7\u3001root \u7528\u6237\u3001\u6D6E\u52A8\u6807\u7B7E\u4E0E\u51ED\u636E"
  },
  jvm: {
    id: "jvm",
    label: "JVM \u542F\u52A8\u53C2\u6570",
    shortLabel: "JVM \u53C2\u6570",
    stage: "\u914D\u7F6E\u4E0E\u5BB9\u5668",
    sublabel: "GC \u51B2\u7A81 \xB7 \u517C\u5BB9 \xB7 OOM \u53D6\u8BC1",
    summaryHint: "\u8BC6\u522B\u79FB\u9664\u53C2\u6570\u3001\u56DE\u6536\u5668\u51B2\u7A81\u3001\u8C03\u8BD5\u7AEF\u53E3\u4E0E\u5BB9\u5668\u5185\u5B58\u6BD4\u4F8B"
  },
  deps: {
    id: "deps",
    label: "Maven / Gradle \u4F9D\u8D56\u4F53\u68C0",
    shortLabel: "\u4F9D\u8D56\u4F53\u68C0",
    stage: "\u914D\u7F6E\u4E0E\u5BB9\u5668",
    sublabel: "\u9AD8\u5371\u57FA\u7EBF \xB7 \u51B2\u7A81 \xB7 Boot3",
    summaryHint: "\u9759\u6001\u7B5B\u67E5\u65E7\u7248\u9AD8\u5371\u57FA\u7EBF\u3001SLF4J \u591A\u7ED1\u5B9A\u4E0E javax/jakarta \u6DF7\u7528"
  },
  timeout: {
    id: "timeout",
    label: "\u5168\u94FE\u8DEF\u8D85\u65F6\u4E0E\u91CD\u8BD5\u9884\u7B97",
    shortLabel: "\u8D85\u65F6\u9884\u7B97",
    stage: "\u6D41\u91CF\u4E0E\u6D88\u606F",
    sublabel: "\u5BF9\u9F50\u6761 \xB7 \u91CD\u8BD5\u653E\u5927",
    summaryHint: "\u68C0\u6D4B\u4E0A\u6E38/\u4E0B\u6E38\u8D85\u65F6\u5012\u6302\u4E0E\u591A\u5C42\u91CD\u8BD5\u4E58\u6CD5\u96EA\u5D29"
  },
  mq: {
    id: "mq",
    label: "MQ \u6D88\u8D39\u4E0E\u53EF\u9760\u6027\u914D\u7F6E",
    shortLabel: "MQ \u914D\u7F6E",
    stage: "\u6D41\u91CF\u4E0E\u6D88\u606F",
    sublabel: "Kafka \xB7 RabbitMQ",
    summaryHint: "\u9632\u4E22\u6D88\u606F\u3001\u81EA\u52A8\u63D0\u4EA4\u3001Rebalance \u9884\u7B97\u4E0E\u65E0\u754C prefetch \u68C0\u67E5"
  },
  gc: {
    id: "gc",
    label: "GC \u65E5\u5FD7\u5206\u6790",
    shortLabel: "GC \u65E5\u5FD7",
    stage: "\u8FD0\u884C\u65F6\u4E0EGC",
    sublabel: "G1 / ZGC \xB7 \u505C\u987F\u5206\u5E03",
    summaryHint: "JDK 8\u201321 \u505C\u987F P95/P99\u3001Humongous\u3001Full GC \u8BCA\u65AD"
  },
  jstack: {
    id: "jstack",
    label: "jstack \u7EBF\u7A0B\u6808\u5206\u6790",
    shortLabel: "jstack",
    stage: "\u8FD0\u884C\u65F6\u4E0EGC",
    sublabel: "\u6B7B\u9501\u73AF \xB7 \u9501\u70ED\u70B9",
    summaryHint: "\u72B6\u6001\u5206\u5E03\u3001\u6B7B\u9501\u73AF\u68C0\u6D4B\u3001\u9501\u7ADE\u4E89\u5806\u79EF\u4E0E Arthas \u547D\u4EE4"
  },
  ddl: {
    id: "ddl",
    label: "MySQL DDL / \u8FC1\u79FB\u4F53\u68C0",
    shortLabel: "MySQL DDL",
    stage: "\u6570\u636E\u5B58\u50A8",
    sublabel: "\u9501\u8868\u98CE\u9669 \xB7 \u7D22\u5F15\u89C4\u8303",
    summaryHint: "Flyway/ALTER TABLE \u9501\u8868\u8BC4\u4F30\u3001\u5B57\u7B26\u96C6\u4E0E\u5197\u4F59\u7D22\u5F15"
  },
  explain: {
    id: "explain",
    label: "MySQL EXPLAIN \u8BCA\u65AD",
    shortLabel: "EXPLAIN",
    stage: "\u6570\u636E\u5B58\u50A8",
    sublabel: "\u8868\u683C / TSV / JSON",
    summaryHint: "\u5168\u8868\u626B\u63CF\u3001Join Buffer\u3001Filesort \u4E0E\u8986\u76D6\u7D22\u5F15\u68C0\u67E5"
  },
  java: {
    id: "java",
    label: "Java \u6E90\u7801\u9759\u6001\u4F53\u68C0",
    shortLabel: "Java \u6E90\u7801",
    stage: "\u8FD0\u884C\u65F6\u4E0EGC",
    sublabel: "\u4E8B\u52A1\u4EE3\u7406 \xB7 \u65E0\u754C\u6C60 \xB7 \u8D85\u65F6",
    summaryHint: "\u542F\u53D1\u5F0F\u626B\u63CF @Transactional \u81EA\u8C03\u7528\u3001RestTemplate \u65E0\u8D85\u65F6\u4E0E Executors OOM"
  }
};

// src/lib/preflightEngine.ts
function createIdleNodeSummary(nodeId) {
  return {
    nodeId,
    status: "idle",
    counts: { critical: 0, warn: 0, info: 0 },
    passedRuleCount: 0,
    totalRuleCount: 0,
    headline: "\u5F85\u8F7D\u5165\u914D\u7F6E\u6216\u65E5\u5FD7",
    findings: [],
    hasError: false
  };
}
function createInitialNodeSummaries() {
  return {
    spring: createIdleNodeSummary("spring"),
    k8s: createIdleNodeSummary("k8s"),
    docker: createIdleNodeSummary("docker"),
    jvm: createIdleNodeSummary("jvm"),
    deps: createIdleNodeSummary("deps"),
    timeout: createIdleNodeSummary("timeout"),
    mq: createIdleNodeSummary("mq"),
    gc: createIdleNodeSummary("gc"),
    jstack: createIdleNodeSummary("jstack"),
    ddl: createIdleNodeSummary("ddl"),
    explain: createIdleNodeSummary("explain"),
    java: createIdleNodeSummary("java")
  };
}
function evaluateCrossNodeConflicts(facts) {
  const conflicts = [];
  const { spring, k8s, docker, jvm, deps, timeout, mq, gc, ddl, explain, java } = facts;
  if (spring && k8s && k8s.workloadCount > 0 && k8s.terminationGracePeriodSec != null) {
    const springGrace = spring.gracefulEnabled ? spring.gracefulTimeoutSec ?? 30 : 0;
    const preStop = k8s.preStopSec ?? 0;
    const exitBuffer = 10;
    const needed = preStop + springGrace + exitBuffer;
    if (spring.gracefulEnabled && needed > k8s.terminationGracePeriodSec) {
      conflicts.push({
        id: "cross-shutdown-gap",
        severity: "critical",
        title: `Spring \u505C\u673A\u7A97\u53E3\u4E0E K8s \u5BBD\u9650\u671F\u51B2\u7A81\uFF08\u7F3A\u53E3 ${needed - k8s.terminationGracePeriodSec}s\uFF09`,
        nodes: ["spring", "k8s"],
        evidence: `preStop(${preStop}s) + Spring graceful(${springGrace}s) + \u9000\u51FA\u7F13\u51B2(${exitBuffer}s) = ${needed}s > terminationGracePeriodSeconds(${k8s.terminationGracePeriodSec}s)`,
        why: "Pod \u6536\u5230 SIGTERM \u540E\u4F1A\u5148\u4E32\u884C\u6267\u884C preStop\uFF0C\u518D\u8FDB\u5165 Spring \u4F18\u96C5\u505C\u673A\u9636\u6BB5\uFF1B\u603B\u8017\u65F6\u8D85\u51FA K8s \u5BBD\u9650\u671F\u5C06\u89E6\u53D1 SIGKILL \u5F3A\u6740\u5E76\u9020\u6210\u5728\u9014\u8BF7\u6C42 502\u3002",
        action: `\u5C06 K8s terminationGracePeriodSeconds \u4E0A\u8C03\u81F3\u81F3\u5C11 ${needed + 10}s\uFF0C\u6216\u540C\u6B65\u7F29\u51CF Spring timeout-per-shutdown-phase\u3002`
      });
    }
    if (!spring.gracefulEnabled && k8s.preStopSec != null && k8s.preStopSec > 0) {
      conflicts.push({
        id: "cross-spring-grace-disabled",
        severity: "warn",
        title: "K8s \u5DF2\u914D preStop\uFF0C\u4F46 Spring \u672A\u5F00\u542F server.shutdown=graceful",
        nodes: ["spring", "k8s"],
        evidence: `K8s preStop=${k8s.preStopSec}s, Spring gracefulEnabled=false`,
        why: "preStop \u4EC5\u89E3\u51B3\u65B0\u6D41\u91CF\u6458\u9664\u5EF6\u8FDF\uFF1B\u4E00\u65E6\u8FDB\u5165 SIGTERM \u9636\u6BB5\uFF0C\u672A\u5F00\u542F graceful shutdown \u7684 Tomcat \u4F1A\u7ACB\u5373\u5207\u65AD\u6B63\u5728\u5904\u7406\u7684\u8BF7\u6C42\u3002",
        action: "\u5728 application.yml \u4E2D\u663E\u5F0F\u5F00\u542F server.shutdown: graceful \u5E76\u8BBE\u7F6E\u5408\u7406\u7684 timeout-per-shutdown-phase\u3002"
      });
    }
  }
  if (spring?.tomcatMaxThreads && spring.hikariMaxPoolSize) {
    const ratio = spring.tomcatMaxThreads / spring.hikariMaxPoolSize;
    if (ratio > 20) {
      conflicts.push({
        id: "cross-pool-thread-mismatch",
        severity: "warn",
        title: `Tomcat \u7EBF\u7A0B\u6570\u4E0E HikariCP \u8FDE\u63A5\u6C60\u6BD4\u4F8B\u60AC\u6B8A\uFF08${Math.round(ratio)}:1\uFF09`,
        nodes: ["spring"],
        evidence: `tomcat.threads.max=${spring.tomcatMaxThreads} vs hikari.maximum-pool-size=${spring.hikariMaxPoolSize}`,
        why: "\u9AD8\u5E76\u53D1\u6162 SQL \u573A\u666F\u4E0B\uFF0C\u5927\u91CF Tomcat \u5DE5\u4F5C\u7EBF\u7A0B\u4F1A\u540C\u65F6\u963B\u585E\u7B49\u5F85\u6570\u636E\u5E93\u8FDE\u63A5\uFF0C\u961F\u5217\u5806\u79EF\u8FC5\u901F\u653E\u5927\u5C3E\u5EF6\u8FDF\u5E76\u89E6\u53D1\u8FDE\u9501\u8D85\u65F6\u3002",
        action: "\u6309\u5355\u5B9E\u4F8B\u771F\u5B9E\u5E76\u53D1\u4E0E SQL \u8017\u65F6\u538B\u6D4B\u6807\u5B9A\u8FDE\u63A5\u6C60\u5927\u5C0F\uFF0C\u540C\u65F6\u4E3A\u4E0A\u6E38\u6216\u4E1A\u52A1\u7EBF\u7A0B\u6C60\u8865\u5145\u8231\u58C1\u9694\u79BB\u4E0E\u5FEB\u901F\u5931\u8D25\u3002"
      });
    }
  }
  if (spring?.hikariConnTimeoutMs && timeout) {
    if (spring.hikariConnTimeoutMs > timeout.serviceReadTimeoutMs) {
      conflicts.push({
        id: "cross-hikari-exceeds-read-timeout",
        severity: "critical",
        title: "HikariCP \u53D6\u8FDE\u63A5\u8D85\u65F6\u9AD8\u4E8E\u670D\u52A1\u8BFB\u53D6\u8D85\u65F6\uFF0C\u5B58\u5728\u7EBF\u7A0B\u7A7A\u7B49\u6CC4\u6F0F",
        nodes: ["spring", "timeout"],
        evidence: `hikari.connection-timeout(${spring.hikariConnTimeoutMs}ms) > serviceReadTimeout(${timeout.serviceReadTimeoutMs}ms)`,
        why: "\u4E0A\u6E38\u6216\u670D\u52A1\u5C42\u5DF2\u7ECF\u8D85\u65F6\u8FD4\u56DE\u9519\u8BEF\uFF0C\u4F46\u4E0B\u6E38\u7EBF\u7A0B\u4ECD\u53EF\u80FD\u7EE7\u7EED\u963B\u585E\u7B49\u5F85\u6570\u636E\u5E93\u8FDE\u63A5\uFF0C\u653E\u5927\u96EA\u5D29\u3002",
        action: "\u5C06 hikari.connection-timeout \u6536\u7D27\u81F3\u660E\u663E\u5C0F\u4E8E\u670D\u52A1\u8BFB\u53D6\u8D85\u65F6\uFF08\u4E14\u4FDD\u7559 SQL \u6267\u884C\u9884\u7B97\uFF09\u3002"
      });
    }
  }
  if (timeout && spring?.hikariMaxPoolSize) {
    if (timeout.retryAmplificationFactor >= 6 && spring.hikariMaxPoolSize <= 20) {
      conflicts.push({
        id: "cross-retry-storm-db",
        severity: "critical",
        title: `\u591A\u5C42\u91CD\u8BD5\u653E\u5927 ${timeout.retryAmplificationFactor}\xD7 \u53E0\u52A0\u5C0F\u8FDE\u63A5\u6C60\uFF08${spring.hikariMaxPoolSize}\uFF09`,
        nodes: ["timeout", "spring"],
        evidence: `retryAmplification=${timeout.retryAmplificationFactor}\xD7, hikari.maximum-pool-size=${spring.hikariMaxPoolSize}`,
        why: "\u4E0B\u6E38\u77ED\u6682\u6296\u52A8\u65F6\uFF0C\u9010\u5C42\u91CD\u8BD5\u4F1A\u628A\u77AC\u65F6\u6D41\u91CF\u6210\u500D\u6253\u5230\u5BB9\u91CF\u6709\u9650\u7684\u6570\u636E\u5E93\u8FDE\u63A5\u6C60\uFF0C\u5BFC\u81F4\u6062\u590D\u7A97\u53E3\u88AB\u65E0\u9650\u62C9\u957F\u3002",
        action: "\u53EA\u4FDD\u7559\u5355\u5C42\u5E42\u7B49\u91CD\u8BD5\u5E76\u914D\u9000\u907F\u6296\u52A8\u4E0E\u91CD\u8BD5\u9884\u7B97\uFF0C\u907F\u514D\u7F51\u5173\u4E0E\u5FAE\u670D\u52A1\u5BA2\u6237\u7AEF\u53E0\u52A0\u91CD\u8BD5\u3002"
      });
    }
  }
  if (gc && k8s && k8s.memoryLimitMi != null && k8s.headroomMi != null) {
    const gcStressed = gc.fullGcCount > 0 || gc.evacuationFailureCount > 0 || gc.humongousRatioPct >= 10;
    const memTight = k8s.headroomMi < 512;
    if (gcStressed && memTight) {
      conflicts.push({
        id: "cross-gc-mem-headroom",
        severity: "critical",
        title: "GC \u5DF2\u51FA\u73B0\u5185\u5B58\u538B\u529B\u4E14 K8s \u5806\u5916\u5B89\u5168\u4F59\u91CF\u504F\u7D27",
        nodes: ["gc", "k8s"],
        evidence: `FullGC=${gc.fullGcCount}, EvacFail=${gc.evacuationFailureCount}, Humongous=${gc.humongousRatioPct}% vs K8s \u5806\u5916\u4F59\u91CF=${k8s.headroomMi}Mi`,
        why: "\u5728\u5BB9\u5668 cgroup \u5185\u5B58\u4F59\u91CF\u4E0D\u8DB3\u65F6\u8C03\u5927\u5806\u5360\u6BD4\u6216\u53D1\u751F Humongous \u7A81\u53D1\u5206\u914D\uFF0C\u6781\u6613\u76F4\u63A5\u89E6\u53D1 OOMKilled (Exit 137) \u800C\u6765\u4E0D\u53CA\u6253\u5370 HeapDump\u3002",
        action: "\u5148\u6269\u5BB9\u5BB9\u5668 limits.memory \u6216\u6536\u7D27 MaxRAMPercentage\uFF0C\u518D\u6392\u67E5\u5927\u5BF9\u8C61\u5206\u914D\u4E0E G1RegionSize\u3002"
      });
    }
  }
  if (ddl && ddl.lockingDdlCount > 0 && explain && explain.fullScanCount > 0) {
    conflicts.push({
      id: "cross-ddl-explain-order",
      severity: "warn",
      title: "\u540C\u6279\u53D1\u5E03\u540C\u65F6\u5B58\u5728\u9501\u8868\u98CE\u9669 DDL \u4E0E\u5168\u8868\u626B\u63CF\u67E5\u8BE2",
      nodes: ["ddl", "explain"],
      evidence: `DDL \u9501\u8868\u98CE\u9669=${ddl.lockingDdlCount} \u6761, EXPLAIN \u5168\u8868\u626B\u63CF=${explain.fullScanCount} \u6B65`,
      why: "\u82E5\u5148\u53D1\u5E03\u4F9D\u8D56\u65B0\u7D22\u5F15\u7684\u67E5\u8BE2\u6D41\u91CF\u800C DDL \u5C1A\u672A\u5728\u7EBF\u5B8C\u6210\uFF0C\u6216\u5728\u7EBF\u6539\u8868\u671F\u95F4\u906D\u9047\u5927\u8868\u5168\u626B\uFF0C\u4F1A\u4EA7\u751F\u957F\u4E8B\u52A1\u963B\u585E\u4E0E Metadata Lock \u5806\u79EF\u3002",
      action: "\u4E25\u683C\u6309 Expand-Contract \u987A\u5E8F\u53D1\u5E03\uFF1A\u4F4E\u5CF0\u671F\u5148\u901A\u8FC7 Online DDL \u5B8C\u6210\u7D22\u5F15/\u5217\u53D8\u66F4\uFF0C\u518D\u7070\u5EA6\u53D1\u5E03\u65B0\u7248\u67E5\u8BE2\u4EE3\u7801\u3002"
    });
  }
  if (docker?.isShellEntrypoint && (spring?.gracefulEnabled || k8s && k8s.workloadCount > 0)) {
    const impacted = ["docker"];
    if (spring?.gracefulEnabled) impacted.push("spring");
    if (k8s && k8s.workloadCount > 0) impacted.push("k8s");
    conflicts.push({
      id: "cross-docker-shell-sigterm",
      severity: "critical",
      title: "Dockerfile shell \u5F62\u5F0F ENTRYPOINT \u4F1A\u62E6\u622A SIGTERM\uFF0C\u4EE4\u4F18\u96C5\u505C\u673A\u914D\u7F6E\u5931\u6548",
      nodes: impacted,
      evidence: `docker.isShellEntrypoint=true${spring?.gracefulEnabled ? ", spring.gracefulEnabled=true" : ""}${k8s?.terminationGracePeriodSec != null ? `, k8s.grace=${k8s.terminationGracePeriodSec}s` : ""}`,
      why: "\u5373\u4FBF Spring \u5DF2\u5F00\u542F graceful \u4E14 K8s \u914D\u7F6E\u4E86\u5BBD\u9650\u671F\uFF0C/bin/sh -c \u4F5C\u4E3A PID 1 \u4E0D\u4F1A\u8F6C\u53D1 SIGTERM \u7ED9 java \u8FDB\u7A0B\uFF0C\u53D1\u5E03\u6EDA\u52A8\u5FC5\u7B49\u8D85\u65F6\u5F3A\u6740\u3002",
      action: '\u5C06 Dockerfile ENTRYPOINT \u6539\u4E3A JSON exec \u6570\u7EC4\u5F62\u5F0F\uFF1AENTRYPOINT ["java", ..., "-jar", "/app/app.jar"]\u3002'
    });
  }
  if (docker?.jdkMajorHint != null && jvm) {
    if (docker.jdkMajorHint >= 17 && (jvm.hasLegacyGcLog || jvm.collector === "CMS")) {
      conflicts.push({
        id: "cross-docker-jvm-jdk-mismatch",
        severity: "critical",
        title: `Dockerfile \u955C\u50CF\u4E3A JDK ${docker.jdkMajorHint}\uFF0C\u4F46 JVM \u53C2\u6570\u542B JDK 8 \u4E13\u5C5E/\u5DF2\u79FB\u9664\u9009\u9879`,
        nodes: ["docker", "jvm"],
        evidence: `imageJdk=${docker.jdkMajorHint}, collector=${jvm.collector}, hasLegacyGcLog=${jvm.hasLegacyGcLog}`,
        why: "JDK 17+ \u5DF2\u79FB\u9664 CMS \u4E0E PrintGCDetails\uFF0C\u5BB9\u5668\u542F\u52A8\u65F6 JVM \u4F1A\u76F4\u63A5\u4EE5 Unrecognized VM option \u9000\u51FA\u3002",
        action: "\u79FB\u9664 CMS/PermSize/PrintGCDetails\uFF0C\u5207\u6362\u81F3 -XX:+UseG1GC \u4E0E -Xlog:gc*\u3002"
      });
    } else if (docker.jdkMajorHint === 8 && (jvm.hasUnifiedGcLog || jvm.collector === "ZGC")) {
      conflicts.push({
        id: "cross-docker-jvm-jdk-mismatch",
        severity: "critical",
        title: "Dockerfile \u955C\u50CF\u4E3A JDK 8\uFF0C\u4F46 JVM \u53C2\u6570\u4F7F\u7528\u4E86 JDK 9+/11+ \u9009\u9879",
        nodes: ["docker", "jvm"],
        evidence: `imageJdk=8, collector=${jvm.collector}, hasUnifiedGcLog=${jvm.hasUnifiedGcLog}`,
        why: "JDK 8 \u4E0D\u8BC6\u522B -Xlog:gc* \u6216 ZGC\uFF0C\u76F4\u63A5\u542F\u52A8\u5FC5\u7136\u62A5\u9519\u3002",
        action: "\u5347\u7EA7\u57FA\u7840\u955C\u50CF\u81F3 Temurin 17/21\uFF0C\u6216\u56DE\u9000\u4E3A JDK 8 \u517C\u5BB9\u53C2\u6570\u3002"
      });
    }
  }
  if (jvm && k8s && k8s.memoryLimitMi != null && k8s.memoryLimitMi > 0) {
    const estHeap = jvm.xmxMi ?? (jvm.maxRamPercentage != null ? Math.round(k8s.memoryLimitMi * jvm.maxRamPercentage / 100) : null);
    if (estHeap != null) {
      const gap = k8s.memoryLimitMi - estHeap;
      if (gap < 512) {
        conflicts.push({
          id: "cross-jvm-k8s-headroom",
          severity: "critical",
          title: `JVM \u5806\u4E0A\u9650\uFF08${estHeap}Mi\uFF09\u903C\u8FD1 K8s \u5185\u5B58\u9650\u989D\uFF08${k8s.memoryLimitMi}Mi\uFF09`,
          nodes: ["jvm", "k8s"],
          evidence: `jvmHeap=${estHeap}Mi, k8s.limit=${k8s.memoryLimitMi}Mi, headroom=${gap}Mi (< 512Mi)`,
          why: "Metaspace\u3001\u7EBF\u7A0B\u6808\u3001DirectBuffer \u4E0E CodeCache \u4ECD\u9700\u6570\u767E MiB \u5806\u5916\u7A7A\u95F4\uFF0C\u4F59\u91CF\u4E0D\u8DB3\u6613\u89E6\u53D1 OOMKilled (Exit 137)\u3002",
          action: "\u8C03\u4F4E -Xmx / MaxRAMPercentage \u81F3 65%\u201375%\uFF0C\u6216\u540C\u6B65\u6269\u5BB9 K8s limits.memory\u3002"
        });
      }
    }
  }
  if (jvm && gc) {
    if (jvm.collector !== "Unknown" && gc.collectorType !== "Unknown" && jvm.collector !== gc.collectorType) {
      conflicts.push({
        id: "cross-jvm-gc-mismatch",
        severity: "warn",
        title: `JVM \u914D\u7F6E\u56DE\u6536\u5668\uFF08${jvm.collector}\uFF09\u4E0E GC \u65E5\u5FD7\u5B9E\u9645\u56DE\u6536\u5668\uFF08${gc.collectorType}\uFF09\u4E0D\u4E00\u81F4`,
        nodes: ["jvm", "gc"],
        evidence: `jvm.collector=${jvm.collector} vs gcLog.collector=${gc.collectorType}`,
        why: "\u53EF\u80FD\u662F\u73AF\u5883\u53D8\u91CF\u8986\u76D6\u3001\u542F\u52A8\u811A\u672C\u672A\u751F\u6548\u6216\u7C98\u8D34\u4E86\u975E\u540C\u4E00\u96C6\u7FA4\u7684\u65E5\u5FD7\u6837\u672C\uFF0C\u5BFC\u81F4\u8C03\u4F18\u7ED3\u8BBA\u5931\u6548\u3002",
        action: "\u5728\u76EE\u6807 Pod \u6267\u884C jcmd 1 VM.flags \u786E\u8BA4\u771F\u5B9E\u751F\u6548\u7684\u56DE\u6536\u5668\u540E\u518D\u5BF9\u7167\u5206\u6790\u3002"
      });
    } else if (gc.fullGcCount > 0 && !jvm.hasHeapDump) {
      conflicts.push({
        id: "cross-jvm-gc-mismatch",
        severity: "warn",
        title: `GC \u65E5\u5FD7\u5DF2\u51FA\u73B0 ${gc.fullGcCount} \u6B21 Full GC\uFF0C\u4F46 JVM \u53C2\u6570\u672A\u5F00\u542F HeapDump`,
        nodes: ["jvm", "gc"],
        evidence: `gc.fullGcCount=${gc.fullGcCount}, jvm.hasHeapDump=false`,
        why: "\u4E00\u65E6\u6076\u5316\u4E3A OOM\uFF0C\u73B0\u573A\u5185\u5B58\u5FEB\u7167\u65E0\u6CD5\u4FDD\u7559\uFF0C\u96BE\u4EE5\u5B9A\u4F4D\u6CC4\u6F0F\u5BF9\u8C61\u94FE\u3002",
        action: "\u8865\u5145 -XX:+HeapDumpOnOutOfMemoryError \u4E0E\u72EC\u7ACB\u7684 HeapDumpPath \u5B58\u50A8\u6302\u8F7D\u3002"
      });
    }
  }
  if (deps?.springBootMajor != null && deps.springBootMajor >= 3) {
    const badJdk = docker?.jdkMajorHint != null && docker.jdkMajorHint < 17 || jvm?.detectedJdkTarget != null && jvm.detectedJdkTarget < 17;
    if (badJdk) {
      const nodes = ["deps"];
      if (docker?.jdkMajorHint != null && docker.jdkMajorHint < 17) nodes.push("docker");
      if (jvm?.detectedJdkTarget != null && jvm.detectedJdkTarget < 17) nodes.push("jvm");
      conflicts.push({
        id: "cross-deps-boot3-jdk",
        severity: "critical",
        title: "Spring Boot 3.x \u4F9D\u8D56\u4E0E JDK < 17 \u73AF\u5883/\u53C2\u6570\u4E0D\u517C\u5BB9",
        nodes,
        evidence: `springBootMajor=${deps.springBootMajor}, dockerJdk=${docker?.jdkMajorHint ?? "unset"}, jvmTarget=${jvm?.detectedJdkTarget ?? "unset"}`,
        why: "Spring Boot 3 \u6700\u4F4E\u8981\u6C42 Java 17 \u5B57\u8282\u7801\u4E0E\u8FD0\u884C\u65F6\uFF0C\u4F7F\u7528 JDK 8/11 \u955C\u50CF\u6216\u5DF2\u79FB\u9664\u7684\u65E7 JVM \u53C2\u6570\u5747\u65E0\u6CD5\u6B63\u5E38\u542F\u52A8\u3002",
        action: "\u5C06 Dockerfile \u57FA\u7840\u955C\u50CF\u5347\u7EA7\u4E3A JDK 17/21\uFF0C\u5E76\u6E05\u7406\u65E7\u7248 JVM \u9009\u9879\u3002"
      });
    }
  }
  if (mq?.maxPollRecords && mq.maxPollIntervalMs && timeout?.serviceReadTimeoutMs) {
    const worstBatchMs = mq.maxPollRecords * timeout.serviceReadTimeoutMs;
    if (worstBatchMs > mq.maxPollIntervalMs) {
      conflicts.push({
        id: "cross-mq-timeout-rebalance",
        severity: "critical",
        title: "Kafka \u5355\u6279\u6700\u574F\u5904\u7406\u8017\u65F6\u8D85\u8FC7 max.poll.interval.ms\uFF0C\u5B58\u5728 Rebalance \u98CE\u66B4\u98CE\u9669",
        nodes: ["mq", "timeout"],
        evidence: `${mq.maxPollRecords} \u6761 \xD7 ${timeout.serviceReadTimeoutMs}ms = ${worstBatchMs}ms > max.poll.interval.ms(${mq.maxPollIntervalMs}ms)`,
        why: "\u4E0B\u6E38\u63A5\u53E3\u4E00\u65E6\u63A5\u8FD1\u8D85\u65F6\u8FB9\u754C\uFF0C\u5355\u4E2A\u6D88\u8D39\u7EBF\u7A0B\u5728\u6279\u5904\u7406\u5B8C\u6BD5\u524D\u5C31\u4F1A\u9519\u8FC7 poll \u5468\u671F\uFF0C\u88AB Broker \u79FB\u51FA\u6D88\u8D39\u7EC4\u5F15\u53D1\u53CD\u590D\u91CD\u5E73\u8861\u4E0E\u91CD\u590D\u6D88\u8D39\u3002",
        action: "\u964D\u4F4E max-poll-records\u3001\u7F29\u77ED\u4E0B\u6E38\u8BFB\u53D6\u8D85\u65F6\uFF0C\u6216\u6309\u5B9E\u6D4B\u8017\u65F6\u5408\u7406\u653E\u5BBD max.poll.interval.ms\u3002"
      });
    }
  }
  if (mq && mq.broker !== "unknown" && spring && !spring.gracefulEnabled) {
    conflicts.push({
      id: "cross-mq-spring-grace",
      severity: "warn",
      title: "\u5B58\u5728\u6D3B\u8DC3 MQ \u6D88\u8D39\u914D\u7F6E\uFF0C\u4F46 Spring \u672A\u5F00\u542F\u4F18\u96C5\u505C\u673A",
      nodes: ["mq", "spring"],
      evidence: `broker=${mq.broker}, spring.gracefulEnabled=false`,
      why: "\u6EDA\u52A8\u53D1\u5E03\u65F6\u6D88\u8D39\u7AEF\u53EF\u80FD\u5728\u4E2D\u9014\u76F4\u63A5\u4E2D\u65AD\u4E1A\u52A1\u4E8B\u52A1\u6216\u6765\u4E0D\u53CA\u63D0\u4EA4 ack\uFF0C\u9020\u6210\u91CD\u590D\u6D88\u8D39\u4E0E\u77ED\u6682\u79EF\u538B\u3002",
      action: "\u5728 application.yml \u5F00\u542F server.shutdown: graceful\uFF0C\u786E\u4FDD\u76D1\u542C\u5BB9\u5668\u6709\u8DB3\u591F\u65F6\u95F4\u5B8C\u6210\u5728\u9014\u6D88\u606F\u5904\u7406\u3002"
    });
  }
  if (java && java.restTemplateNoTimeoutCount > 0 && timeout) {
    conflicts.push({
      id: "cross-java-resttemplate-timeout",
      severity: "critical",
      title: `\u6E90\u7801\u542B ${java.restTemplateNoTimeoutCount} \u5904\u65E0\u8D85\u65F6 RestTemplate\uFF0C\u7ED5\u8FC7\u8D85\u65F6\u9884\u7B97\u62A4\u680F`,
      nodes: ["java", "timeout"],
      evidence: `java.restTemplateNoTimeoutCount=${java.restTemplateNoTimeoutCount}, serviceReadTimeoutMs=${timeout.serviceReadTimeoutMs}`,
      why: "\u5373\u4FBF\u7F51\u5173\u548C\u94FE\u8DEF\u9884\u7B97\u8BBE\u8BA1\u4E86\u9012\u51CF\u8D85\u65F6\uFF0C\u4E0B\u6E38\u4E1A\u52A1\u4EE3\u7801\u82E5\u4F7F\u7528\u65E0\u53C2 new RestTemplate() \u4ECD\u4F1A\u5728\u5BF9\u7AEF\u60AC\u6302\u65F6\u65E0\u9650\u5360\u7528\u7EBF\u7A0B\u3002",
      action: "\u7EDF\u4E00\u901A\u8FC7 RestTemplateBuilder \u6216\u5E26\u8D85\u65F6 Factory \u7684 Spring Bean \u6CE8\u5165 HTTP \u5BA2\u6237\u7AEF\uFF0C\u5E76\u4E0E\u94FE\u8DEF\u9884\u7B97\u8868\u4FDD\u6301\u4E00\u81F4\u3002"
    });
  }
  if (java && java.unboundedPoolCount > 0 && k8s && k8s.headroomMi != null && k8s.headroomMi < 512) {
    conflicts.push({
      id: "cross-java-pool-k8s-oom",
      severity: "critical",
      title: "\u65E0\u754C\u7EBF\u7A0B\u6C60/\u961F\u5217\u53E0\u52A0 K8s \u7D27\u5F20\u5185\u5B58\u4F59\u91CF\uFF0C\u6781\u6613\u89E6\u53D1 OOMKilled",
      nodes: ["java", "k8s"],
      evidence: `java.unboundedPoolCount=${java.unboundedPoolCount}, k8s.headroomMi=${k8s.headroomMi}Mi`,
      why: "\u65E0\u754C\u961F\u5217\u5806\u5185\u79EF\u538B\u6216\u65E0\u9650\u521B\u5EFA\u7EBF\u7A0B\u5806\u6808\u4F1A\u540C\u65F6\u6D88\u8017\u5806\u4E0E\u5806\u5916\u5185\u5B58\uFF0C\u5728\u5BB9\u5668 cgroup \u88D5\u91CF\u504F\u4F4E\u65F6\u76F4\u63A5\u89E6\u53D1 Exit 137\u3002",
      action: "\u5C06 Executors \u5DE5\u5382\u6539\u4E3A\u6709\u754C ThreadPoolExecutor\uFF0C\u5E76\u540C\u6B65\u590D\u6838\u5BB9\u5668 limits.memory \u4E0E MaxRAMPercentage\u3002"
    });
  }
  const order = { critical: 0, warn: 1, info: 2 };
  conflicts.sort((a, b) => order[a.severity] - order[b.severity]);
  return conflicts;
}
function buildUnifiedPreflightReport(nodes, facts, conflicts) {
  let critical = 0;
  let warn = 0;
  let info = 0;
  let checkedNodeCount = 0;
  for (const id of DIAGNOSTIC_NODE_ORDER) {
    const n = nodes[id];
    if (n.status !== "idle") checkedNodeCount++;
    critical += n.counts.critical;
    warn += n.counts.warn;
    info += n.counts.info;
  }
  for (const c of conflicts) {
    if (c.severity === "critical") critical++;
    else if (c.severity === "warn") warn++;
    else info++;
  }
  return {
    schemaVersion: "1.0",
    generatedAt: (/* @__PURE__ */ new Date()).toISOString(),
    checkedNodeCount,
    totalNodeCount: DIAGNOSTIC_NODE_ORDER.length,
    counts: { critical, warn, info },
    nodes,
    conflicts,
    facts
  };
}
function buildPreflightMarkdownReport(report) {
  const lines = [
    "# Dancing Java \xB7 \u53D1\u5E03\u4F53\u68C0\u6E05\u5355\uFF08Pre-flight Check\uFF09",
    "",
    `- \u751F\u6210\u65F6\u95F4\uFF1A\`${report.generatedAt}\``,
    `- \u5DF2\u4F53\u68C0\u8282\u70B9\uFF1A${report.checkedNodeCount}/${report.totalNodeCount}`,
    `- \u98CE\u9669\u5408\u8BA1\uFF1A\u4E25\u91CD ${report.counts.critical} \xB7 \u9AD8\u5371 ${report.counts.warn} \xB7 \u5EFA\u8BAE ${report.counts.info}`,
    `- \u8DE8\u8282\u70B9\u51B2\u7A81\uFF1A${report.conflicts.length} \u9879`,
    "",
    "## \u4E00\u3001\u8DE8\u8282\u70B9\u8054\u52A8\u51B2\u7A81",
    ""
  ];
  if (report.conflicts.length === 0) {
    lines.push("> \u5F53\u524D\u5DF2\u8F7D\u5165\u8282\u70B9\u95F4\u672A\u68C0\u6D4B\u5230\u8DE8\u5C42\u53C2\u6570\u51B2\u7A81\u3002", "");
  } else {
    for (const c of report.conflicts) {
      const sev = c.severity === "critical" ? "\u4E25\u91CD" : c.severity === "warn" ? "\u9AD8\u5371" : "\u5EFA\u8BAE";
      lines.push(
        `### [${sev}] ${c.title}`,
        `- \u6D89\u53CA\u8282\u70B9\uFF1A${c.nodes.map((n) => DIAGNOSTIC_NODE_META[n].shortLabel).join(" \xD7 ")}`,
        `- \u8BC1\u636E\uFF1A\`${c.evidence}\``,
        `- \u5EFA\u8BAE\uFF1A${c.action}`,
        ""
      );
    }
  }
  lines.push("## \u4E8C\u3001\u5404\u8282\u70B9\u68C0\u67E5\u77E9\u9635", "", "| \u8282\u70B9 | \u72B6\u6001 | \u4E25\u91CD | \u9AD8\u5371 | \u5EFA\u8BAE | \u6458\u8981 |", "| :--- | :--- | ---: | ---: | ---: | :--- |");
  for (const id of DIAGNOSTIC_NODE_ORDER) {
    const meta = DIAGNOSTIC_NODE_META[id];
    const n = report.nodes[id];
    const statusText = n.status === "idle" ? "\u672A\u8F7D\u5165" : n.status === "pass" ? "\u901A\u8FC7" : n.status === "error" ? "\u89E3\u6790\u9519\u8BEF" : "\u6709\u98CE\u9669";
    lines.push(`| ${meta.label} | ${statusText} | ${n.counts.critical} | ${n.counts.warn} | ${n.counts.info} | ${n.headline} |`);
  }
  lines.push("", "## \u4E09\u3001\u547D\u4E2D\u89C4\u5219\u660E\u7EC6\uFF08\u8131\u654F\uFF09", "");
  let hasFindings = false;
  for (const id of DIAGNOSTIC_NODE_ORDER) {
    const n = report.nodes[id];
    if (n.findings.length === 0) continue;
    hasFindings = true;
    lines.push(`### ${DIAGNOSTIC_NODE_META[id].label}`);
    for (const f of n.findings) {
      const sev = f.severity === "critical" ? "\u4E25\u91CD" : f.severity === "warn" ? "\u9AD8\u5371" : "\u5EFA\u8BAE";
      lines.push(`- [${sev}] \`${f.ruleId}\` (${f.location})\uFF1A${f.title}`);
    }
    lines.push("");
  }
  if (!hasFindings) {
    lines.push("> \u5F53\u524D\u6682\u65E0\u89C4\u5219\u547D\u4E2D\u9879\u3002", "");
  }
  lines.push("---", "\u8BF4\u660E\uFF1A\u672C\u62A5\u544A\u4EC5\u542B\u8131\u654F\u540E\u7684\u89C4\u5219\u5143\u6570\u636E\u4E0E\u6570\u5B57\u578B\u6307\u6807\uFF0C\u4E0D\u5305\u542B\u539F\u59CB\u914D\u7F6E\u3001SQL \u6216\u65E5\u5FD7\u6B63\u6587\u3002");
  return lines.join("\n");
}
function buildPreflightSanitizedSummary(report) {
  const header = `Dancing Java \u53D1\u5E03\u4F53\u68C0\u6458\u8981 \xB7 \u8282\u70B9 ${report.checkedNodeCount}/${report.totalNodeCount} \xB7 \u4E25\u91CD ${report.counts.critical} \xB7 \u9AD8\u5371 ${report.counts.warn} \xB7 \u5EFA\u8BAE ${report.counts.info} \xB7 \u8DE8\u8282\u70B9\u51B2\u7A81 ${report.conflicts.length}`;
  const conflictLines = report.conflicts.map(
    (c) => `- [\u51B2\u7A81/${c.severity === "critical" ? "\u4E25\u91CD" : "\u9AD8\u5371"}] ${c.id}: ${c.title}`
  );
  const nodeLines = DIAGNOSTIC_NODE_ORDER.filter((id) => report.nodes[id].status !== "idle").map((id) => {
    const n = report.nodes[id];
    return `- ${DIAGNOSTIC_NODE_META[id].shortLabel}: \u4E25\u91CD${n.counts.critical}/\u9AD8\u5371${n.counts.warn}/\u5EFA\u8BAE${n.counts.info}`;
  });
  return [header, ...conflictLines, ...nodeLines, "\uFF08\u5DF2\u8131\u654F\uFF0C\u4E0D\u542B\u539F\u59CB YAML/SQL/\u65E5\u5FD7/\u5BC6\u94A5\uFF09"].join("\n");
}
function projectToSanitizedSnapshot(report, label, meta) {
  const safeLabel = (label ?? "").trim().slice(0, 48) || `\u5FEB\u7167 ${(/* @__PURE__ */ new Date()).toLocaleString("zh-CN", { hour12: false })}`;
  const safeService = meta?.serviceName?.trim().slice(0, 40) || void 0;
  const safeVersion = meta?.appVersion?.trim().slice(0, 24) || void 0;
  const nodeCounts = {};
  for (const id of DIAGNOSTIC_NODE_ORDER) {
    const n = report.nodes[id];
    nodeCounts[id] = {
      status: n.status,
      critical: n.counts.critical,
      warn: n.counts.warn,
      info: n.counts.info
    };
  }
  return {
    id: `snap_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    label: safeLabel,
    ...safeService ? { serviceName: safeService } : {},
    ...safeVersion ? { appVersion: safeVersion } : {},
    savedAt: report.generatedAt,
    checkedNodeCount: report.checkedNodeCount,
    counts: {
      critical: report.counts.critical,
      warn: report.counts.warn,
      info: report.counts.info
    },
    nodeCounts,
    conflictIds: report.conflicts.map((c) => c.id),
    metrics: {
      ...report.facts.k8s ? {
        k8sGraceSec: report.facts.k8s.terminationGracePeriodSec,
        k8sPreStopSec: report.facts.k8s.preStopSec,
        k8sHeadroomMi: report.facts.k8s.headroomMi
      } : {},
      ...report.facts.spring ? {
        springGraceSec: report.facts.spring.gracefulTimeoutSec,
        hikariMaxPool: report.facts.spring.hikariMaxPoolSize,
        tomcatMaxThreads: report.facts.spring.tomcatMaxThreads
      } : {},
      ...report.facts.timeout ? { retryAmplification: report.facts.timeout.retryAmplificationFactor } : {},
      ...report.facts.gc ? {
        gcMaxPauseMs: report.facts.gc.maxPauseMs,
        gcP95PauseMs: report.facts.gc.p95PauseMs,
        gcFullGcCount: report.facts.gc.fullGcCount
      } : {},
      ...report.facts.ddl ? { ddlLockingCount: report.facts.ddl.lockingDdlCount } : {},
      ...report.facts.explain ? { explainFullScanCount: report.facts.explain.fullScanCount } : {},
      ...report.facts.jstack ? { jstackDeadlockCount: report.facts.jstack.deadlockCount } : {},
      ...report.facts.docker ? { dockerJdkMajor: report.facts.docker.jdkMajorHint } : {},
      ...report.facts.jvm ? {
        jvmXmxMi: report.facts.jvm.xmxMi,
        jvmMaxRamPct: report.facts.jvm.maxRamPercentage
      } : {},
      ...report.facts.deps ? {
        depsCount: report.facts.deps.dependencyCount,
        depsCriticalBaselineCount: report.facts.deps.criticalBaselineCount
      } : {},
      ...report.facts.mq ? {
        mqMaxPollRecords: report.facts.mq.maxPollRecords,
        mqPrefetch: report.facts.mq.prefetch
      } : {},
      ...report.facts.java ? {
        javaUnboundedPoolCount: report.facts.java.unboundedPoolCount,
        javaNoTimeoutCount: report.facts.java.restTemplateNoTimeoutCount
      } : {}
    }
  };
}
function sanitizeReportForExport(report, options = {}) {
  if (!options.stripTableNames) return report;
  const facts = { ...report.facts };
  if (facts.ddl) {
    facts.ddl = { ...facts.ddl, tableNames: facts.ddl.tableNames.map((_, idx) => `<table_${idx + 1}>`) };
  }
  if (facts.explain) {
    facts.explain = { ...facts.explain, tableNames: facts.explain.tableNames.map((_, idx) => `<table_${idx + 1}>`) };
  }
  const nodes = { ...report.nodes };
  for (const id of ["ddl", "explain"]) {
    if (nodes[id].findings.length > 0) {
      nodes[id] = {
        ...nodes[id],
        findings: nodes[id].findings.map((f) => ({ ...f, location: "<redacted>" }))
      };
    }
  }
  return { ...report, facts, nodes };
}

// src/lib/preflightSarif.ts
function isWaiverActive(entry, nowMs) {
  if (!entry.ruleId || !entry.reason?.trim() || !entry.owner?.trim() || !entry.expiresAt) return false;
  const parsed = Date.parse(entry.expiresAt);
  if (!Number.isFinite(parsed)) return false;
  const endMs = /^\d{4}-\d{2}-\d{2}$/.test(entry.expiresAt) ? parsed + 86399999 : parsed;
  return endMs >= nowMs;
}
function applyWaivers(report, waivers2, nowMs = Date.now()) {
  const activeMap = /* @__PURE__ */ new Map();
  const expiredWaivers = [];
  for (const w of waivers2) {
    if (!w || typeof w.ruleId !== "string") continue;
    if (isWaiverActive(w, nowMs)) {
      activeMap.set(w.ruleId, w);
    } else if (w.expiresAt && Number.isFinite(Date.parse(w.expiresAt))) {
      expiredWaivers.push(w);
    }
  }
  const appliedCounts = /* @__PURE__ */ new Map();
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
      critical: kept.filter((f) => f.severity === "critical").length,
      warn: kept.filter((f) => f.severity === "warn").length,
      info: kept.filter((f) => f.severity === "info").length
    };
    totalCritical += counts.critical;
    totalWarn += counts.warn;
    totalInfo += counts.info;
    const status = n.status === "idle" || n.status === "error" ? n.status : counts.critical > 0 || counts.warn > 0 ? "risk" : "pass";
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
    if (c.severity === "critical") totalCritical++;
    else if (c.severity === "warn") totalWarn++;
    else totalInfo++;
  }
  const appliedWaivers = [];
  for (const [ruleId, count] of appliedCounts.entries()) {
    const entry = activeMap.get(ruleId);
    if (entry) appliedWaivers.push({ entry, count });
  }
  return {
    filteredReport: {
      ...report,
      nodes,
      conflicts,
      counts: { critical: totalCritical, warn: totalWarn, info: totalInfo }
    },
    suppressedCount,
    expiredWaivers,
    appliedWaivers
  };
}
function toSarifLevel(sev) {
  if (sev === "critical") return "error";
  if (sev === "warn") return "warning";
  return "note";
}
function buildSarifReport(report, fileMap = {}) {
  const rulesMap = /* @__PURE__ */ new Map();
  const results = [];
  for (const id of DIAGNOSTIC_NODE_ORDER) {
    const n = report.nodes[id];
    for (const f of n.findings) {
      if (!rulesMap.has(f.ruleId)) {
        rulesMap.set(f.ruleId, {
          id: f.ruleId,
          shortDescription: { text: `[${DIAGNOSTIC_NODE_META[id].shortLabel}] ${f.title}` },
          defaultConfiguration: { level: toSarifLevel(f.severity) }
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
              region: { startLine }
            }
          }
        ]
      });
    }
  }
  for (const c of report.conflicts) {
    if (!rulesMap.has(c.id)) {
      rulesMap.set(c.id, {
        id: c.id,
        shortDescription: { text: `[\u8DE8\u8282\u70B9\u51B2\u7A81] ${c.title}` },
        defaultConfiguration: { level: toSarifLevel(c.severity) }
      });
    }
    const primaryNode = c.nodes[0];
    results.push({
      ruleId: c.id,
      level: toSarifLevel(c.severity),
      message: { text: `${c.title} \u2014 ${c.evidence} \xB7 ${c.action}` },
      locations: [
        {
          physicalLocation: {
            artifactLocation: { uri: fileMap[primaryNode] ?? `preflight/${primaryNode}` },
            region: { startLine: 1 }
          }
        }
      ]
    });
  }
  return {
    version: "2.1.0",
    $schema: "https://json.schemastore.org/sarif-2.1.0.json",
    runs: [
      {
        tool: {
          driver: {
            name: "Dancing Java Pre-flight Check",
            informationUri: "https://javaeer.github.io/dancing-java/",
            rules: Array.from(rulesMap.values())
          }
        },
        results
      }
    ]
  };
}

// src/lib/springConfigAnalyzer.ts
import { parseAllDocuments as parseAllDocuments3 } from "yaml";
var MAX_SPRING_BYTES = 256 * 1024;
var TOTAL_SPRING_RULES = 10;
function flattenObject2(obj, prefix = "", out = /* @__PURE__ */ new Map()) {
  if (!obj || typeof obj !== "object" || Array.isArray(obj)) {
    if (prefix) out.set(prefix.toLowerCase(), obj);
    return out;
  }
  for (const [k, v] of Object.entries(obj)) {
    const nextKey = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === "object" && !Array.isArray(v)) {
      flattenObject2(v, nextKey, out);
    } else {
      out.set(nextKey.toLowerCase(), v);
    }
  }
  return out;
}
function parseProperties(text) {
  const map = /* @__PURE__ */ new Map();
  for (const rawLine of text.replace(/\r\n/g, "\n").split("\n")) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#") || line.startsWith("!")) continue;
    const eqIdx = line.search(/[=:]/);
    if (eqIdx <= 0) continue;
    const key = line.slice(0, eqIdx).trim().toLowerCase();
    const val = line.slice(eqIdx + 1).trim();
    map.set(key, val);
  }
  return map;
}
function getStr(map, ...keys) {
  for (const k of keys) {
    const v = map.get(k.toLowerCase());
    if (v != null && String(v).trim() !== "") return String(v).trim();
  }
  return null;
}
function getBool(map, ...keys) {
  const s = getStr(map, ...keys);
  if (s === null) return null;
  if (s.toLowerCase() === "true") return true;
  if (s.toLowerCase() === "false") return false;
  return null;
}
function getNum(map, ...keys) {
  const s = getStr(map, ...keys);
  if (s === null) return null;
  const n = Number(s.replace(/,/g, ""));
  return Number.isFinite(n) ? n : null;
}
function parseDurationToSec(raw) {
  if (!raw) return null;
  const s = raw.trim().toLowerCase();
  if (/^\d+(\.\d+)?$/.test(s)) return Number(s);
  const m = s.match(/^(\d+(?:\.\d+)?)(ms|s|m|h)$/);
  if (!m) return null;
  const n = Number(m[1]);
  if (m[2] === "ms") return n / 1e3;
  if (m[2] === "s") return n;
  if (m[2] === "m") return n * 60;
  if (m[2] === "h") return n * 3600;
  return null;
}
function parseDurationToMs(raw) {
  if (!raw) return null;
  const s = raw.trim().toLowerCase();
  if (/^\d+(\.\d+)?$/.test(s)) return Number(s);
  const sec = parseDurationToSec(s);
  return sec != null ? Math.round(sec * 1e3) : null;
}
function parseSizeToMb(raw) {
  if (!raw) return null;
  const m = raw.trim().toUpperCase().match(/^(\d+(?:\.\d+)?)\s*(KB|MB|GB|B)?$/);
  if (!m) return null;
  const n = Number(m[1]);
  const unit = m[2] ?? "B";
  if (unit === "GB") return n * 1024;
  if (unit === "MB") return n;
  if (unit === "KB") return n / 1024;
  return n / (1024 * 1024);
}
var SENSITIVE_KEY_RE = /(password|passwd|secret|private-key|api-key|access-key|token)$/i;
function analyzeSpringConfig(rawInput) {
  const notices = [];
  const findings = [];
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return {
      format: "unknown",
      findings: [],
      notices: [],
      facts: null,
      counts: { critical: 0, warn: 0, info: 0 },
      passedRuleCount: TOTAL_SPRING_RULES,
      totalRuleCount: TOTAL_SPRING_RULES
    };
  }
  const bytes = new TextEncoder().encode(rawInput).length;
  if (bytes > MAX_SPRING_BYTES) {
    notices.push({
      level: "error",
      message: `\u914D\u7F6E\u4F53\u79EF ${Math.round(bytes / 1024)}KB \u8D85\u8FC7 ${Math.round(MAX_SPRING_BYTES / 1024)}KB \u4E0A\u9650\uFF0C\u8BF7\u4EC5\u7C98\u8D34\u670D\u52A1\u4E3B\u914D\u7F6E\u6587\u4EF6\u3002`
    });
    return {
      format: "unknown",
      findings: [],
      notices,
      facts: null,
      counts: { critical: 0, warn: 0, info: 0 },
      passedRuleCount: 0,
      totalRuleCount: TOTAL_SPRING_RULES
    };
  }
  const lines = rawInput.replace(/\r\n/g, "\n").split("\n");
  const looksLikeProps = lines.some((l) => {
    const t = l.trim();
    return t && !t.startsWith("#") && !t.startsWith("!") && /^[a-zA-Z0-9._-]+\s*=/.test(t);
  });
  const looksLikeYaml = lines.some((l) => /^\s*[a-zA-Z0-9_-]+:\s*/.test(l));
  let format2 = "unknown";
  let map = /* @__PURE__ */ new Map();
  if (looksLikeProps && !looksLikeYaml) {
    format2 = "properties";
    map = parseProperties(rawInput);
  } else {
    try {
      const docs = parseAllDocuments3(rawInput, { prettyErrors: true });
      const errDoc = docs.find((d) => d.errors.length > 0);
      if (errDoc) {
        if (looksLikeProps) {
          format2 = "properties";
          map = parseProperties(rawInput);
        } else {
          notices.push({
            level: "error",
            message: `YAML \u8BED\u6CD5\u89E3\u6790\u5931\u8D25\uFF1A${errDoc.errors[0].message.split("\n")[0]}`
          });
          return {
            format: "yaml",
            findings: [],
            notices,
            facts: null,
            counts: { critical: 0, warn: 0, info: 0 },
            passedRuleCount: 0,
            totalRuleCount: TOTAL_SPRING_RULES
          };
        }
      } else {
        format2 = "yaml";
        for (const doc of docs) {
          const js = doc.toJS();
          if (js && typeof js === "object") {
            flattenObject2(js, "", map);
          }
        }
      }
    } catch (err) {
      notices.push({
        level: "error",
        message: `\u914D\u7F6E\u89E3\u6790\u5931\u8D25\uFF1A${err instanceof Error ? err.message : "\u8BF7\u68C0\u67E5\u7F29\u8FDB\u4E0E\u8BED\u6CD5"}`
      });
      return {
        format: "unknown",
        findings: [],
        notices,
        facts: null,
        counts: { critical: 0, warn: 0, info: 0 },
        passedRuleCount: 0,
        totalRuleCount: TOTAL_SPRING_RULES
      };
    }
  }
  if (map.size === 0) {
    notices.push({
      level: "warn",
      message: "\u672A\u8BC6\u522B\u5230\u6709\u6548\u7684 Spring Boot \u914D\u7F6E\u9879\u3002\u652F\u6301 application.yml \u6216 application.properties\u3002"
    });
  }
  const shutdownMode = getStr(map, "server.shutdown");
  const gracefulEnabled = shutdownMode?.toLowerCase() === "graceful";
  const gracefulTimeoutSec = parseDurationToSec(
    getStr(map, "spring.lifecycle.timeout-per-shutdown-phase")
  );
  if (!gracefulEnabled) {
    findings.push({
      ruleId: "spring-graceful-off",
      severity: "critical",
      group: "\u505C\u673A\u4E0E\u7EBF\u7A0B",
      keyPath: "server.shutdown",
      title: "\u672A\u5F00\u542F Spring Boot \u4F18\u96C5\u505C\u673A\uFF08server.shutdown!=graceful\uFF09",
      evidence: shutdownMode ? `server.shutdown=${shutdownMode}` : "\u672A\u663E\u5F0F\u914D\u7F6E\uFF08\u9ED8\u8BA4 immediate\uFF09",
      why: "\u6EDA\u52A8\u53D1\u5E03\u6216\u7F29\u5BB9\u6536\u5230 SIGTERM \u65F6\uFF0Cimmediate \u6A21\u5F0F\u4F1A\u7ACB\u523B\u7EC8\u6B62\u5BB9\u5668\u63A5\u6536\u5E76\u6253\u65AD\u6B63\u5728\u6267\u884C\u7684\u5728\u9014\u8BF7\u6C42\uFF0C\u9020\u6210\u53D1\u5E03\u671F 502\u3002",
      patchSnippet: `server:
  shutdown: graceful
spring:
  lifecycle:
    timeout-per-shutdown-phase: 25s`,
      verifyCmd: "kubectl rollout restart deploy/<app> && # \u89C2\u5BDF\u5728\u9014\u8BF7\u6C42\u65E5\u5FD7\u662F\u5426\u5B8C\u6574\u5B8C\u6210",
      relatedTopicId: "k8sspring"
    });
  }
  const rawExposure = map.get("management.endpoints.web.exposure.include");
  const exposureStr = Array.isArray(rawExposure) ? rawExposure.map(String).join(",") : rawExposure != null ? String(rawExposure) : "";
  if (exposureStr.trim() === "*" || exposureStr.toLowerCase().includes("env") || exposureStr.toLowerCase().includes("heapdump")) {
    findings.push({
      ruleId: "spring-actuator-exposed",
      severity: "critical",
      group: "\u5B89\u5168\u66B4\u9732",
      keyPath: "management.endpoints.web.exposure.include",
      title: 'Actuator \u66B4\u9732\u8303\u56F4\u8FC7\u5927\uFF08\u542B "*" / env / heapdump \u7B49\u654F\u611F\u7AEF\u70B9\uFF09',
      evidence: `include=${exposureStr}`,
      why: "\u66B4\u9732\u5168\u91CF\u7BA1\u7406\u7AEF\u70B9\u53EF\u80FD\u6CC4\u9732\u73AF\u5883\u53D8\u91CF\u5BC6\u94A5\u3001\u5185\u5B58\u5FEB\u7167\u4E0E\u8DEF\u7531\u62D3\u6251\uFF0C\u4E00\u65E6\u88AB\u7F51\u5173\u8BEF\u8F6C\u53D1\u5C06\u9020\u6210\u4E25\u91CD\u5B89\u5168\u4E8B\u4EF6\u3002",
      patchSnippet: `management:
  endpoints:
    web:
      exposure:
        include: health,info,prometheus
  endpoint:
    health:
      probes:
        enabled: true
      show-details: when-authorized`,
      verifyCmd: "curl -i http://localhost:8080/actuator/env",
      relatedTopicId: "security"
    });
  }
  const probesEnabled = getBool(map, "management.endpoint.health.probes.enabled");
  if (probesEnabled === false) {
    findings.push({
      ruleId: "spring-probes-disabled",
      severity: "warn",
      group: "\u505C\u673A\u4E0E\u7EBF\u7A0B",
      keyPath: "management.endpoint.health.probes.enabled",
      title: "\u663E\u5F0F\u5173\u95ED\u4E86 K8s \u5065\u5EB7\u63A2\u9488\u5206\u7EC4\uFF08probes.enabled=false\uFF09",
      evidence: "management.endpoint.health.probes.enabled=false",
      why: "\u5173\u95ED\u540E\u65E0\u6CD5\u4F7F\u7528\u72EC\u7ACB\u7684 /actuator/health/readiness \u4E0E /liveness\uFF0C\u5BB9\u6613\u9000\u56DE\u5171\u4EAB /health \u5F15\u53D1\u7EA7\u8054\u91CD\u542F\u3002",
      patchSnippet: `management:
  endpoint:
    health:
      probes:
        enabled: true`,
      verifyCmd: "curl -s http://localhost:8080/actuator/health/readiness",
      relatedTopicId: "k8sspring"
    });
  }
  const ddlAuto = getStr(map, "spring.jpa.hibernate.ddl-auto")?.toLowerCase() ?? null;
  if (ddlAuto && ["update", "create", "create-drop"].includes(ddlAuto)) {
    findings.push({
      ruleId: "spring-ddl-auto-unsafe",
      severity: "critical",
      group: "JPA \u4E0E\u4E8B\u52A1",
      keyPath: "spring.jpa.hibernate.ddl-auto",
      title: `\u751F\u4EA7\u73AF\u5883\u7981\u7528\u7684 Hibernate \u81EA\u52A8\u6539\u8868\u7B56\u7565\uFF08ddl-auto=${ddlAuto}\uFF09`,
      evidence: `spring.jpa.hibernate.ddl-auto=${ddlAuto}`,
      why: "update \u53EF\u80FD\u5728\u542F\u52A8\u671F\u9690\u5F0F\u6267\u884C\u9501\u8868 ALTER TABLE\uFF1Bcreate / create-drop \u4F1A\u76F4\u63A5\u6E05\u7A7A\u7EBF\u4E0A\u6570\u636E\u3002",
      patchSnippet: `spring:
  jpa:
    hibernate:
      ddl-auto: validate`,
      verifyCmd: 'grep -rn "ddl-auto" src/main/resources/',
      relatedTopicId: "flyway"
    });
  }
  const openInView = getBool(map, "spring.jpa.open-in-view");
  if (openInView === true) {
    findings.push({
      ruleId: "spring-open-in-view",
      severity: "warn",
      group: "JPA \u4E0E\u4E8B\u52A1",
      keyPath: "spring.jpa.open-in-view",
      title: "\u5F00\u542F\u4E86 Open Session in View\uFF08open-in-view=true\uFF09",
      evidence: "spring.jpa.open-in-view=true",
      why: "\u6570\u636E\u5E93\u8FDE\u63A5\u4F1A\u88AB\u7ED1\u5B9A\u5728\u6574\u4E2A HTTP \u8BF7\u6C42\u6E32\u67D3\u671F\uFF0C\u5373\u4FBF\u4E1A\u52A1\u4E8B\u52A1\u5DF2\u7ED3\u675F\u4ECD\u5360\u7740\u8FDE\u63A5\uFF1B\u4E0B\u6E38 RPC \u6296\u52A8\u65F6\u6781\u6613\u77AC\u95F4\u8017\u5C3D HikariCP \u8FDE\u63A5\u6C60\u3002",
      patchSnippet: `spring:
  jpa:
    open-in-view: false`,
      verifyCmd: '# \u5728\u542F\u52A8\u65E5\u5FD7\u786E\u8BA4\u4E0D\u518D\u51FA\u73B0 "spring.jpa.open-in-view is enabled by default" \u544A\u8B66',
      relatedTopicId: "springpitfalls"
    });
  }
  const hikariMaxPoolSize = getNum(map, "spring.datasource.hikari.maximum-pool-size");
  const hikariConnTimeoutMs = parseDurationToMs(
    getStr(map, "spring.datasource.hikari.connection-timeout")
  );
  const tomcatMaxThreads = getNum(map, "server.tomcat.threads.max", "server.tomcat.max-threads");
  if (hikariConnTimeoutMs != null && hikariConnTimeoutMs >= 1e4) {
    findings.push({
      ruleId: "spring-hikari-timeout-high",
      severity: "warn",
      group: "\u8FDE\u63A5\u6C60\u4E0E\u8D85\u65F6",
      keyPath: "spring.datasource.hikari.connection-timeout",
      title: `HikariCP \u53D6\u8FDE\u63A5\u8D85\u65F6\u504F\u9AD8\uFF08${hikariConnTimeoutMs}ms\uFF09`,
      evidence: `connection-timeout=${hikariConnTimeoutMs}ms`,
      why: "\u6570\u636E\u5E93\u8FDE\u63A5\u6253\u6EE1\u65F6\uFF0C\u6BCF\u4E2A\u4E1A\u52A1\u7EBF\u7A0B\u6700\u957F\u7B49\u5F85 10s\u201330s\uFF08\u9ED8\u8BA4 30s\uFF09\uFF0C\u8FDC\u8D85\u591A\u6570\u524D\u7AEF\u7F51\u5173\u8D85\u65F6\uFF0C\u5BFC\u81F4\u5927\u91CF\u65E0\u6548\u8BF7\u6C42\u5806\u79EF\u5728 Tomcat \u961F\u5217\u3002",
      patchSnippet: `spring:
  datasource:
    hikari:
      connection-timeout: 2000
      maximum-pool-size: 20`,
      verifyCmd: "# \u68C0\u67E5 HikariCP \u6307\u6807 hikaricp_connections_pending \u4E0E acquire \u8017\u65F6",
      relatedTopicId: "springpitfalls"
    });
  }
  if (tomcatMaxThreads != null && hikariMaxPoolSize != null && tomcatMaxThreads / hikariMaxPoolSize > 20) {
    findings.push({
      ruleId: "spring-thread-pool-ratio",
      severity: "warn",
      group: "\u505C\u673A\u4E0E\u7EBF\u7A0B",
      keyPath: "server.tomcat.threads.max / hikari.maximum-pool-size",
      title: `Tomcat \u6700\u5927\u7EBF\u7A0B\uFF08${tomcatMaxThreads}\uFF09\u8FDC\u8D85\u6570\u636E\u5E93\u8FDE\u63A5\u6C60\uFF08${hikariMaxPoolSize}\uFF09`,
      evidence: `\u6BD4\u503C ${Math.round(tomcatMaxThreads / hikariMaxPoolSize)}:1`,
      why: "DB \u6210\u4E3A\u74F6\u9888\u65F6\uFF0C\u8FC7\u591A\u5DE5\u4F5C\u7EBF\u7A0B\u53EA\u4F1A\u4E00\u8D77\u963B\u585E\u6392\u961F\u5E76\u589E\u52A0\u4E0A\u4E0B\u6587\u5207\u6362\u548C\u5806\u5916\u6808\u5185\u5B58\u6D88\u8017\u3002",
      patchSnippet: `server:
  tomcat:
    threads:
      max: 200
spring:
  datasource:
    hikari:
      maximum-pool-size: 20`,
      verifyCmd: 'jcmd <pid> Thread.print | grep -c "HikariPool"',
      relatedTopicId: "springpitfalls"
    });
  }
  const swaggerEnabled = getBool(map, "springdoc.swagger-ui.enabled") ?? getBool(map, "springdoc.api-docs.enabled") ?? getBool(map, "springfox.documentation.enabled");
  if (swaggerEnabled === true) {
    findings.push({
      ruleId: "spring-swagger-enabled",
      severity: "warn",
      group: "\u5B89\u5168\u66B4\u9732",
      keyPath: "springdoc.swagger-ui.enabled",
      title: "\u5728\u7EBF API \u6587\u6863\uFF08Swagger/Springdoc\uFF09\u672A\u5173\u95ED",
      evidence: "swagger/api-docs enabled=true",
      why: "\u5728\u751F\u4EA7\u66B4\u9732 Swagger UI \u4F1A\u5B8C\u6574\u66B4\u9732\u5168\u90E8\u63A5\u53E3\u8DEF\u5F84\u3001\u53C2\u6570\u7ED3\u6784\u4E0E\u5185\u90E8 DTO\uFF0C\u589E\u5927\u653B\u51FB\u9762\u3002",
      patchSnippet: `springdoc:
  api-docs:
    enabled: false
  swagger-ui:
    enabled: false`,
      verifyCmd: "curl -I http://localhost:8080/swagger-ui/index.html",
      relatedTopicId: "security"
    });
  }
  let secretKeyHit = null;
  for (const [k, v] of map.entries()) {
    if (!SENSITIVE_KEY_RE.test(k)) continue;
    const s = String(v ?? "").trim();
    if (!s || s.startsWith("${") || s.startsWith("ENC(") || s.startsWith("vault:")) continue;
    secretKeyHit = k;
    break;
  }
  if (secretKeyHit) {
    findings.push({
      ruleId: "spring-plain-secret",
      severity: "critical",
      group: "\u5B89\u5168\u66B4\u9732",
      keyPath: secretKeyHit,
      title: "\u914D\u7F6E\u6587\u4EF6\u4E2D\u7591\u4F3C\u5B58\u5728\u660E\u6587\u654F\u611F\u51ED\u8BC1",
      evidence: `\u547D\u4E2D\u952E\u540D ${secretKeyHit}\uFF08\u5DF2\u9690\u53BB\u503C\uFF0C\u672A\u5F15\u7528 \${ENV} \u6216\u5BC6\u6587\u5360\u4F4D\uFF09`,
      why: "\u786C\u7F16\u7801\u53E3\u4EE4\u4E00\u65E6\u63D0\u4EA4\u8FDB Git \u4ED3\u5E93\u6216\u6253\u5305\u8FDB\u955C\u50CF\u5C42\uFF0C\u6781\u96BE\u5F7B\u5E95\u64A4\u56DE\u4E0E\u8F6E\u6362\u3002",
      patchSnippet: `spring:
  datasource:
    password: \${DB_PASSWORD}`,
      verifyCmd: "# \u6539\u4E3A\u5F15\u7528\u73AF\u5883\u53D8\u91CF / K8s Secret\uFF0C\u5E76\u4F7F\u7528 git-secrets \u6216 gitleaks \u626B\u63CF\u5386\u53F2\u63D0\u4EA4",
      relatedTopicId: "security"
    });
  }
  const maxFileMb = parseSizeToMb(getStr(map, "spring.servlet.multipart.max-file-size"));
  if (maxFileMb != null && maxFileMb >= 50) {
    findings.push({
      ruleId: "spring-multipart-large",
      severity: "info",
      group: "\u8FDE\u63A5\u6C60\u4E0E\u8D85\u65F6",
      keyPath: "spring.servlet.multipart.max-file-size",
      title: `\u5355\u6587\u4EF6\u4E0A\u4F20\u4E0A\u9650\u504F\u5927\uFF08${Math.round(maxFileMb)}MB\uFF09`,
      evidence: `max-file-size=${Math.round(maxFileMb)}MB`,
      why: "\u82E5\u65E0\u524D\u7F6E\u5BF9\u8C61\u5B58\u50A8\u76F4\u4F20\u7B7E\u540D\u4E0E\u78C1\u76D8\u914D\u989D\uFF0C\u591A\u5E76\u53D1\u5927\u6587\u4EF6\u4E0A\u4F20\u5BB9\u6613\u5360\u6EE1\u5BB9\u5668\u4E34\u65F6\u76EE\u5F55\u4E0E\u5E26\u5BBD\u3002",
      patchSnippet: `# \u5EFA\u8BAE\u5927\u6587\u4EF6\u8D70\u5BF9\u8C61\u5B58\u50A8\u9884\u7B7E\u540D\u76F4\u4F20\uFF0C\u5E94\u7528\u5C42\u6536\u7D27\u4E0A\u4F20\u4E0A\u9650
spring:
  servlet:
    multipart:
      max-file-size: 10MB`,
      verifyCmd: "# \u5BF9\u7167 Nginx/Ingress client_max_body_size \u4E0E\u5BB9\u5668 /tmp \u78C1\u76D8\u4E0A\u9650",
      relatedTopicId: "storage"
    });
  }
  const virtualThreadsEnabled = getBool(map, "spring.threads.virtual.enabled") === true;
  if (virtualThreadsEnabled) {
    findings.push({
      ruleId: "spring-virtual-threads-check",
      severity: "info",
      group: "\u505C\u673A\u4E0E\u7EBF\u7A0B",
      keyPath: "spring.threads.virtual.enabled",
      title: "\u5DF2\u5F00\u542F\u865A\u62DF\u7EBF\u7A0B\uFF0C\u9700\u786E\u8BA4\u4F9D\u8D56\u4E0E synchronized Pinning \u517C\u5BB9",
      evidence: "spring.threads.virtual.enabled=true",
      why: "\u5728 JDK 21 \u4E0B\uFF0C\u53E4\u8001 JDBC \u9A71\u52A8\u6216 synchronized \u5757\u5185\u6267\u884C\u963B\u585E I/O \u4F1A\u56FA\u5B9A\u8F7D\u4F53\u7EBF\u7A0B\uFF08Pinning\uFF09\uFF0C\u541E\u5410\u53EF\u80FD\u4E0D\u5347\u53CD\u964D\uFF08JDK 24+ \u5DF2\u7F13\u89E3\uFF09\u3002",
      patchSnippet: `# \u538B\u6D4B\u73AF\u5883\u9644\u52A0\u4EE5\u4E0B\u53C2\u6570\u89C2\u6D4B Pinning \u6808\uFF1A
JAVA_TOOL_OPTIONS="-Djdk.tracePinnedThreads=full"`,
      verifyCmd: "java -version # \u786E\u8BA4\u8FD0\u884C\u7248\u672C\u5E76\u914D\u5408 JFR jdk.VirtualThreadPinned \u4E8B\u4EF6\u590D\u6838",
      relatedTopicId: "javamodern"
    });
  }
  const httpClientReadTimeoutMs = parseDurationToMs(
    getStr(
      map,
      "spring.cloud.openfeign.client.config.default.read-timeout",
      "feign.client.config.default.read-timeout",
      "spring.http.client.read-timeout"
    )
  );
  const facts = {
    gracefulEnabled,
    gracefulTimeoutSec,
    tomcatMaxThreads,
    hikariMaxPoolSize,
    hikariConnTimeoutMs,
    httpClientReadTimeoutMs,
    virtualThreadsEnabled,
    openInViewEnabled: openInView
  };
  const sevOrder = { critical: 0, warn: 1, info: 2 };
  findings.sort((a, b) => sevOrder[a.severity] - sevOrder[b.severity]);
  const counts = {
    critical: findings.filter((f) => f.severity === "critical").length,
    warn: findings.filter((f) => f.severity === "warn").length,
    info: findings.filter((f) => f.severity === "info").length
  };
  const triggered = new Set(findings.map((f) => f.ruleId)).size;
  return {
    format: format2,
    findings,
    notices,
    facts,
    counts,
    passedRuleCount: Math.max(0, TOTAL_SPRING_RULES - triggered),
    totalRuleCount: TOTAL_SPRING_RULES
  };
}
function buildSpringNodeSummary(result) {
  const hasError = result.notices.some((n) => n.level === "error");
  if (!result.facts && !hasError) {
    return {
      nodeId: "spring",
      status: "idle",
      counts: { critical: 0, warn: 0, info: 0 },
      passedRuleCount: 0,
      totalRuleCount: TOTAL_SPRING_RULES,
      headline: "\u5F85\u8F7D\u5165 application.yml / .properties",
      findings: [],
      hasError: false
    };
  }
  const status = hasError ? "error" : result.counts.critical > 0 || result.counts.warn > 0 ? "risk" : "pass";
  const headline = hasError ? "\u914D\u7F6E\u8BED\u6CD5\u89E3\u6790\u5931\u8D25" : result.facts ? `graceful=${result.facts.gracefulEnabled ? `${result.facts.gracefulTimeoutSec ?? 30}s` : "\u5173\u95ED"} \xB7 Hikari=${result.facts.hikariMaxPoolSize ?? "\u9ED8\u8BA4"}` : "\u5DF2\u89E3\u6790";
  return {
    nodeId: "spring",
    status,
    counts: result.counts,
    passedRuleCount: result.passedRuleCount,
    totalRuleCount: TOTAL_SPRING_RULES,
    headline,
    findings: result.findings.map((f) => ({
      ruleId: f.ruleId,
      severity: f.severity,
      group: f.group,
      location: f.keyPath,
      title: f.title
    })),
    hasError
  };
}
function buildSpringMarkdownReport(result) {
  const lines = [
    "# Spring Boot \u751F\u4EA7\u914D\u7F6E\u4F53\u68C0\u5355",
    "",
    `- \u683C\u5F0F\uFF1A\`${result.format}\``,
    `- \u98CE\u9669\u7EDF\u8BA1\uFF1A\u4E25\u91CD ${result.counts.critical} \xB7 \u9AD8\u5371 ${result.counts.warn} \xB7 \u5EFA\u8BAE ${result.counts.info}`,
    `- \u901A\u8FC7\u89C4\u5219\uFF1A${result.passedRuleCount}/${result.totalRuleCount}`,
    ""
  ];
  if (result.findings.length === 0) {
    lines.push("> \u5F53\u524D\u914D\u7F6E\u901A\u8FC7\u5168\u90E8 10 \u6761\u751F\u4EA7\u57FA\u7EBF\u68C0\u67E5\u3002");
    return lines.join("\n");
  }
  for (const f of result.findings) {
    const label = f.severity === "critical" ? "\u4E25\u91CD" : f.severity === "warn" ? "\u9AD8\u5371" : "\u5EFA\u8BAE";
    lines.push(
      `### [${label}] ${f.title}`,
      `- \u914D\u7F6E\u8DEF\u5F84\uFF1A\`${f.keyPath}\` \xB7 \u8BC1\u636E\uFF1A\`${f.evidence}\``,
      `- \u539F\u56E0\uFF1A${f.why}`,
      "",
      "```yaml",
      f.patchSnippet,
      "```",
      "",
      `\u6838\u9A8C\u547D\u4EE4\uFF1A\`${f.verifyCmd}\``,
      ""
    );
  }
  return lines.join("\n");
}

// src/lib/timeoutBudgetAnalyzer.ts
var TOTAL_TIMEOUT_RULES = 5;
function analyzeTimeoutChain(input) {
  const safe = {
    upstreamTimeoutMs: Math.max(100, input.upstreamTimeoutMs),
    gatewayTimeoutMs: Math.max(100, input.gatewayTimeoutMs),
    gatewayRetries: Math.max(0, Math.min(10, Math.round(input.gatewayRetries))),
    serviceReadTimeoutMs: Math.max(100, input.serviceReadTimeoutMs),
    serviceRetries: Math.max(0, Math.min(10, Math.round(input.serviceRetries))),
    jdbcSocketTimeoutMs: Math.max(100, input.jdbcSocketTimeoutMs),
    dbAcquireTimeoutMs: Math.max(100, input.dbAcquireTimeoutMs),
    downstreamRetries: Math.max(0, Math.min(10, Math.round(input.downstreamRetries)))
  };
  const gwInv = safe.gatewayTimeoutMs >= safe.upstreamTimeoutMs;
  const svcInv = safe.serviceReadTimeoutMs >= safe.gatewayTimeoutMs;
  const jdbcInv = safe.jdbcSocketTimeoutMs >= safe.serviceReadTimeoutMs;
  const dbAcqInv = safe.dbAcquireTimeoutMs >= safe.serviceReadTimeoutMs;
  const layers = [
    { id: "upstream", label: "\u5165\u53E3 LB / CDN", timeoutMs: safe.upstreamTimeoutMs, retries: 0, inverted: false },
    { id: "gateway", label: "API \u7F51\u5173 / Ingress", timeoutMs: safe.gatewayTimeoutMs, retries: safe.gatewayRetries, inverted: gwInv },
    { id: "service", label: "Feign / HTTP \u5BA2\u6237\u7AEF", timeoutMs: safe.serviceReadTimeoutMs, retries: safe.serviceRetries, inverted: svcInv },
    { id: "jdbc", label: "JDBC Socket \u8D85\u65F6", timeoutMs: safe.jdbcSocketTimeoutMs, retries: safe.downstreamRetries, inverted: jdbcInv },
    { id: "hikari", label: "HikariCP \u53D6\u8FDE\u63A5", timeoutMs: safe.dbAcquireTimeoutMs, retries: 0, inverted: dbAcqInv }
  ];
  const findings = [];
  if (gwInv || svcInv || jdbcInv) {
    const pairs = [];
    if (gwInv) pairs.push(`\u7F51\u5173(${safe.gatewayTimeoutMs}ms) \u2265 LB(${safe.upstreamTimeoutMs}ms)`);
    if (svcInv) pairs.push(`Feign(${safe.serviceReadTimeoutMs}ms) \u2265 \u7F51\u5173(${safe.gatewayTimeoutMs}ms)`);
    if (jdbcInv) pairs.push(`JDBC(${safe.jdbcSocketTimeoutMs}ms) \u2265 Feign(${safe.serviceReadTimeoutMs}ms)`);
    findings.push({
      ruleId: "timeout-inversion",
      severity: "critical",
      group: "\u8D85\u65F6\u5012\u6302",
      title: `\u68C0\u6D4B\u5230 ${pairs.length} \u5904\u300C\u4E0B\u6E38\u8D85\u65F6 \u2265 \u4E0A\u6E38\u8D85\u65F6\u300D\u5012\u6302`,
      evidence: pairs.join("\uFF1B"),
      why: "\u4E0A\u6E38\u5DF2\u8D85\u65F6\u65AD\u5F00\u5E76\u8FD4\u56DE 504 \u7ED9\u5BA2\u6237\u7AEF\uFF0C\u4F46\u4E0B\u6E38\u4ECD\u5728\u7EE7\u7EED\u6D88\u8017 CPU\u3001\u7EBF\u7A0B\u548C\u6570\u636E\u5E93\u8FDE\u63A5\uFF0C\u6700\u7EC8\u5F62\u6210\u50F5\u5C38\u8BF7\u6C42\u5806\u79EF\u3002",
      suggestion: "\u9075\u5FAA\u300C\u5916\u5BBD\u5185\u7D27\u300D\u9012\u51CF\u539F\u5219\uFF1A\u6BCF\u5411\u5185\u4E00\u5C42\u9884\u7559\u7F51\u7EDC RTT \u4E0E\u91CD\u8BD5\u4F59\u91CF\uFF08\u5982 LB 10s \u2192 \u7F51\u5173 8s \u2192 \u670D\u52A1\u8C03\u7528 4s \u2192 JDBC 2s\uFF09\u3002",
      verifyCmd: 'grep -rnE "proxy_read_timeout|read-timeout|socketTimeout" config/ deploy/',
      relatedTopicId: "gateway"
    });
  }
  if (dbAcqInv) {
    findings.push({
      ruleId: "timeout-hikari-exceeds-service",
      severity: "critical",
      group: "\u8FDE\u63A5\u6C60\u9884\u7B97",
      title: `HikariCP \u53D6\u8FDE\u63A5\u8D85\u65F6\uFF08${safe.dbAcquireTimeoutMs}ms\uFF09\u2265 \u670D\u52A1\u8BFB\u53D6\u8D85\u65F6\uFF08${safe.serviceReadTimeoutMs}ms\uFF09`,
      evidence: `dbAcquire(${safe.dbAcquireTimeoutMs}ms) >= serviceRead(${safe.serviceReadTimeoutMs}ms)`,
      why: "\u4E0A\u6E38\u53D6\u6D88\u540E\u7EBF\u7A0B\u4ECD\u5361\u6B7B\u5728\u7B49\u5F85\u6570\u636E\u5E93\u8FDE\u63A5\u9636\u6BB5\uFF0C\u8FDE\u63A5\u6C60\u6062\u590D\u65F6\u95F4\u5927\u5E45\u5EF6\u957F\u3002",
      suggestion: `\u5C06 spring.datasource.hikari.connection-timeout \u6536\u7D27\u81F3 ${Math.max(500, Math.round(safe.serviceReadTimeoutMs * 0.25))}\u2013${Math.max(800, Math.round(safe.serviceReadTimeoutMs * 0.4))}ms\u3002`,
      verifyCmd: "# \u89C2\u5BDF HikariCP metrics \u4E2D hikaricp_connections_timeout_total \u589E\u91CF",
      relatedTopicId: "springpitfalls"
    });
  }
  const retryAmplificationFactor = (1 + safe.gatewayRetries) * (1 + safe.serviceRetries) * (1 + safe.downstreamRetries);
  const maxWorstCaseMs = Math.max(
    safe.serviceReadTimeoutMs * (1 + safe.serviceRetries),
    safe.jdbcSocketTimeoutMs * (1 + safe.downstreamRetries)
  );
  if (retryAmplificationFactor >= 6) {
    findings.push({
      ruleId: "timeout-retry-storm",
      severity: "critical",
      group: "\u91CD\u8BD5\u653E\u5927",
      title: `\u591A\u5C42\u91CD\u8BD5\u4E58\u6CD5\u653E\u5927\u9AD8\u8FBE ${retryAmplificationFactor} \u500D`,
      evidence: `(1+${safe.gatewayRetries}) \xD7 (1+${safe.serviceRetries}) \xD7 (1+${safe.downstreamRetries}) = ${retryAmplificationFactor}\xD7`,
      why: "\u5F53\u4E0B\u6E38\u6296\u52A8\u6216\u77AC\u65F6\u8D85\u65F6\uFF0C\u5165\u53E3\u5230\u6570\u636E\u5E93\u7684\u6BCF\u5C42\u91CD\u8BD5\u76F8\u4E58\u4F1A\u628A\u539F\u59CB QPS \u653E\u5927\u5230\u6570\u636E\u5E93\u65E0\u6CD5\u627F\u53D7\u7684\u7EA7\u522B\uFF0C\u5BFC\u81F4\u5C40\u90E8\u6545\u969C\u6F14\u53D8\u4E3A\u5168\u7AD9\u96EA\u5D29\u3002",
      suggestion: "\u4EC5\u5728\u6700\u9760\u8FD1\u6545\u969C\u57DF\u4E14\u5E42\u7B49\u7684\u5355\u5C42\u5F00\u542F\u6700\u591A 1 \u6B21\u91CD\u8BD5\uFF0C\u914D\u5408\u6307\u6570\u9000\u907F\u4E0E\u5168\u5C40\u91CD\u8BD5\u9884\u7B97\uFF08Retry Budget \u2264 10%\uFF09\u3002",
      verifyCmd: "# \u6838\u67E5 Gateway / Feign / Resilience4j / MyBatis \u91CD\u8BD5\u5F00\u5173\u662F\u5426\u91CD\u590D\u5F00\u542F",
      relatedTopicId: "resilience"
    });
  } else if (retryAmplificationFactor >= 3) {
    findings.push({
      ruleId: "timeout-retry-stacked",
      severity: "warn",
      group: "\u91CD\u8BD5\u653E\u5927",
      title: `\u5B58\u5728\u8DE8\u5C42\u53E0\u52A0\u91CD\u8BD5\uFF08\u653E\u5927 ${retryAmplificationFactor} \u500D\uFF09`,
      evidence: `gateway=${safe.gatewayRetries}, service=${safe.serviceRetries}, downstream=${safe.downstreamRetries}`,
      why: "\u5373\u4F7F\u5355\u5C42\u91CD\u8BD5\u6B21\u6570\u4E0D\u5927\uFF0C\u53E0\u52A0\u540E\u4ECD\u4F1A\u5728\u9AD8\u5CF0\u671F\u62AC\u9AD8\u5C3E\u5EF6\u8FDF\u4E0E\u4E0B\u6E38\u538B\u529B\u3002",
      suggestion: "\u6838\u67E5\u6240\u6709\u91CD\u8BD5\u63A5\u53E3\u5747\u6EE1\u8DB3\u5E42\u7B49\u8BED\u4E49\uFF0C\u5E76\u907F\u514D\u5728\u975E\u5E42\u7B49\u5199\u63A5\u53E3\u4E0A\u81EA\u52A8\u91CD\u8BD5\u3002",
      verifyCmd: "# \u68C0\u67E5 POST/PUT \u63A5\u53E3\u662F\u5426\u5173\u95ED\u81EA\u52A8\u91CD\u8BD5",
      relatedTopicId: "gov"
    });
  }
  if (safe.serviceRetries > 0 && safe.serviceReadTimeoutMs * (1 + safe.serviceRetries) > safe.gatewayTimeoutMs) {
    findings.push({
      ruleId: "timeout-retry-exceeds-gateway",
      severity: "warn",
      group: "\u8D85\u65F6\u5012\u6302",
      title: `\u670D\u52A1\u91CD\u8BD5\u603B\u8017\u65F6\uFF08${safe.serviceReadTimeoutMs * (1 + safe.serviceRetries)}ms\uFF09\u8D85\u8FC7\u7F51\u5173\u8D85\u65F6\uFF08${safe.gatewayTimeoutMs}ms\uFF09`,
      evidence: `serviceRead(${safe.serviceReadTimeoutMs}ms) \xD7 ${1 + safe.serviceRetries} \u6B21 > gateway(${safe.gatewayTimeoutMs}ms)`,
      why: "\u7B2C\u4E8C\u6B21\u91CD\u8BD5\u7ED3\u679C\u8FD8\u6CA1\u8FD4\u56DE\u7F51\u5173\u5C31\u5DF2\u65AD\u5F00\u8FDE\u63A5\uFF0C\u91CD\u8BD5\u6D41\u91CF\u7EAF\u5C5E\u6D6A\u8D39\u3002",
      suggestion: `\u4E0B\u8C03\u670D\u52A1\u5355\u6B21\u8BFB\u53D6\u8D85\u65F6\u6216\u51CF\u5C11\u91CD\u8BD5\u6B21\u6570\uFF0C\u786E\u4FDD\u91CD\u8BD5\u603B\u7A97\u53E3\u5C0F\u4E8E ${safe.gatewayTimeoutMs}ms\u3002`,
      verifyCmd: "# \u538B\u6D4B\u65F6\u6293\u5305\u786E\u8BA4\u4E0A\u6E38 504 \u65F6\u4E0B\u6E38\u662F\u5426\u4ECD\u5728\u6267\u884C\u91CD\u8BD5\u8BF7\u6C42",
      relatedTopicId: "gateway"
    });
  }
  const inversionCount = [gwInv, svcInv, jdbcInv, dbAcqInv].filter(Boolean).length;
  const facts = {
    upstreamTimeoutMs: safe.upstreamTimeoutMs,
    gatewayTimeoutMs: safe.gatewayTimeoutMs,
    serviceReadTimeoutMs: safe.serviceReadTimeoutMs,
    dbAcquireTimeoutMs: safe.dbAcquireTimeoutMs,
    retryAmplificationFactor,
    inversionCount,
    hasInversion: inversionCount > 0
  };
  const order = { critical: 0, warn: 1, info: 2 };
  findings.sort((a, b) => order[a.severity] - order[b.severity]);
  const counts = {
    critical: findings.filter((f) => f.severity === "critical").length,
    warn: findings.filter((f) => f.severity === "warn").length,
    info: findings.filter((f) => f.severity === "info").length
  };
  const triggered = new Set(findings.map((f) => f.ruleId)).size;
  return {
    layers,
    findings,
    facts,
    retryAmplificationFactor,
    maxWorstCaseMs,
    counts,
    passedRuleCount: Math.max(0, TOTAL_TIMEOUT_RULES - triggered),
    totalRuleCount: TOTAL_TIMEOUT_RULES
  };
}
function buildTimeoutNodeSummary(result) {
  const status = result.counts.critical > 0 || result.counts.warn > 0 ? "risk" : "pass";
  return {
    nodeId: "timeout",
    status,
    counts: result.counts,
    passedRuleCount: result.passedRuleCount,
    totalRuleCount: result.totalRuleCount,
    headline: `\u653E\u5927\u500D\u6570 ${result.retryAmplificationFactor}\xD7 \xB7 \u5012\u6302 ${result.facts.inversionCount} \u5904`,
    findings: result.findings.map((f) => ({
      ruleId: f.ruleId,
      severity: f.severity,
      group: f.group,
      location: "\u94FE\u8DEF\u9884\u7B97",
      title: f.title
    })),
    hasError: false
  };
}
function buildTimeoutMarkdownReport(result) {
  const lines = [
    "# \u5168\u94FE\u8DEF\u8D85\u65F6\u4E0E\u91CD\u8BD5\u653E\u5927\u8BCA\u65AD\u5355",
    "",
    `- \u91CD\u8BD5\u653E\u5927\u500D\u6570\uFF1A\`${result.retryAmplificationFactor}\xD7\``,
    `- \u8D85\u65F6\u5012\u6302\u6570\uFF1A${result.facts.inversionCount}`,
    `- \u98CE\u9669\u7EDF\u8BA1\uFF1A\u4E25\u91CD ${result.counts.critical} \xB7 \u9AD8\u5371 ${result.counts.warn} \xB7 \u5EFA\u8BAE ${result.counts.info}`,
    "",
    "| \u5C42\u7EA7 | \u8D85\u65F6 (ms) | \u91CD\u8BD5\u6B21\u6570 | \u72B6\u6001 |",
    "| :--- | ---: | ---: | :--- |",
    ...result.layers.map((l) => `| ${l.label} | ${l.timeoutMs} | ${l.retries} | ${l.inverted ? "\u5012\u6302" : "\u6B63\u5E38"} |`),
    ""
  ];
  for (const f of result.findings) {
    const label = f.severity === "critical" ? "\u4E25\u91CD" : f.severity === "warn" ? "\u9AD8\u5371" : "\u5EFA\u8BAE";
    lines.push(`### [${label}] ${f.title}`, `- \u8BC1\u636E\uFF1A\`${f.evidence}\``, `- \u5EFA\u8BAE\uFF1A${f.suggestion}`, "");
  }
  return lines.join("\n");
}

// scripts/dj-check.ts
function usage() {
  console.error(
    [
      "\u7528\u6CD5:",
      "  tsx scripts/dj-check.ts <manifest.yaml> [\u9009\u9879]                             # \u517C\u5BB9\u65E7\u7248\u9ED8\u8BA4 K8s \u6A21\u5F0F",
      "  tsx scripts/dj-check.ts <subcommand> <file> [\u9009\u9879]                         # \u5355\u8282\u70B9\u68C0\u67E5",
      "  tsx scripts/dj-check.ts all [--k8s=...] [--spring=...] [--docker=...] ...  # \u591A\u8282\u70B9\u8054\u5408\u4F53\u68C0",
      "  tsx scripts/dj-check.ts scan [dir] [\u9009\u9879]                                  # \u81EA\u52A8\u53D1\u73B0\u76EE\u5F55\u6587\u4EF6\u5E76\u8054\u5408\u4F53\u68C0",
      "",
      "\u5B50\u547D\u4EE4: k8s | spring | docker | jvm | deps | timeout | mq | gc | ddl | explain | jstack | java | all | scan",
      "",
      "\u9009\u9879:",
      "  --format=text|md|json|sarif|bundle  \u8F93\u51FA\u683C\u5F0F\uFF08bundle \u4E3A\u53EF\u76F4\u63A5\u5BFC\u5165 Web \u8D8B\u52BF\u56FE\u7684\u8131\u654F\u5FEB\u7167 JSON\uFF09",
      "  --service=<name>             bundle \u6A21\u5F0F\u4E0B\u5199\u5165\u670D\u52A1\u540D\u6807\u7B7E\uFF08\u4EC5\u7528\u4E8E\u8D8B\u52BF\u5206\u7EC4\uFF09",
      "  --app-version=<ver>          bundle \u6A21\u5F0F\u4E0B\u5199\u5165\u7248\u672C\u53F7\u6807\u7B7E\uFF08\u4EC5\u7528\u4E8E\u8D8B\u52BF\u5BF9\u6BD4\uFF09",
      "  --strict                     \u547D\u4E2D\u9AD8\u5371(warn)\u4E5F\u8FD4\u56DE\u975E 0 \u9000\u51FA\u7801",
      "  --strip-tables               \u5728 JSON/MD \u62A5\u544A\u4E2D\u9690\u53BB DDL/EXPLAIN \u8868\u540D",
      "  --config=<file>              \u8BFB\u53D6 .dj-check.json \u914D\u7F6E\u6587\u4EF6",
      "  --ignore=<file>              \u8BFB\u53D6 .dj-check-ignore.json \u8C41\u514D\u6E05\u5355\uFF08\u8FC7\u671F\u81EA\u52A8\u5931\u6548\uFF09",
      "  --spring-grace=<\u79D2>          \u8986\u76D6 Spring graceful \u505C\u673A\u7A97\u53E3\uFF08\u9ED8\u8BA4 25\uFF09",
      "  --pool-await=<\u79D2>            \u8986\u76D6\u81EA\u5B9A\u4E49\u7EBF\u7A0B\u6C60\u6536\u5C3E\u7B49\u5F85\uFF08\u9ED8\u8BA4 15\uFF09"
    ].join("\n")
  );
  process.exit(2);
}
function readFlag(args, prefix) {
  const hit = args.find((a) => a.startsWith(prefix));
  return hit ? hit.slice(prefix.length) : null;
}
function readFileOrFail(filePath) {
  const absPath = path.resolve(process.cwd(), filePath);
  if (!fs.existsSync(absPath)) {
    console.error(`[dj-check] \u6587\u4EF6\u4E0D\u5B58\u5728: ${filePath}`);
    process.exit(2);
  }
  return fs.readFileSync(absPath, "utf-8");
}
function loadConfig(configPath) {
  const candidate = configPath ?? (fs.existsSync(path.resolve(process.cwd(), ".dj-check.json")) ? ".dj-check.json" : null);
  if (!candidate) return {};
  try {
    return JSON.parse(readFileOrFail(candidate));
  } catch (err) {
    console.error(`[dj-check] \u914D\u7F6E\u6587\u4EF6\u89E3\u6790\u5931\u8D25: ${err instanceof Error ? err.message : String(err)}`);
    process.exit(2);
  }
}
function loadWaivers(ignorePath) {
  const candidate = ignorePath ?? (fs.existsSync(path.resolve(process.cwd(), ".dj-check-ignore.json")) ? ".dj-check-ignore.json" : null);
  if (!candidate) return [];
  try {
    const parsed = JSON.parse(readFileOrFail(candidate));
    return Array.isArray(parsed) ? parsed : Array.isArray(parsed?.waivers) ? parsed.waivers : [];
  } catch (err) {
    console.error(`[dj-check] \u8C41\u514D\u6587\u4EF6\u89E3\u6790\u5931\u8D25: ${err instanceof Error ? err.message : String(err)}`);
    process.exit(2);
  }
}
var SKIP_DIRS = /* @__PURE__ */ new Set(["node_modules", ".git", "dist", "build", "target", ".idea", ".vscode", "coverage"]);
function discoverFiles(rootDir) {
  const absRoot = path.resolve(process.cwd(), rootDir);
  if (!fs.existsSync(absRoot) || !fs.statSync(absRoot).isDirectory()) {
    console.error(`[dj-check] \u76EE\u5F55\u4E0D\u5B58\u5728: ${rootDir}`);
    process.exit(2);
  }
  const found = {};
  const javaFiles = [];
  const queue = [{ dir: absRoot, depth: 0 }];
  while (queue.length > 0) {
    const { dir, depth } = queue.shift();
    if (depth > 5) continue;
    let entries;
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      continue;
    }
    for (const ent of entries) {
      if (ent.isDirectory()) {
        if (!SKIP_DIRS.has(ent.name)) queue.push({ dir: path.join(dir, ent.name), depth: depth + 1 });
        continue;
      }
      const fullPath = path.join(dir, ent.name);
      const stat = fs.statSync(fullPath);
      if (stat.size === 0 || stat.size > 1024 * 1024) continue;
      if (!/\.(ya?ml|properties|xml|gradle|kts|toml|sql|json|log|txt|sh|env|dockerfile|java)$/i.test(ent.name) && !/^dockerfile/i.test(ent.name)) {
        continue;
      }
      const rel = path.relative(process.cwd(), fullPath);
      if (ent.name.toLowerCase().endsWith(".java")) {
        if (javaFiles.length < 25) javaFiles.push(rel);
        if (!found.java) found.java = rel;
        continue;
      }
      const content2 = fs.readFileSync(fullPath, "utf-8");
      const match = detectNodeForFile(ent.name, content2);
      if (match && !found[match.nodeId]) {
        found[match.nodeId] = rel;
      }
    }
  }
  return { fileMap: found, javaFiles };
}
function exitByCounts(hasError, critical, warn, strict2) {
  if (hasError || critical > 0 || strict2 && warn > 0) {
    process.exit(1);
  }
  process.exit(0);
}
var KNOWN_SUBCOMMANDS = /* @__PURE__ */ new Set([
  "k8s",
  "spring",
  "docker",
  "jvm",
  "deps",
  "timeout",
  "mq",
  "gc",
  "ddl",
  "explain",
  "jstack",
  "java",
  "all",
  "scan"
]);
var rawArgs = process.argv.slice(2);
if (rawArgs.length === 0) usage();
var config = loadConfig(readFlag(rawArgs, "--config="));
var waivers = loadWaivers(readFlag(rawArgs, "--ignore=") ?? config.ignoreFile ?? null);
var format = readFlag(rawArgs, "--format=") ?? "text";
var serviceNameFlag = readFlag(rawArgs, "--service=") ?? void 0;
var appVersionFlag = readFlag(rawArgs, "--app-version=") ?? void 0;
var strict = rawArgs.includes("--strict") || Boolean(config.strict);
var stripTables = rawArgs.includes("--strip-tables") || Boolean(config.stripTables);
var springGraceSec = Number(readFlag(rawArgs, "--spring-grace=") ?? config.springGraceSec ?? 25);
var poolAwaitSec = Number(readFlag(rawArgs, "--pool-await=") ?? config.poolAwaitSec ?? 15);
var positional = rawArgs.filter((a) => !a.startsWith("--"));
var subcmd = KNOWN_SUBCOMMANDS.has(positional[0] ?? "") ? positional[0] : "k8s";
var singleFile = KNOWN_SUBCOMMANDS.has(positional[0] ?? "") ? positional[1] : positional[0];
function runMultiNode(fileMap, javaFiles = []) {
  if (Object.values(fileMap).filter(Boolean).length === 0 && javaFiles.length === 0) {
    console.error("[dj-check] \u672A\u627E\u5230\u4EFB\u4F55\u53EF\u68C0\u67E5\u7684\u914D\u7F6E\u6587\u4EF6\u3002");
    process.exit(2);
  }
  const summaries = createInitialNodeSummaries();
  const facts = {};
  let hasParseErr = false;
  if (fileMap.spring) {
    const sp = analyzeSpringConfig(readFileOrFail(fileMap.spring));
    summaries.spring = buildSpringNodeSummary(sp);
    if (sp.facts) facts.spring = sp.facts;
    if (summaries.spring.hasError) hasParseErr = true;
  }
  if (fileMap.k8s) {
    const k8 = analyzeK8sYaml(readFileOrFail(fileMap.k8s), {
      springGraceSec: facts.spring?.gracefulEnabled && facts.spring.gracefulTimeoutSec != null ? facts.spring.gracefulTimeoutSec : Number.isFinite(springGraceSec) ? springGraceSec : 25,
      poolAwaitSec: Number.isFinite(poolAwaitSec) ? poolAwaitSec : 15
    });
    const adapted = adaptK8sResult(k8);
    summaries.k8s = adapted.summary;
    if (adapted.facts) facts.k8s = adapted.facts;
    if (adapted.hasError) hasParseErr = true;
  }
  if (fileMap.docker) {
    const dk = analyzeDockerfile(readFileOrFail(fileMap.docker));
    summaries.docker = buildDockerNodeSummary(dk);
    if (dk.facts) facts.docker = dk.facts;
    if (summaries.docker.hasError) hasParseErr = true;
  }
  if (fileMap.jvm) {
    const jv = analyzeJvmFlags(readFileOrFail(fileMap.jvm));
    summaries.jvm = buildJvmNodeSummary(jv);
    if (jv.facts) facts.jvm = jv.facts;
    if (summaries.jvm.hasError) hasParseErr = true;
  }
  if (fileMap.deps) {
    const dp = analyzeDependencies(readFileOrFail(fileMap.deps));
    summaries.deps = buildDepsNodeSummary(dp);
    if (dp.facts) facts.deps = dp.facts;
    if (summaries.deps.hasError) hasParseErr = true;
  }
  if (fileMap.timeout) {
    const parsed = JSON.parse(readFileOrFail(fileMap.timeout));
    const to = analyzeTimeoutChain(parsed);
    summaries.timeout = buildTimeoutNodeSummary(to);
    facts.timeout = to.facts;
  }
  if (fileMap.mq) {
    const mq = analyzeMqConfig(readFileOrFail(fileMap.mq));
    summaries.mq = buildMqNodeSummary(mq);
    if (mq.facts) facts.mq = mq.facts;
    if (summaries.mq.hasError) hasParseErr = true;
  }
  if (fileMap.gc) {
    const gc = analyzeGcLog(readFileOrFail(fileMap.gc));
    summaries.gc = buildGcNodeSummary(gc);
    if (gc.facts) facts.gc = gc.facts;
    if (summaries.gc.hasError) hasParseErr = true;
  }
  if (fileMap.ddl) {
    const dd = analyzeDdl(readFileOrFail(fileMap.ddl));
    summaries.ddl = buildDdlNodeSummary(dd);
    if (dd.facts) facts.ddl = dd.facts;
    if (summaries.ddl.hasError) hasParseErr = true;
  }
  if (fileMap.explain) {
    const ex = adaptExplainResult(analyzeExplain(readFileOrFail(fileMap.explain)));
    summaries.explain = ex.summary;
    if (ex.facts) facts.explain = ex.facts;
    if (ex.hasError) hasParseErr = true;
  }
  if (fileMap.jstack) {
    const js = adaptJstackResult(analyzeJstack(readFileOrFail(fileMap.jstack)));
    summaries.jstack = js.summary;
    if (js.facts) facts.jstack = js.facts;
    if (js.hasError) hasParseErr = true;
  }
  if (javaFiles.length > 0 || fileMap.java) {
    const sources = javaFiles.length > 0 ? javaFiles : [fileMap.java];
    const combined = sources.map((f) => `// === ${f} ===
${readFileOrFail(f)}`).join("\n\n");
    const jvCode = analyzeJavaCode(combined);
    summaries.java = buildJavaNodeSummary(jvCode);
    if (jvCode.facts) facts.java = jvCode.facts;
    if (summaries.java.hasError) hasParseErr = true;
  }
  const conflicts = evaluateCrossNodeConflicts(facts);
  const rawReport = buildUnifiedPreflightReport(summaries, facts, conflicts);
  const waived = applyWaivers(rawReport, waivers);
  const report = sanitizeReportForExport(waived.filteredReport, { stripTableNames: stripTables });
  if (waived.expiredWaivers.length > 0 && format === "text") {
    console.error(`[dj-check] \u8B66\u544A\uFF1A${waived.expiredWaivers.length} \u6761\u8C41\u514D\u5DF2\u8FC7\u671F\u5E76\u6062\u590D\u62E6\u622A\uFF1A${waived.expiredWaivers.map((w) => w.ruleId).join(", ")}`);
  }
  if (format === "bundle") {
    const snap = projectToSanitizedSnapshot(
      report,
      appVersionFlag ? `${serviceNameFlag ?? "service"} ${appVersionFlag}` : serviceNameFlag ?? "CLI \u626B\u63CF\u5FEB\u7167",
      { serviceName: serviceNameFlag, appVersion: appVersionFlag }
    );
    console.log(JSON.stringify(snap, null, 2));
  } else if (format === "sarif") {
    console.log(JSON.stringify(buildSarifReport(report, fileMap), null, 2));
  } else if (format === "json") {
    console.log(JSON.stringify(report, null, 2));
  } else if (format === "md") {
    console.log(buildPreflightMarkdownReport(report));
  } else {
    console.log(buildPreflightSanitizedSummary(report));
    if (waived.suppressedCount > 0) {
      console.log(`\uFF08\u5DF2\u6309\u6709\u6548\u8C41\u514D\u6291\u5236 ${waived.suppressedCount} \u6761\u547D\u4E2D\u9879\uFF09`);
    }
  }
  exitByCounts(hasParseErr, report.counts.critical, report.counts.warn, strict);
}
if (subcmd === "scan") {
  const dir = singleFile ?? ".";
  const { fileMap: autoFound, javaFiles } = discoverFiles(dir);
  const discovered = { ...autoFound, ...config.files ?? {} };
  runMultiNode(discovered, config.files?.java ? [config.files.java] : javaFiles);
}
if (subcmd === "all") {
  const fileMap = {
    ...config.files ?? {},
    ...readFlag(rawArgs, "--spring=") ? { spring: readFlag(rawArgs, "--spring=") } : {},
    ...readFlag(rawArgs, "--k8s=") ? { k8s: readFlag(rawArgs, "--k8s=") } : {},
    ...readFlag(rawArgs, "--docker=") ? { docker: readFlag(rawArgs, "--docker=") } : {},
    ...readFlag(rawArgs, "--jvm=") ? { jvm: readFlag(rawArgs, "--jvm=") } : {},
    ...readFlag(rawArgs, "--deps=") ? { deps: readFlag(rawArgs, "--deps=") } : {},
    ...readFlag(rawArgs, "--timeout=") ? { timeout: readFlag(rawArgs, "--timeout=") } : {},
    ...readFlag(rawArgs, "--mq=") ? { mq: readFlag(rawArgs, "--mq=") } : {},
    ...readFlag(rawArgs, "--gc=") ? { gc: readFlag(rawArgs, "--gc=") } : {},
    ...readFlag(rawArgs, "--ddl=") ? { ddl: readFlag(rawArgs, "--ddl=") } : {},
    ...readFlag(rawArgs, "--explain=") ? { explain: readFlag(rawArgs, "--explain=") } : {},
    ...readFlag(rawArgs, "--jstack=") ? { jstack: readFlag(rawArgs, "--jstack=") } : {},
    ...readFlag(rawArgs, "--java=") ? { java: readFlag(rawArgs, "--java=") } : {}
  };
  runMultiNode(fileMap);
}
if (!singleFile) usage();
var content = readFileOrFail(singleFile);
switch (subcmd) {
  case "k8s": {
    const result = analyzeK8sYaml(content, {
      springGraceSec: Number.isFinite(springGraceSec) ? springGraceSec : 25,
      poolAwaitSec: Number.isFinite(poolAwaitSec) ? poolAwaitSec : 15
    });
    if (format === "json") console.log(JSON.stringify(result, null, 2));
    else if (format === "md") console.log(buildMarkdownReport(result));
    else console.log(buildSanitizedSummary(result));
    exitByCounts(result.notices.some((n) => n.level === "error"), result.counts.critical, result.counts.warn, strict);
  }
  case "spring": {
    const result = analyzeSpringConfig(content);
    if (format === "json") console.log(JSON.stringify(result, null, 2));
    else if (format === "md") console.log(buildSpringMarkdownReport(result));
    else console.log(JSON.stringify(buildSpringNodeSummary(result), null, 2));
    exitByCounts(result.notices.some((n) => n.level === "error"), result.counts.critical, result.counts.warn, strict);
  }
  case "docker": {
    const result = analyzeDockerfile(content);
    if (format === "json") console.log(JSON.stringify(result, null, 2));
    else if (format === "md") console.log(buildDockerMarkdownReport(result));
    else console.log(JSON.stringify(buildDockerNodeSummary(result), null, 2));
    exitByCounts(result.notices.some((n) => n.level === "error"), result.counts.critical, result.counts.warn, strict);
  }
  case "jvm": {
    const result = analyzeJvmFlags(content);
    if (format === "json") console.log(JSON.stringify(result, null, 2));
    else if (format === "md") console.log(buildJvmMarkdownReport(result));
    else console.log(JSON.stringify(buildJvmNodeSummary(result), null, 2));
    exitByCounts(result.notices.some((n) => n.level === "error"), result.counts.critical, result.counts.warn, strict);
  }
  case "deps": {
    const result = analyzeDependencies(content);
    if (format === "json") console.log(JSON.stringify(result, null, 2));
    else if (format === "md") console.log(buildDepsMarkdownReport(result));
    else console.log(JSON.stringify(buildDepsNodeSummary(result), null, 2));
    exitByCounts(result.notices.some((n) => n.level === "error"), result.counts.critical, result.counts.warn, strict);
  }
  case "timeout": {
    const result = analyzeTimeoutChain(JSON.parse(content));
    if (format === "json") console.log(JSON.stringify(result, null, 2));
    else if (format === "md") console.log(buildTimeoutMarkdownReport(result));
    else console.log(JSON.stringify(buildTimeoutNodeSummary(result), null, 2));
    exitByCounts(false, result.counts.critical, result.counts.warn, strict);
  }
  case "mq": {
    const result = analyzeMqConfig(content);
    if (format === "json") console.log(JSON.stringify(result, null, 2));
    else if (format === "md") console.log(buildMqMarkdownReport(result));
    else console.log(JSON.stringify(buildMqNodeSummary(result), null, 2));
    exitByCounts(result.notices.some((n) => n.level === "error"), result.counts.critical, result.counts.warn, strict);
  }
  case "gc": {
    const result = analyzeGcLog(content);
    if (format === "json") console.log(JSON.stringify(result, null, 2));
    else if (format === "md") console.log(buildGcMarkdownReport(result));
    else console.log(JSON.stringify(buildGcNodeSummary(result), null, 2));
    exitByCounts(result.notices.some((n) => n.level === "error"), result.counts.critical, result.counts.warn, strict);
  }
  case "ddl": {
    const result = analyzeDdl(content);
    if (format === "json") console.log(JSON.stringify(result, null, 2));
    else if (format === "md") console.log(buildDdlMarkdownReport(result));
    else console.log(JSON.stringify(buildDdlNodeSummary(result), null, 2));
    exitByCounts(result.notices.some((n) => n.level === "error"), result.counts.critical, result.counts.warn, strict);
  }
  case "explain": {
    const result = analyzeExplain(content);
    if (format === "json") console.log(JSON.stringify(result, null, 2));
    else if (format === "md") console.log(buildExplainMarkdownReport(result));
    else console.log(buildExplainSanitizedSummary(result));
    exitByCounts(result.notices.some((n) => n.level === "error"), result.counts.critical, result.counts.warn, strict);
  }
  case "jstack": {
    const result = analyzeJstack(content);
    if (format === "json") console.log(JSON.stringify(result, null, 2));
    else if (format === "md") console.log(buildJstackMarkdownReport(result));
    else console.log(`Dancing Java jstack \u5206\u6790\u6458\u8981 \xB7 \u7EBF\u7A0B ${result.totalThreads} \xB7 \u4E25\u91CD ${result.counts.critical} \xB7 \u9AD8\u5371 ${result.counts.warn} \xB7 \u6B7B\u9501 ${result.deadlocks.length}`);
    exitByCounts(result.notices.some((n) => n.level === "error"), result.counts.critical, result.counts.warn, strict);
  }
  case "java": {
    const result = analyzeJavaCode(content);
    if (format === "json") console.log(JSON.stringify(result, null, 2));
    else if (format === "md") console.log(buildJavaMarkdownReport(result));
    else console.log(JSON.stringify(buildJavaNodeSummary(result), null, 2));
    exitByCounts(result.notices.some((n) => n.level === "error"), result.counts.critical, result.counts.warn, strict);
  }
  default:
    usage();
}
/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
