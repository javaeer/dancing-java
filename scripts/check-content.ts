/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import fs from 'node:fs';
import path from 'node:path';
import { STUDY_TOPICS, TOPICS } from '../src/data/topics.ts';
import { PRODUCTION_GUIDES } from '../src/data/productionGuides.ts';
import { TOPIC_ENRICHMENT } from '../src/data/topicEnrichment.ts';

const FORBIDDEN_PATTERNS: Array<{ label: string; regex: RegExp }> = [
  { label: '内部系统/公司/客户线索', regex: /云楼|YL-OBS|YL-OTel|yl-otel|vidu-java-sdk|claims\.json|netty-param|kafka-layer/i },
  { label: '个人项目或技能编号', regex: /\b(pj|sk)\d{1,2}\b/ },
  { label: '个人化第一人称生产声明', regex: /我们线上|我司|本公司|我们压过|生产环境我们/ },
];

const SCAN_DIRS = ['src/data', 'src/components', 'src/lib'];
const errors: string[] = [];

// 1) Study topic enrichment coverage
for (const topic of STUDY_TOPICS) {
  const enrich = TOPIC_ENRICHMENT[topic.id];
  if (!enrich) {
    errors.push(`[missing-enrichment] ${topic.id} 缺少 TOPIC_ENRICHMENT 元数据`);
    continue;
  }
  if (!enrich.tldr || enrich.tldr.length !== 3 || enrich.tldr.some((s) => !s.trim())) {
    errors.push(`[invalid-tldr] ${topic.id} 必须包含 3 条非空 60 秒速览结论`);
  }
  if (!enrich.sources || enrich.sources.length < 1) {
    errors.push(`[missing-source] ${topic.id} 至少需要 1 条可核验出处`);
  }
  if (!enrich.nextTopics || enrich.nextTopics.length < 1) {
    errors.push(`[missing-next] ${topic.id} 至少需要 1 条推荐下一步链接`);
  } else {
    for (const target of enrich.nextTopics) {
      if (!TOPICS.some((t) => t.id === target)) {
        errors.push(`[broken-next] ${topic.id} 指向了不存在的专题 id: ${target}`);
      }
    }
  }
}

// 2) Production five-questions structure validation
for (const [id, guide] of Object.entries(PRODUCTION_GUIDES)) {
  if (!guide) continue;
  if (!guide.capacity.trim() || !guide.baselineNote.trim() || !guide.cost.trim()) {
    errors.push(`[prod-incomplete] ${id} 的 capacity / baselineNote / cost 不能为空`);
  }
  if (guide.failures.length < 3) {
    errors.push(`[prod-failures] ${id} 至少需要 3 条故障定位场景（当前 ${guide.failures.length}）`);
  }
  if (guide.tradeoffs.length < 2) {
    errors.push(`[prod-tradeoffs] ${id} 至少需要 2 组双向取舍（当前 ${guide.tradeoffs.length}）`);
  }
  if (guide.verify.length < 2) {
    errors.push(`[prod-verify] ${id} 至少需要 2 条验证/回滚条件（当前 ${guide.verify.length}）`);
  }
}

// 3) Public-safe anti-leak scan across src/
function walkTsFiles(dir: string): string[] {
  const abs = path.resolve(process.cwd(), dir);
  if (!fs.existsSync(abs)) return [];
  const out: string[] = [];
  for (const entry of fs.readdirSync(abs, { withFileTypes: true })) {
    const full = path.join(abs, entry.name);
    if (entry.isDirectory()) {
      out.push(...walkTsFiles(path.relative(process.cwd(), full)));
    } else if (/\.(ts|tsx)$/.test(entry.name)) {
      out.push(full);
    }
  }
  return out;
}

for (const dir of SCAN_DIRS) {
  for (const file of walkTsFiles(dir)) {
    const content = fs.readFileSync(file, 'utf-8');
    const rel = path.relative(process.cwd(), file);
    for (const rule of FORBIDDEN_PATTERNS) {
      const match = content.match(rule.regex);
      if (match) {
        errors.push(`[public-leak] ${rel} 命中「${rule.label}」: "${match[0]}"`);
      }
    }
  }
}

// 4) Summary statistics
const tierCounts = { quick: 0, standard: 0, deep: 0 };
const sourceCounts = { spec: 0, 'production-pattern': 0, rehearsal: 0, model: 0 };
for (const topic of STUDY_TOPICS) {
  const e = TOPIC_ENRICHMENT[topic.id];
  if (!e) continue;
  tierCounts[e.tier] += 1;
  sourceCounts[e.sourceType] += 1;
}

console.log(
  [
    `[check:content] 学习专题: ${STUDY_TOPICS.length} | 总路由: ${TOPICS.length}`,
    `[check:content] 生产五问: ${Object.keys(PRODUCTION_GUIDES).length} 页 | 出处覆盖: ${
      STUDY_TOPICS.filter((t) => (TOPIC_ENRICHMENT[t.id]?.sources.length ?? 0) > 0).length
    }/${STUDY_TOPICS.length}`,
    `[check:content] 阅读梯度: quick=${tierCounts.quick}, standard=${tierCounts.standard}, deep=${tierCounts.deep}`,
    `[check:content] 内容来源: spec=${sourceCounts.spec}, production-pattern=${sourceCounts['production-pattern']}, rehearsal=${sourceCounts.rehearsal}, model=${sourceCounts.model}`,
  ].join('\n')
);

if (errors.length > 0) {
  console.error(`\n[check:content] 发现 ${errors.length} 个问题:`);
  for (const err of errors) {
    console.error(`  - ${err}`);
  }
  process.exit(1);
}

console.log('[check:content] ALL CHECKS PASSED (公开通用口径校验通过)');
