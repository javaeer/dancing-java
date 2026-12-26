/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import fs from 'node:fs';
import path from 'node:path';
import { loadEnv } from 'vite';
import { DOMAINS, TOPICS, type TopicMeta } from '../src/data/topics.ts';
import { DIAGNOSTIC_NODE_META, DIAGNOSTIC_NODE_ORDER, type DiagnosticNodeId } from '../src/lib/preflightTypes.ts';
import {
  SITE_NAME,
  buildTopicSeo,
  normalizeBasePath,
  normalizeSiteUrl,
} from '../src/lib/seo.ts';

const DIST_DIR = path.resolve(process.cwd(), 'dist');

function resolveMode(): string {
  const eqFlag = process.argv.find((a) => a.startsWith('--mode='));
  if (eqFlag) return eqFlag.slice('--mode='.length).trim() || 'production';
  const idx = process.argv.indexOf('--mode');
  if (idx !== -1 && process.argv[idx + 1]) return process.argv[idx + 1].trim() || 'production';
  return 'production';
}

const MODE = resolveMode();
if (fs.existsSync(path.resolve(process.cwd(), '.env.product')) && !fs.existsSync(path.resolve(process.cwd(), '.env.production'))) {
  console.warn('[seo] 检测到 .env.product，但 Vite 标准生产环境文件名是 .env.production，请重命名后重新构建。');
}
const FILE_ENV = loadEnv(MODE, process.cwd(), 'VITE_');
const BASE_PATH = normalizeBasePath(process.env.VITE_BASE_PATH?.trim() || FILE_ENV.VITE_BASE_PATH);
const SITE_URL = normalizeSiteUrl(process.env.VITE_SITE_URL?.trim() || FILE_ENV.VITE_SITE_URL);

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function escapeXml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;');
}

function safeJsonLd(data: Record<string, unknown>): string {
  return JSON.stringify(data).replaceAll('<', '\\u003c');
}

function replaceTag(html: string, pattern: RegExp, replacement: string): string {
  if (!pattern.test(html)) {
    return html;
  }
  return html.replace(pattern, replacement);
}

function renderNoscriptContent(topic: TopicMeta): string {
  const domain = DOMAINS.find((d) => d.id === topic.domain);
  const siblings = TOPICS.filter((t) => t.domain === topic.domain && t.id !== topic.id).slice(0, 8);
  const linkItems = siblings
    .map((item) => {
      const href = item.id === 'home' ? BASE_PATH : `${BASE_PATH}${item.id}/`;
      return `<li><a href="${escapeHtml(href)}">${escapeHtml(item.label)}</a></li>`;
    })
    .join('');

  const anchorItems = topic.anchors
    .map((a) => `<li>${escapeHtml(a.label)}</li>`)
    .join('');
  const keywordText = topic.keywords.slice(0, 12).join(' · ');
  const preflightLinks =
    topic.id === 'home'
      ? DIAGNOSTIC_NODE_ORDER.map(
          (id) => `<li><a href="${escapeHtml(`${BASE_PATH}preflight/${id}/`)}">${escapeHtml(DIAGNOSTIC_NODE_META[id].label)}</a></li>`
        ).join('')
      : '';

  return [
    '<noscript>',
    '<main style="max-width:780px;margin:40px auto;padding:0 20px;font-family:system-ui,sans-serif;line-height:1.7;color:#0f172a">',
    `<h1>${escapeHtml(topic.label)}</h1>`,
    `<p>${escapeHtml(topic.subtitle)}</p>`,
    domain ? `<p>所属领域：${escapeHtml(domain.label)} · ${escapeHtml(domain.desc)} · 预计阅读 ${topic.readMinutes} 分钟</p>` : '',
    keywordText ? `<p>核心关键词：${escapeHtml(keywordText)}</p>` : '',
    anchorItems ? `<h2>本页核心章节</h2><ul>${anchorItems}</ul>` : '',
    preflightLinks ? `<h2>12 大纯前端发布体检节点</h2><ul>${preflightLinks}</ul>` : '',
    `<p><a href="${escapeHtml(BASE_PATH)}">返回 ${escapeHtml(SITE_NAME)} 首页</a> · <a href="${escapeHtml(`${BASE_PATH}preflight/`)}">发布体检清单总览</a></p>`,
    linkItems ? `<h2>同领域相关专题</h2><ul>${linkItems}</ul>` : '',
    '<p>请启用 JavaScript 以运行交互式可视化实验、本地诊断引擎与分步动画。</p>',
    '</main>',
    '</noscript>',
  ].join('');
}

