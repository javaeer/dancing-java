/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState } from 'react';
import { ArrowRight, Bookmark, CheckCircle2, ChevronDown } from 'lucide-react';
import {
  CORE_LAB_TOPICS,
  DOMAINS,
  REFERENCE_TOPICS,
  STUDY_TOPICS,
  TOPIC_MAP,
  type TopicId,
} from '../data/topics';
import { PRODUCTION_GUIDES } from '../data/productionGuides';
import { K8sDiagnosticWorkbench } from './K8sDiagnosticWorkbench';

type RefFilter = 'all' | 'prod' | 'todo' | 'bookmarked';

interface HomeHubProps {
  onSelectTopic: (topicId: TopicId, anchor?: string) => void;
  onOpenSearch: () => void;
  completed: TopicId[];
  bookmarks: TopicId[];
  lastTopic: TopicId;
}

export function HomeHub({
  onSelectTopic,
  onOpenSearch,
  completed,
  bookmarks,
  lastTopic,
}: HomeHubProps) {
  const [refExpanded, setRefExpanded] = useState(true);
  const [refFilter, setRefFilter] = useState<RefFilter>('all');

  const doneCount = completed.filter((id) => STUDY_TOPICS.some((t) => t.id === id)).length;
  const resumeMeta =
    lastTopic && lastTopic !== 'home' && TOPIC_MAP[lastTopic]
      ? TOPIC_MAP[lastTopic]
      : TOPIC_MAP.k8sspring;

  const filteredRefs = REFERENCE_TOPICS.filter((item) => {
    if (refFilter === 'prod') return Boolean(PRODUCTION_GUIDES[item.id]);
    if (refFilter === 'todo') return !completed.includes(item.id);
    if (refFilter === 'bookmarked') return bookmarks.includes(item.id);
    return true;
  });

  return (
    <div className="space-y-12 pb-16">
      {/* Fold 1: Direct Diagnostic Workbench Entry */}
      <K8sDiagnosticWorkbench onSelectTopic={onSelectTopic} />

      {/* Fold 2: Core Interactive Labs (Honest Tier: 14 True Simulations) */}
      <section id="hub-core-labs" className="max-w-[1360px] mx-auto px-4 sm:px-6 space-y-5 scroll-mt-20">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 border-t border-[#E2E6EC] pt-10">
          <div className="space-y-1">
            <div className="text-xs text-[#64748B]">
              诚实分层 · 仅保留具备真实状态机、计算器或排障剧本的模块
            </div>
            <h2 className="text-xl font-bold text-[#0F172A]">
              核心原理实验（{CORE_LAB_TOPICS.length} 项）
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-4 text-xs">
            <span className="font-mono tabular-nums text-[#64748B]">
              学习进度 {doneCount}/{STUDY_TOPICS.length}
            </span>
            <button
              type="button"
              onClick={() => onSelectTopic(resumeMeta.id)}
              className="text-[#1D4ED8] hover:underline font-semibold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
            >
              继续：{resumeMeta.label}
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
          {CORE_LAB_TOPICS.map((topic) => {
            const done = completed.includes(topic.id);
            const saved = bookmarks.includes(topic.id);
            const dom = DOMAINS.find((d) => d.id === topic.domain);
            return (
              <button
                key={topic.id}
                type="button"
                onClick={() => onSelectTopic(topic.id)}
                className="text-left p-4 bg-white border border-[#E2E6EC] hover:border-[#1D4ED8]/50 rounded-lg cursor-pointer transition-colors group flex flex-col justify-between gap-2.5"
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-[11px] text-[#64748B]">
                    <span>{dom?.shortLabel ?? '实验'}</span>
                    <div className="flex items-center gap-1.5">
                      {done && <CheckCircle2 className="w-3.5 h-3.5 text-[#0F766E]" />}
                      {saved && <Bookmark className="w-3 h-3 text-[#B45309]" fill="currentColor" />}
                      <span className="font-mono tabular-nums">{topic.readMinutes} min</span>
                    </div>
                  </div>
                  <div className="text-sm font-bold text-[#0F172A] group-hover:text-[#1D4ED8] transition-colors">
                    {topic.label}
                  </div>
                  <p className="text-xs text-[#64748B] line-clamp-2 leading-relaxed">
                    {topic.subtitle}
                  </p>
                </div>
              </button>
            );
          })}
        </div>

        {/* Upcoming Tools Strip (Transparent Roadmap, No Fake Buttons) */}
        <div className="pt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#64748B]">
          <span className="font-semibold text-[#0F172A]">后续诊断器规划：</span>
          <span>MySQL EXPLAIN 执行计划诊断器（二期）</span>
          <span aria-hidden="true">·</span>
          <span>jstack 线程栈死锁与阻塞分析器（三期）</span>
          <span aria-hidden="true">·</span>
          <span>CI 实测基准自动化输出（见 docs/BENCHMARKS_PLAN.md）</span>
        </div>
      </section>

      {/* Fold 3: Reference Appendix (Honest Tier: 51 Quick-Reference Notes) */}
      <section id="hub-reference" className="max-w-[1360px] mx-auto px-4 sm:px-6 space-y-5 scroll-mt-20">
        <div className="border-t border-[#E2E6EC] pt-10 flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="space-y-1">
            <button
              type="button"
              onClick={() => setRefExpanded((v) => !v)}
              className="inline-flex items-center gap-2 text-left cursor-pointer group"
            >
              <h2 className="text-xl font-bold text-[#0F172A] group-hover:text-[#1D4ED8] transition-colors">
                工程速查附录（{REFERENCE_TOPICS.length} 篇）
              </h2>
              <ChevronDown
                className={`w-5 h-5 text-[#64748B] transition-transform ${
                  refExpanded ? 'rotate-180' : ''
                }`}
              />
            </button>
            <p className="text-xs text-[#64748B]">
              以概念梳理、架构权衡与诊断规则延伸阅读为主，保留全部既有直链供检索与排障时查阅。
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 p-1 bg-[#E2E6EC]/60 rounded-md text-xs">
              {(
                [
                  { id: 'all', label: `全部 ${REFERENCE_TOPICS.length}` },
                  { id: 'prod', label: '含生产五问' },
                  { id: 'todo', label: '未学' },
                  { id: 'bookmarked', label: `收藏 ${bookmarks.length}` },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setRefFilter(tab.id);
                    setRefExpanded(true);
                  }}
                  className={`px-2.5 py-1 rounded font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                    refFilter === tab.id ? 'bg-white text-[#1D4ED8] shadow-xs' : 'text-[#475569]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={onOpenSearch}
              className="px-3 py-1.5 rounded-md border border-[#E2E6EC] bg-white hover:bg-[#F8FAFC] text-xs font-medium text-[#334155] whitespace-nowrap cursor-pointer"
            >
              全文检索
            </button>
          </div>
        </div>

        {refExpanded && (
          <div className="bg-white border border-[#E2E6EC] rounded-lg overflow-hidden">
            {filteredRefs.length === 0 ? (
              <div className="px-6 py-10 text-center text-xs text-[#64748B]">
                当前筛选下暂无速查条目
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 divide-y md:divide-y-0">
                {filteredRefs.map((item) => {
                  const dom = DOMAINS.find((d) => d.id === item.domain);
                  const done = completed.includes(item.id);
                  const hasProd = Boolean(PRODUCTION_GUIDES[item.id]);
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => onSelectTopic(item.id)}
                      className="text-left px-4 py-3 border-b border-r border-[#F1F5F9] hover:bg-[#F8FAFC] flex items-center justify-between gap-3 cursor-pointer transition-colors group"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="text-[13px] font-semibold text-[#0F172A] group-hover:text-[#1D4ED8] truncate">
                            {item.label}
                          </span>
                          {done && <CheckCircle2 className="w-3.5 h-3.5 text-[#0F766E] shrink-0" />}
                        </div>
                        <div className="text-[11px] text-[#64748B] truncate mt-0.5">
                          {dom?.shortLabel}
                          {hasProd ? ' · 含生产五问' : ''}
                          {' · '}
                          {item.subtitle}
                        </div>
                      </div>
                      <span className="text-[10.5px] font-mono tabular-nums text-[#94A3B8] shrink-0">
                        {item.readMinutes}m
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
