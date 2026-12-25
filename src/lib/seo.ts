/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { DOMAINS, TOPIC_MAP, type TopicId } from '../data/topics';

export const SITE_NAME = 'Dancing Java';
export const DEFAULT_SITE_URL = 'https://javaeer.github.io/dancing-java';
export const HOME_TITLE = 'Dancing Java · 11 节点 Java 发布体检清单与后端原理实验';
export const HOME_DESCRIPTION =
  '纯前端本地运行的 Java 发布体检清单（Pre-flight Check）：覆盖 Spring 配置、K8s/JVM YAML、Dockerfile、JVM 启动参数、依赖安全基线、超时预算、MQ 配置、GC 日志、jstack、MySQL DDL 与 EXPLAIN 十一大节点联动诊断，附 14 项核心交互实验与 51 篇工程速查附录。';

export interface TopicSeoMeta {
  title: string;
  description: string;
  canonicalUrl: string;
  imageUrl: string;
  imageAlt: string;
  ogType: 'website' | 'article';
  jsonLd: Record<string, unknown>;
}

function truncate(text: string, maxLen: number): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (clean.length <= maxLen) return clean;
  return `${clean.slice(0, maxLen - 1).trim()}…`;
}

export function normalizeBasePath(rawBase?: string): string {
  const trimmed = rawBase?.trim() ?? '';
  if (!trimmed || trimmed === '/') return '/';
  const withLeading = trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
  return `${withLeading.replace(/\/+$/, '')}/`;
}

export function normalizeSiteUrl(rawUrl?: string): string {
  const trimmed = rawUrl?.trim() ?? '';
  if (!trimmed) return DEFAULT_SITE_URL;
  return trimmed.replace(/\/+$/, '');
}

export function buildTopicPath(topicId: TopicId, basePath = '/'): string {
  const base = normalizeBasePath(basePath);
  return topicId === 'home' ? base : `${base}${topicId}/`;
}

export function buildTopicSeo(topicId: TopicId, siteUrl: string = DEFAULT_SITE_URL): TopicSeoMeta {
  const origin = normalizeSiteUrl(siteUrl);
  const imageUrl = `${origin}/og-image.png`;

  if (topicId === 'home' || !TOPIC_MAP[topicId]) {
    return {
      title: HOME_TITLE,
      description: HOME_DESCRIPTION,
      canonicalUrl: `${origin}/`,
      imageUrl,
      imageAlt: `${SITE_NAME} — 11-Node Java Pre-flight Check & 65 Backend Engineering Topics`,
      ogType: 'website',
      jsonLd: {
        '@context': 'https://schema.org',
        '@type': 'WebApplication',
        name: SITE_NAME,
        alternateName: HOME_TITLE,
        description: HOME_DESCRIPTION,
        url: `${origin}/`,
        image: imageUrl,
        inLanguage: 'zh-CN',
        applicationCategory: 'EducationalApplication',
        operatingSystem: 'Web',
        isAccessibleForFree: true,
        license: 'https://www.apache.org/licenses/LICENSE-2.0',
        offers: {
          '@type': 'Offer',
          price: '0',
          priceCurrency: 'USD',
        },
      },
    };
  }

  const topic = TOPIC_MAP[topicId];
  const domain = DOMAINS.find((d) => d.id === topic.domain);
  const canonicalUrl = `${origin}/${topic.id}/`;
  const title = `${topic.label} · ${SITE_NAME}`;
  const description = truncate(
    `${topic.subtitle}。所属领域：${domain?.label ?? '后端架构'}，约 ${topic.readMinutes} 分钟交互式实验与源码对照，关键词：${topic.keywords.slice(0, 6).join('、')}。`,
    158
  );

  return {
    title,
    description,
    canonicalUrl,
    imageUrl,
    imageAlt: `${topic.label} — ${SITE_NAME}`,
    ogType: 'article',
    jsonLd: {
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'LearningResource',
          name: topic.label,
          headline: title,
          description,
          url: canonicalUrl,
          image: imageUrl,
          inLanguage: 'zh-CN',
          educationalUse: 'self-study',
          learningResourceType: 'Interactive Simulation',
          timeRequired: `PT${Math.max(1, topic.readMinutes)}M`,
          keywords: topic.keywords.join(', '),
          isAccessibleForFree: true,
          license: 'https://www.apache.org/licenses/LICENSE-2.0',
          isPartOf: {
            '@type': 'WebSite',
            name: SITE_NAME,
            url: `${origin}/`,
          },
        },
        {
          '@type': 'BreadcrumbList',
          itemListElement: [
            {
              '@type': 'ListItem',
              position: 1,
              name: SITE_NAME,
              item: `${origin}/`,
            },
            {
              '@type': 'ListItem',
              position: 2,
              name: domain?.label ?? '专题',
              item: `${origin}/`,
            },
            {
              '@type': 'ListItem',
              position: 3,
              name: topic.label,
              item: canonicalUrl,
            },
          ],
        },
      ],
    },
  };
}