function renderPreflightPageHtml(template: string, nodeId?: DiagnosticNodeId): string {
  const isOverview = !nodeId;
  const meta = nodeId ? DIAGNOSTIC_NODE_META[nodeId] : null;
  const title = isOverview
    ? `发布体检清单（12 节点 Pre-flight Check） · ${SITE_NAME}`
    : `${meta!.label} · 发布体检清单 · ${SITE_NAME}`;
  const description = isOverview
    ? '纯前端本地运行的 12 节点 Java 发布体检清单：支持本地项目目录直扫、跨层参数冲突联动、Unified Diff 补丁、多版本趋势追踪与 dj-check SARIF 门禁。'
    : `${meta!.label}（${meta!.stage}）：${meta!.summaryHint}。数据仅驻留浏览器内存，支持脱敏导出与 CI 门禁复核。`;
  const canonicalUrl = isOverview ? `${SITE_URL}/preflight/` : `${SITE_URL}/preflight/${nodeId}/`;
  const targetAppUrl = isOverview ? BASE_PATH : `${BASE_PATH}?tool=${nodeId}`;
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'SoftwareApplication',
    name: isOverview ? `${SITE_NAME} 发布体检清单` : `${SITE_NAME} · ${meta!.label}`,
    applicationCategory: 'DeveloperApplication',
    operatingSystem: 'Web Browser',
    description,
    url: canonicalUrl,
    offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
  };
  const nodeLinks = DIAGNOSTIC_NODE_ORDER.map(
    (id) =>
      `<li><a href="${escapeHtml(`${BASE_PATH}preflight/${id}/`)}">${escapeHtml(DIAGNOSTIC_NODE_META[id].label)}</a> — ${escapeHtml(DIAGNOSTIC_NODE_META[id].summaryHint)}</li>`
  ).join('');

  const noscript = [
    '<noscript>',
    '<main style="max-width:780px;margin:40px auto;padding:0 20px;font-family:system-ui,sans-serif;line-height:1.7;color:#0f172a">',
    `<h1>${escapeHtml(isOverview ? '发布体检清单（12 节点 Pre-flight Check）' : meta!.label)}</h1>`,
    `<p>${escapeHtml(description)}</p>`,
    `<p><a href="${escapeHtml(targetAppUrl)}">打开交互工作台</a> · <a href="${escapeHtml(BASE_PATH)}">返回首页</a></p>`,
    `<h2>全部 12 个体检节点</h2><ul>${nodeLinks}</ul>`,
    '<p>CLI 自动扫描：<code>npx tsx scripts/dj-check.ts scan . --format=sarif</code></p>',
    '</main>',
    '</noscript>',
  ].join('');

  let html = template;
  html = replaceTag(html, /<title>[\s\S]*?<\/title>/i, `<title>${escapeHtml(title)}</title>`);
  html = replaceTag(html, /<meta\s+name="description"\s+content="[^"]*"\s*\/?>/i, `<meta name="description" content="${escapeHtml(description)}" />`);
  html = replaceTag(html, /<link\s+rel="canonical"\s+href="[^"]*"\s*\/?>/i, `<link rel="canonical" href="${escapeHtml(canonicalUrl)}" />`);
  html = replaceTag(html, /<meta\s+property="og:title"\s+content="[^"]*"\s*\/?>/i, `<meta property="og:title" content="${escapeHtml(title)}" />`);
  html = replaceTag(html, /<meta\s+property="og:description"\s+content="[^"]*"\s*\/?>/i, `<meta property="og:description" content="${escapeHtml(description)}" />`);
  const imageUrl = `${SITE_URL}/og-image.png`;
  html = replaceTag(html, /<meta\s+property="og:url"\s+content="[^"]*"\s*\/?>/i, `<meta property="og:url" content="${escapeHtml(canonicalUrl)}" />`);
  html = replaceTag(html, /<meta\s+property="og:image"\s+content="[^"]*"\s*\/?>/i, `<meta property="og:image" content="${escapeHtml(imageUrl)}" />`);
  html = replaceTag(html, /<meta\s+name="twitter:title"\s+content="[^"]*"\s*\/?>/i, `<meta name="twitter:title" content="${escapeHtml(title)}" />`);
  html = replaceTag(html, /<meta\s+name="twitter:description"\s+content="[^"]*"\s*\/?>/i, `<meta name="twitter:description" content="${escapeHtml(description)}" />`);
  html = replaceTag(html, /<meta\s+name="twitter:image"\s+content="[^"]*"\s*\/?>/i, `<meta name="twitter:image" content="${escapeHtml(imageUrl)}" />`);
  html = replaceTag(html, /<script\s+type="application\/ld\+json"\s+id="dj-jsonld">[\s\S]*?<\/script>/i, `<script type="application/ld+json" id="dj-jsonld">${safeJsonLd(jsonLd)}</script>`);
  html = replaceTag(html, /<div\s+id="root">[\s\S]*?<\/div>/i, `<div id="root">${noscript}</div>`);
  return html;
}

