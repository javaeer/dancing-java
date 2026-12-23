/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  Calculator,
  CheckCircle2,
  Coins,
  Scale,
  ShieldCheck,
} from 'lucide-react';
import { TOPIC_MAP, type TopicId } from '../data/topics';
import {
  SOURCE_TYPE_META,
  TIER_META,
  type ReadingTier,
  type SourceType,
  type TopicEnrichment,
} from '../data/topicEnrichment';
import type { ProductionGuide } from '../data/productionGuides';

export function SourceTypeBadge({ type }: { type: SourceType }) {
  const meta = SOURCE_TYPE_META[type];
  return (
    <span
      title={meta.desc}
      className={`inline-flex items-center px-2 py-0.5 rounded border text-[10px] font-semibold whitespace-nowrap ${meta.className}`}
    >
      {meta.label}
    </span>
  );
}

export function TierBadge({ tier }: { tier: ReadingTier }) {
  const meta = TIER_META[tier];
  return (
    <span
      title={meta.desc}
      className={`inline-flex items-center px-2 py-0.5 rounded border text-[10px] font-mono font-semibold whitespace-nowrap ${meta.className}`}
    >
      {meta.label}
    </span>
  );
}

export function QuickSummaryBanner({
  enrichment,
  hasProductionGuide,
  topicId,
}: {
  enrichment: TopicEnrichment;
  hasProductionGuide: boolean;
  topicId: TopicId;
}) {
  return (
    <div className="max-w-[1320px] mx-auto px-4 sm:px-6 pt-6">
      <div className="bg-white border border-[#E2E6EC] rounded-xl p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-mono font-semibold text-[#0F172A]">
              60 秒速览
            </span>
            <TierBadge tier={enrichment.tier} />
            <SourceTypeBadge type={enrichment.sourceType} />
          </div>
          {hasProductionGuide && (
            <button
              type="button"
              onClick={() =>
                document
                  .getElementById(`${topicId}-prod`)
                  ?.scrollIntoView({ behavior: 'smooth', block: 'start' })
              }
              className="text-[11px] font-semibold text-[#0F766E] hover:text-[#115E59] inline-flex items-center gap-1 cursor-pointer"
            >
              直达「生产五问」
              <ArrowRight className="w-3 h-3" />
            </button>
          )}
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {enrichment.tldr.map((line, i) => (
            <div
              key={line}
              className="flex items-start gap-2 text-xs text-[#334155] leading-relaxed bg-[#F8FAFC] border border-[#E2E6EC]/80 rounded-lg px-3 py-2.5"
            >
              <span className="font-mono text-[10px] font-bold text-[#1D4ED8] shrink-0 pt-0.5">
                0{i + 1}
              </span>
              <span>{line}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

type ProdTab = 'capacity' | 'failures' | 'tradeoffs' | 'verify' | 'cost';

const PROD_TABS: Array<{ id: ProdTab; label: string; icon: typeof Calculator }> = [
  { id: 'capacity', label: '容量', icon: Calculator },
  { id: 'failures', label: '故障定位', icon: AlertTriangle },
  { id: 'tradeoffs', label: '双向取舍', icon: Scale },
  { id: 'verify', label: '验证与回滚', icon: ShieldCheck },
  { id: 'cost', label: '成本账', icon: Coins },
];

export function ProductionFivePanel({
  topicId,
  guide,
}: {
  topicId: TopicId;
  guide: ProductionGuide;
}) {
  const [tab, setTab] = useState<ProdTab>('failures');

  return (
    <div className="max-w-[1320px] mx-auto px-4 sm:px-6 pb-8">
      <section
        id={`${topicId}-prod`}
        className="bg-white border border-[#E2E6EC] rounded-xl overflow-hidden scroll-mt-24"
      >
        <div className="px-4 sm:px-6 py-4 bg-[#F8FAFC] border-b border-[#E2E6EC] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="text-xs font-mono font-medium text-[#0F766E]">
              L2 通用生产层 · 从“机器里怎么跑”到“机房里怎么活”
            </div>
            <h2 className="text-base font-bold text-[#0F172A] mt-0.5">
              生产五问：容量 · 故障 · 取舍 · 验证 · 成本
            </h2>
          </div>
          <div className="flex items-center gap-1 overflow-x-auto subtle-scroll p-1 bg-[#E2E6EC]/60 rounded-md">
            {PROD_TABS.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => setTab(id)}
                className={`px-2.5 py-1.5 rounded text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap cursor-pointer transition-colors ${
                  tab === id
                    ? 'bg-white text-[#0F766E] shadow-xs'
                    : 'text-[#475569] hover:text-[#0F172A]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="p-4 sm:p-6 space-y-4">
          {tab === 'capacity' && (
            <div className="space-y-3">
              <div className="p-4 rounded-lg bg-[#F8FAFC] border border-[#E2E6EC] text-xs sm:text-[13px] leading-[1.75] text-[#1E293B]">
                {guide.capacity}
              </div>
              <div className="text-[11px] text-[#64748B] font-mono">
                口径说明：{guide.baselineNote}
              </div>
            </div>
          )}

          {tab === 'failures' && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {guide.failures.map((f, idx) => (
                <div
                  key={f.symptom}
                  className="p-4 rounded-lg border border-[#E2E6EC] bg-[#F8FAFC]/70 space-y-2"
                >
                  <div className="text-[11px] font-mono font-bold text-[#B91C1C]">
                    故障形态 0{idx + 1}
                  </div>
                  <div className="text-xs sm:text-[13px] font-semibold text-[#0F172A] leading-snug">
                    {f.symptom}
                  </div>
                  <div className="text-xs text-[#475569] leading-[1.68] pt-1 border-t border-[#E2E6EC]">
                    {f.check}
                  </div>
                </div>
              ))}
            </div>
          )}

          {tab === 'tradeoffs' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {guide.tradeoffs.map((t) => (
                <div
                  key={t.option}
                  className="p-4 rounded-lg border border-[#E2E6EC] bg-[#F8FAFC]/70 space-y-1.5"
                >
                  <div className="text-xs sm:text-[13px] font-bold text-[#1D4ED8]">
                    {t.option}
                  </div>
                  <div className="text-xs text-[#334155] leading-[1.7]">{t.cost}</div>
                </div>
              ))}
            </div>
          )}

          {tab === 'verify' && (
            <ul className="space-y-2.5">
              {guide.verify.map((item) => (
                <li
                  key={item}
                  className="flex items-start gap-2.5 p-3 rounded-lg bg-[#F0FDFA]/60 border border-[#CCFBF1] text-xs sm:text-[13px] text-[#1E293B] leading-relaxed"
                >
                  <CheckCircle2 className="w-4 h-4 text-[#0F766E] shrink-0 mt-0.5" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          )}

          {tab === 'cost' && (
            <div className="p-4 rounded-lg bg-[#FFFBEB]/60 border border-[#FDE68A] text-xs sm:text-[13px] leading-[1.75] text-[#1E293B]">
              {guide.cost}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}

export function SourcesAndNextPanel({
  enrichment,
  onSelectTopic,
}: {
  enrichment: TopicEnrichment;
  onSelectTopic: (topicId: TopicId) => void;
}) {
  const nextItems = enrichment.nextTopics
    .map((id) => TOPIC_MAP[id])
    .filter(Boolean);

  return (
    <div className="max-w-[1320px] mx-auto px-4 sm:px-6 pb-8">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-6 bg-white border border-[#E2E6EC] rounded-xl p-4 sm:p-5 space-y-3">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#0F172A]">
            <BookOpen className="w-3.5 h-3.5 text-[#1D4ED8]" />
            <span>可核验出处与延伸规范</span>
          </div>
          <ul className="space-y-2 text-xs">
            {enrichment.sources.map((s) => (
              <li
                key={`${s.label}-${s.ref}`}
                className="flex flex-wrap items-baseline justify-between gap-2 pb-2 last:pb-0 border-b last:border-b-0 border-[#F1F5F9]"
              >
                <span className="font-semibold text-[#334155]">{s.label}</span>
                <span className="font-mono text-[11px] text-[#64748B]">{s.ref}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="lg:col-span-6 bg-white border border-[#E2E6EC] rounded-xl p-4 sm:p-5 space-y-3">
          <div className="text-xs font-semibold text-[#0F172A]">推荐下一步继续阅读</div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            {nextItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTopic(item.id)}
                className="text-left p-3 rounded-lg border border-[#E2E6EC] hover:border-[#1D4ED8]/50 hover:bg-[#EFF6FF]/40 cursor-pointer transition-colors group space-y-1"
              >
                <div className="text-xs font-bold text-[#0F172A] group-hover:text-[#1D4ED8] flex items-center justify-between gap-1">
                  <span className="truncate">{item.label}</span>
                  <ArrowRight className="w-3 h-3 shrink-0" />
                </div>
                <div className="text-[10px] font-mono text-[#64748B]">
                  ~{item.readMinutes} min
                </div>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
