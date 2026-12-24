/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import fs from 'node:fs';
import path from 'node:path';
import { analyzeK8sYaml, buildMarkdownReport } from '../src/lib/k8sAnalyzer.ts';
import { buildSanitizedSummary } from '../src/lib/k8sPatcher.ts';

function usage(): never {
  console.error(
    [
      '用法: tsx scripts/dj-check.ts <manifest.yaml> [选项]',
      '',
      '选项:',
      '  --format=text|md|json   输出格式（默认 text）',
      '  --strict                命中高危(warn)也返回非 0 退出码',
      '  --spring-grace=<秒>     覆盖 Spring graceful 停机窗口（默认 25）',
      '  --pool-await=<秒>       覆盖自定义线程池收尾等待（默认 15）',
    ].join('\n')
  );
  process.exit(2);
}

const args = process.argv.slice(2);
const fileArg = args.find((a) => !a.startsWith('--'));
if (!fileArg) usage();

const format = (args.find((a) => a.startsWith('--format='))?.split('=')[1] ?? 'text') as
  | 'text'
  | 'md'
  | 'json';
const strict = args.includes('--strict');
const springGraceSec = Number(args.find((a) => a.startsWith('--spring-grace='))?.split('=')[1] ?? 25);
const poolAwaitSec = Number(args.find((a) => a.startsWith('--pool-await='))?.split('=')[1] ?? 15);

const absPath = path.resolve(process.cwd(), fileArg);
if (!fs.existsSync(absPath)) {
  console.error(`[dj-check] 文件不存在: ${fileArg}`);
  process.exit(2);
}

const yamlContent = fs.readFileSync(absPath, 'utf-8');
const result = analyzeK8sYaml(yamlContent, {
  springGraceSec: Number.isFinite(springGraceSec) ? springGraceSec : 25,
  poolAwaitSec: Number.isFinite(poolAwaitSec) ? poolAwaitSec : 15,
});

if (format === 'json') {
  console.log(JSON.stringify(result, null, 2));
} else if (format === 'md') {
  console.log(buildMarkdownReport(result));
} else {
  console.log(buildSanitizedSummary(result));
}

const hasParseError = result.notices.some((n) => n.level === 'error');
if (hasParseError || result.counts.critical > 0 || (strict && result.counts.warn > 0)) {
  process.exit(1);
}