function renderTopicHtml(template: string, topic: TopicMeta): string {
  const seo = buildTopicSeo(topic.id, SITE_URL);
  let html = template;

  html = replaceTag(html, /<title>[\s\S]*?<\/title>/i, `<title>${escapeHtml(seo.title)}</title>`);
  html = replaceTag(
    html,
    /<meta\s+name="description"\s+content="[^"]*"\s*\/?>/i,
    `<meta name="description" content="${escapeHtml(seo.description)}" />`
  );
  html = replaceTag(
    html,
    /<link\s+rel="canonical"\s+href="[^"]*"\s*\/?>/i,
    `<link rel="canonical" href="${escapeHtml(seo.canonicalUrl)}" />`
  );
  html = replaceTag(
    html,
    /<meta\s+property="og:type"\s+content="[^"]*"\s*\/?>/i,
    `<meta property="og:type" content="${escapeHtml(seo.ogType)}" />`
  );
  html = replaceTag(
    html,
    /<meta\s+property="og:title"\s+content="[^"]*"\s*\/?>/i,
    `<meta property="og:title" content="${escapeHtml(seo.title)}" />`
  );
  html = replaceTag(
    html,
    /<meta\s+property="og:description"\s+content="[^"]*"\s*\/?>/i,
    `<meta property="og:description" content="${escapeHtml(seo.description)}" />`
  );
  html = replaceTag(
    html,
    /<meta\s+property="og:url"\s+content="[^"]*"\s*\/?>/i,
    `<meta property="og:url" content="${escapeHtml(seo.canonicalUrl)}" />`
  );
  html = replaceTag(
    html,
    /<meta\s+property="og:image"\s+content="[^"]*"\s*\/?>/i,
    `<meta property="og:image" content="${escapeHtml(seo.imageUrl)}" />`
  );
  html = replaceTag(
    html,
    /<meta\s+property="og:image:alt"\s+content="[^"]*"\s*\/?>/i,
    `<meta property="og:image:alt" content="${escapeHtml(seo.imageAlt)}" />`
  );
  html = replaceTag(
    html,
    /<meta\s+name="twitter:title"\s+content="[^"]*"\s*\/?>/i,
    `<meta name="twitter:title" content="${escapeHtml(seo.title)}" />`
  );
  html = replaceTag(
    html,
    /<meta\s+name="twitter:description"\s+content="[^"]*"\s*\/?>/i,
    `<meta name="twitter:description" content="${escapeHtml(seo.description)}" />`
  );
  html = replaceTag(
    html,
    /<meta\s+name="twitter:image"\s+content="[^"]*"\s*\/?>/i,
    `<meta name="twitter:image" content="${escapeHtml(seo.imageUrl)}" />`
  );
  html = replaceTag(
    html,
    /<script\s+type="application\/ld\+json"\s+id="dj-jsonld">[\s\S]*?<\/script>/i,
    `<script type="application/ld+json" id="dj-jsonld">${safeJsonLd(seo.jsonLd)}</script>`
  );

  // Add crawlable noscript summary inside #root for non-JS crawlers
  html = replaceTag(
    html,
    /<div\s+id="root">[\s\S]*?<\/div>/i,
    `<div id="root">${renderNoscriptContent(topic)}</div>`
  );

  return html;
}

