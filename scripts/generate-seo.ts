/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import fs from 'node:fs';
import path from 'node:path';
import { DOMAINS, TOPICS, type TopicMeta } from '../src/data/topics.ts';
import {
  SITE_NAME,
  buildTopicSeo,
  normalizeBasePath,
  normalizeSiteUrl,
} from '../src/lib/seo.ts';

const DIST_DIR = path.resolve(process.cwd(), 'dist');
const BASE_PATH = normalizeBasePath(process.env.VITE_BASE_PATH);
const SITE_URL = normalizeSiteUrl(process.env.VITE_SITE_URL);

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

  return [
    '<noscript>',
    '<main style="max-width:760px;margin:40px auto;padding:0 20px;font-family:system-ui,sans-serif;line-height:1.7;color:#0f172a">',
    `<h1>${escapeHtml(topic.label)}</h1>`,
    `<p>${escapeHtml(topic.subtitle)}</p>`,
    domain ? `<p>所属领域：${escapeHtml(domain.label)} · ${escapeHtml(domain.desc)}</p>` : '',
    `<p><a href="${escapeHtml(BASE_PATH)}">返回 ${escapeHtml(SITE_NAME)} 首页</a></p>`,
    linkItems ? `<ul>${linkItems}</ul>` : '',
    '<p>请启用 JavaScript 以运行交互式可视化实验与分步动画。</p>',
    '</main>',
    '</noscript>',
  ].join('');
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

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...urls,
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

  fs.writeFileSync(path.join(DIST_DIR, 'sitemap.xml'), generateSitemap(), 'utf-8');
  fs.writeFileSync(path.join(DIST_DIR, 'robots.txt'), generateRobots(), 'utf-8');
  fs.writeFileSync(path.join(DIST_DIR, '404.html'), generate404Html(), 'utf-8');

  console.log(
    `[seo] Generated ${generatedCount} static route pages, sitemap.xml, robots.txt, and 404.html (base=${BASE_PATH}, site=${SITE_URL})`
  );
}

main();