function generateSitemap(): string {
  const today = new Date().toISOString().slice(0, 10);
  const urls = TOPICS.map((topic) => {
    const loc = topic.id === 'home' ? `${SITE_URL}/` : `${SITE_URL}/${topic.id}/`;
    const priority = topic.id === 'home' ? '1.0' : topic.domain === 'overview' ? '0.9' : '0.8';
    const changefreq = topic.domain === 'overview' ? 'weekly' : 'monthly';
    return [
      '  <url>',
      `    <loc>${escapeXml(loc)}</loc>`,
      `    <lastmod>${today}</lastmod>`,
      `    <changefreq>${changefreq}</changefreq>`,
      `    <priority>${priority}</priority>`,
      '  </url>',
    ].join('\n');
  });

  const preflightUrls = [
    `${SITE_URL}/preflight/`,
    ...DIAGNOSTIC_NODE_ORDER.map((id) => `${SITE_URL}/preflight/${id}/`),
  ].map((loc) =>
    [
      '  <url>',
      `    <loc>${escapeXml(loc)}</loc>`,
      `    <lastmod>${today}</lastmod>`,
      '    <changefreq>weekly</changefreq>',
      '    <priority>0.9</priority>',
      '  </url>',
    ].join('\n')
  );

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...urls,
    ...preflightUrls,
    '</urlset>',
    '',
  ].join('\n');
}

function generateRobots(): string {
  return [
    'User-agent: *',
    'Allow: /',
    '',
    `Sitemap: ${SITE_URL}/sitemap.xml`,
    '',
  ].join('\n');
}

function generate404Html(): string {
  const safeBase = JSON.stringify(BASE_PATH);
  const validIds = JSON.stringify(TOPICS.map((t) => t.id));
  return `<!doctype html>
<html lang="zh-CN">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <meta name="robots" content="noindex" />
    <title>正在跳转 · ${escapeHtml(SITE_NAME)}</title>
    <script>
      (function () {
        var base = ${safeBase};
        var valid = ${validIds};
        var path = window.location.pathname || '/';
        var rel = path.indexOf(base) === 0 ? path.slice(base.length) : path.replace(/^\\/+/, '');
        var first = rel.split('/').filter(Boolean)[0] || '';
        if (valid.indexOf(first) !== -1 && first !== 'home') {
          window.location.replace(base + '?p=' + encodeURIComponent(first) + (window.location.hash || ''));
        } else {
          window.location.replace(base);
        }
      })();
    </script>
  </head>
  <body>
    <p>正在返回 <a href="${escapeHtml(BASE_PATH)}">${escapeHtml(SITE_NAME)}</a>...</p>
  </body>
</html>
`;
}

function main() {
  const indexPath = path.join(DIST_DIR, 'index.html');
  if (!fs.existsSync(indexPath)) {
    throw new Error(`Expected built HTML at ${indexPath}. Run vite build first.`);
  }

  const template = fs.readFileSync(indexPath, 'utf-8');
  let generatedCount = 0;

  for (const topic of TOPICS) {
    const html = renderTopicHtml(template, topic);
    if (topic.id === 'home') {
      fs.writeFileSync(indexPath, html, 'utf-8');
    } else {
      const topicDir = path.join(DIST_DIR, topic.id);
      fs.mkdirSync(topicDir, { recursive: true });
      fs.writeFileSync(path.join(topicDir, 'index.html'), html, 'utf-8');
    }
    generatedCount += 1;
  }

  // Generate dedicated static SEO landing pages for Pre-flight overview + all 12 diagnostic nodes
  const preflightRoot = path.join(DIST_DIR, 'preflight');
  fs.mkdirSync(preflightRoot, { recursive: true });
  fs.writeFileSync(path.join(preflightRoot, 'index.html'), renderPreflightPageHtml(template), 'utf-8');
  generatedCount += 1;

  for (const nodeId of DIAGNOSTIC_NODE_ORDER) {
    const nodeDir = path.join(preflightRoot, nodeId);
    fs.mkdirSync(nodeDir, { recursive: true });
    fs.writeFileSync(path.join(nodeDir, 'index.html'), renderPreflightPageHtml(template, nodeId), 'utf-8');
    generatedCount += 1;
  }

  fs.writeFileSync(path.join(DIST_DIR, 'sitemap.xml'), generateSitemap(), 'utf-8');
  fs.writeFileSync(path.join(DIST_DIR, 'robots.txt'), generateRobots(), 'utf-8');
  fs.writeFileSync(path.join(DIST_DIR, '404.html'), generate404Html(), 'utf-8');

  console.log(
    `[seo] Generated ${generatedCount} static route pages (incl. 13 preflight pages), sitemap.xml, robots.txt, and 404.html (base=${BASE_PATH}, site=${SITE_URL})`
  );
}

main();
