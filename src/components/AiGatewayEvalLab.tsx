import { useState } from 'react';
import { Activity, AlertTriangle, CheckCircle2, ShieldCheck, Sparkles } from 'lucide-react';
import { FollowUpPanel } from './lab/LabKit';

type RouterScenario = 'cache_hit' | 'primary_ok' | 'rate_limit_fallback';

const EVAL_RUNS = [
  {
    id: 'baseline',
    label: 'v1 纯向量召回（无 Rerank）',
    recallAt5: 0.68,
    faithfulness: 0.71,
    relevance: 0.74,
    p95LatencyMs: 920,
    costPer1kReq: '$4.20',
    note: '报错码和精确字段名频繁漏召回，大模型在缺乏依据时开始产生幻觉编造。',
  },
  {
    id: 'hybrid_rrf',
    label: 'v2 BM25+向量 RRF + Rerank',
    recallAt5: 0.89,
    faithfulness: 0.88,
    relevance: 0.9,
    p95LatencyMs: 1180,
    costPer1kReq: '$4.65',
    note: 'Recall@5 暴涨 21 个百分点，但精排多引入 ~260ms 延迟与少量推理成本。',
  },
  {
    id: 'semantic_cache',
    label: 'v3 + 语义缓存 + 小模型路由',
    recallAt5: 0.91,
    faithfulness: 0.92,
    relevance: 0.91,
    p95LatencyMs: 410,
    costPer1kReq: '$1.45',
    note: '38% 高频相似问题直接命中语义缓存，简单分类分流给轻量模型，成本下降 69%、P95 降 65%。',
  },
];

export function AiGatewayEvalLab() {
  const [scenario, setScenario] = useState<RouterScenario>('rate_limit_fallback');
  const [evalIdx, setEvalIdx] = useState(2);
  const [similarityThreshold, setSimilarityThreshold] = useState(0.92);

  const run = EVAL_RUNS[evalIdx];
  const estimatedHitRate = Math.max(8, Math.min(62, Math.round((0.98 - similarityThreshold) * 320 + 18)));
  const falseHitRisk = similarityThreshold < 0.88 ? '高（容易张冠李戴返回错误答案！）' : similarityThreshold < 0.91 ? '中（建议按租户+意图隔离）' : '低（生产推荐安全区）';

  return (
    <div id="aigw-router" className="max-w-[1320px] mx-auto px-6 py-12 space-y-12">
      <section className="max-w-4xl">
        <div className="text-xs font-medium text-[#64748B] mb-2">
          v7 真实生产 · 2026 高溢价 AI 工程治理（AI Gateway + 离线评测）
        </div>
        <h1 className="text-[clamp(1.9rem,3.4vw,2.8rem)] font-bold tracking-tight leading-[1.15] text-[#0F172A] [text-wrap:balance]">
          AI Gateway 流量治理、语义缓存与 RAG 离线评测（Eval）体系
        </h1>
        <p className="mt-3 text-[15px] leading-[1.7] text-[#475569] max-w-[68ch]">
          能跑通 Demo 和能上亿级流量生产之间，差着一整套 <strong>AI 网关（语义缓存、TPM/RPM 令牌桶限流、主备多模型降级路由）</strong>
          与可量化的 <strong>离线黄金数据集评测（Recall@K / Faithfulness 忠实度）</strong>。
        </p>
      </section>

      {/* Lab 1: AI Gateway Router */}
      <section className="bg-white border border-[#E2E6EC] rounded-lg overflow-hidden">
        <div className="px-6 py-4 bg-[#F8FAFC] border-b border-[#E2E6EC] flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <div className="text-xs font-mono text-[#1D4ED8] font-medium">实验 01 · 生产级 AI Gateway 请求路由与降级链路</div>
            <h2 className="text-base font-bold text-[#0F172A] mt-0.5">模拟缓存命中、正常主模型调用与 429 限流跨厂商无缝切换</h2>
          </div>
          <div className="flex flex-wrap gap-1 p-1 bg-[#E2E6EC]/60 rounded-md text-xs">
            {(
              [
                ['cache_hit', '语义缓存命中'],
                ['primary_ok', '主模型正常响应'],
                ['rate_limit_fallback', '429 限流熔断降级'],
              ] as Array<[RouterScenario, string]>
            ).map(([k, label]) => (
              <button
                key={k}
                type="button"
                onClick={() => setScenario(k)}
                className={`px-3 py-1.5 rounded font-semibold cursor-pointer ${
                  scenario === k ? 'bg-white text-[#1D4ED8] shadow-xs' : 'text-[#475569]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="p-6 space-y-5 canvas-grid">
          <div className="overflow-x-auto subtle-scroll bg-white border border-[#E2E6EC] rounded-lg p-4">
            <svg viewBox="0 0 820 190" className="w-full min-w-[640px] block" role="img" aria-label="AI Gateway 路由与降级拓扑图">
              {/* Client */}
              <rect x="16" y="66" width="120" height="58" rx="8" fill="#EFF6FF" stroke="#1D4ED8" strokeWidth="1.6" />
              <text x="76" y="92" textAnchor="middle" fontSize="11" fontWeight="700" fill="#1D4ED8">业务服务</text>
              <text x="76" y="109" textAnchor="middle" fontSize="9.5" fill="#475569">Prompt + tenantId</text>

              {/* Guardrail + Rate Limit */}
              <line x1="136" y1="95" x2="180" y2="95" stroke="#1D4ED8" strokeWidth="2" />
              <rect x="180" y="42" width="150" height="106" rx="8" fill="#F8FAFC" stroke="#0F172A" strokeWidth="1.6" />
              <text x="255" y="66" textAnchor="middle" fontSize="11" fontWeight="700" fill="#0F172A">AI Gateway</text>
              <text x="255" y="88" textAnchor="middle" fontSize="9.5" fill="#334155">1. PII 脱敏 &amp; 防注入</text>
              <text x="255" y="107" textAnchor="middle" fontSize="9.5" fill="#334155">2. 租户 TPM 令牌桶</text>
              <text x="255" y="126" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#1D4ED8">3. 语义缓存校验</text>

              {/* Cache Node */}
              <line
                x1="330"
                y1="62"
                x2="415"
                y2="38"
                stroke={scenario === 'cache_hit' ? '#0F766E' : '#CBD5E1'}
                strokeWidth={scenario === 'cache_hit' ? 3 : 1.5}
              />
              <rect
                x="415"
                y="14"
                width="175"
                height="48"
                rx="8"
                fill={scenario === 'cache_hit' ? '#F0FDFA' : '#FFFFFF'}
                stroke={scenario === 'cache_hit' ? '#0F766E' : '#CBD5E1'}
                strokeWidth={scenario === 'cache_hit' ? 2.2 : 1.2}
              />
              <text x="502" y="35" textAnchor="middle" fontSize="10.5" fontWeight="700" fill={scenario === 'cache_hit' ? '#0F766E' : '#475569'}>
                Redis Vector 语义缓存
              </text>
              <text x="502" y="51" textAnchor="middle" fontSize="9.5" fill="#64748B">
                {scenario === 'cache_hit' ? 'Cosine ≥ 0.92 命中! 24ms 返回' : '未命中 → 放行至模型路由'}
              </text>

              {/* Primary Model */}
              <line
                x1="330"
                y1="95"
                x2="415"
                y2="95"
                stroke={scenario === 'primary_ok' ? '#1D4ED8' : scenario === 'rate_limit_fallback' ? '#B91C1C' : '#CBD5E1'}
                strokeWidth={scenario === 'cache_hit' ? 1.2 : 2.5}
                strokeDasharray={scenario === 'rate_limit_fallback' ? '4 4' : undefined}
              />
              <rect
                x="415"
                y="72"
                width="175"
                height="48"
                rx="8"
                fill={scenario === 'primary_ok' ? '#EFF6FF' : scenario === 'rate_limit_fallback' ? '#FEF2F2' : '#FFFFFF'}
                stroke={scenario === 'primary_ok' ? '#1D4ED8' : scenario === 'rate_limit_fallback' ? '#B91C1C' : '#CBD5E1'}
                strokeWidth={scenario === 'cache_hit' ? 1.2 : 2}
              />
              <text x="502" y="93" textAnchor="middle" fontSize="10.5" fontWeight="700" fill={scenario === 'rate_limit_fallback' ? '#B91C1C' : '#0F172A'}>
                主模型 Cluster A
              </text>
              <text x="502" y="109" textAnchor="middle" fontSize="9.5" fill={scenario === 'rate_limit_fallback' ? '#991B1B' : '#64748B'}>
                {scenario === 'primary_ok' ? '200 OK · 620ms · Token 计费' : scenario === 'rate_limit_fallback' ? 'HTTP 429 触发熔断开启!' : '本次未调用（0 Token）'}
              </text>

              {/* Fallback Model */}
              <line
                x1="330"
                y1="128"
                x2="415"
                y2="152"
                stroke={scenario === 'rate_limit_fallback' ? '#0F766E' : '#CBD5E1'}
                strokeWidth={scenario === 'rate_limit_fallback' ? 3 : 1.5}
              />
              <rect
                x="415"
                y="130"
                width="175"
                height="48"
                rx="8"
                fill={scenario === 'rate_limit_fallback' ? '#F0FDFA' : '#FFFFFF'}
                stroke={scenario === 'rate_limit_fallback' ? '#0F766E' : '#CBD5E1'}
                strokeWidth={scenario === 'rate_limit_fallback' ? 2.2 : 1.2}
              />
              <text x="502" y="151" textAnchor="middle" fontSize="10.5" fontWeight="700" fill={scenario === 'rate_limit_fallback' ? '#0F766E' : '#475569'}>
                备选模型 Cluster B
              </text>
              <text x="502" y="167" textAnchor="middle" fontSize="9.5" fill="#64748B">
                {scenario === 'rate_limit_fallback' ? '无缝接管流量 · 用户零报错 ✓' : '热备待命'}
              </text>

              {/* Telemetry */}
              <rect x="630" y="54" width="170" height="84" rx="8" fill="#0F172A" />
              <text x="715" y="79" textAnchor="middle" fontSize="10.5" fontWeight="700" fill="#38BDF8">可观测 &amp; 成本审计</text>
              <text x="715" y="99" textAnchor="middle" fontSize="9.5" fill="#E2E8F0">
                {scenario === 'cache_hit' ? 'TTFT: 24ms · $0.000' : scenario === 'primary_ok' ? 'TTFT: 280ms · $0.004' : 'TTFT: 490ms · Fallback'}
              </text>
              <text x="715" y="119" textAnchor="middle" fontSize="9.5" fill="#A7F3D0">traceId 关联检索片段版本</text>
            </svg>
          </div>

          <div className="bg-white border border-[#E2E6EC] rounded-lg p-5 space-y-3 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="font-bold text-[#0F172A] flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-[#1D4ED8]" />
                语义缓存余弦阈值权衡（Similarity Threshold）
              </span>
              <label className="flex items-center gap-3 text-[#475569]">
                <span>阈值</span>
                <input
                  type="range"
                  min={0.82}
                  max={0.97}
                  step={0.01}
                  value={similarityThreshold}
                  onChange={(e) => setSimilarityThreshold(Number(e.target.value))}
                  className="w-44 accent-[#1D4ED8]"
                />
                <span className="font-mono font-bold text-[#0F172A] tabular-nums">{similarityThreshold.toFixed(2)}</span>
              </label>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="p-3 rounded bg-[#F8FAFC] border border-[#E2E6EC]">
                估算缓存命中率：<strong className="font-mono text-[#1D4ED8] ml-1">{estimatedHitRate}%</strong>
              </div>
              <div
                className={`p-3 rounded border flex items-center gap-1.5 ${
                  similarityThreshold < 0.88
                    ? 'bg-[#FEF2F2] border-[#FECACA] text-[#991B1B]'
                    : similarityThreshold < 0.91
                      ? 'bg-[#FFFBEB] border-[#FDE68A] text-[#92400E]'
                      : 'bg-[#F0FDFA] border-[#99F6E4] text-[#115E59]'
                }`}
              >
                {similarityThreshold < 0.88 ? <AlertTriangle className="w-3.5 h-3.5 shrink-0" /> : <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />}
                <span>误命中串答风险：<strong>{falseHitRisk}</strong></span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Lab 2: Offline Evaluation */}
      <section id="aigw-eval" className="bg-white border border-[#E2E6EC] rounded-lg p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <div className="text-xs font-mono text-[#1D4ED8] font-medium">实验 02 · CI 门禁级 RAG 离线评测（500 条黄金标注集）</div>
            <h2 className="text-base font-bold text-[#0F172A] mt-0.5">每次改 Prompt / 换切分 / 换 Embedding 前，必须跑量化回归</h2>
          </div>
          <div className="flex flex-wrap gap-1.5 text-xs">
            {EVAL_RUNS.map((er, idx) => (
              <button
                key={er.id}
                type="button"
                onClick={() => setEvalIdx(idx)}
                className={`px-3 py-1.5 rounded border font-semibold cursor-pointer ${
                  evalIdx === idx ? 'bg-[#0F172A] border-[#0F172A] text-white' : 'bg-[#F8FAFC] border-[#CBD5E1] text-[#334155]'
                }`}
              >
                {er.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 text-xs">
          {[
            { label: 'Recall@5（召回率）', val: `${Math.round(run.recallAt5 * 100)}%`, pct: run.recallAt5 * 100, color: '#1D4ED8' },
            { label: 'Faithfulness（忠实度/防幻觉）', val: `${Math.round(run.faithfulness * 100)}%`, pct: run.faithfulness * 100, color: '#0F766E' },
            { label: 'Answer Relevance', val: `${Math.round(run.relevance * 100)}%`, pct: run.relevance * 100, color: '#0F766E' },
          ].map((m) => (
            <div key={m.label} className="p-4 rounded-md bg-[#F8FAFC] border border-[#E2E6EC] space-y-2">
              <div className="text-[#64748B]">{m.label}</div>
              <div className="text-2xl font-bold font-mono tabular-nums" style={{ color: m.color }}>{m.val}</div>
              <div className="h-1.5 rounded bg-[#E2E8F0] overflow-hidden">
                <div className="h-full rounded transition-all" style={{ width: `${m.pct}%`, backgroundColor: m.color }} />
              </div>
            </div>
          ))}
          <div className="p-4 rounded-md bg-[#F8FAFC] border border-[#E2E6EC] space-y-1">
            <div className="text-[#64748B] flex items-center gap-1"><Activity className="w-3.5 h-3.5" /> P95 端到端延迟</div>
            <div className="text-2xl font-bold font-mono tabular-nums text-[#0F172A]">{run.p95LatencyMs} ms</div>
          </div>
          <div className="p-4 rounded-md bg-[#F8FAFC] border border-[#E2E6EC] space-y-1">
            <div className="text-[#64748B] flex items-center gap-1"><ShieldCheck className="w-3.5 h-3.5" /> 千次请求估算成本</div>
            <div className="text-2xl font-bold font-mono tabular-nums text-[#0F766E]">{run.costPer1kReq}</div>
          </div>
        </div>

        <div className="p-4 rounded-md bg-[#EFF6FF] border border-[#93C5FD] text-xs text-[#1E3A8A] leading-relaxed">
          <strong>本轮迭代结论：</strong> {run.note}
        </div>
      </section>

      <FollowUpPanel
        items={[
          {
            q: 'RAG 评测里的 Faithfulness（忠实度）和 Answer Relevance（相关性）有什么区别？',
            intent: '考察 AI 质量量化闭环能力',
            answer:
              'Faithfulness 检查「答案里的每句话是否都能在检索到的 Context 中找到证据」（防大模型自由发挥编造幻觉）；Answer Relevance 检查「答案是否真正回答了用户问的问题」（即使完全忠实原文，答非所问也不及格）。两者必须同时达标。',
          },
          {
            q: '多租户 AI 网关做语义缓存时，最容易忽略的安全事故是什么？',
            intent: '考察企业级安全边界',
            answer:
              '绝不能全局共享一个语义缓存 Key！否则租户 A 问「我的上月发票金额」，租户 B 问相似句式时可能直接命中租户 A 的私密回答造成严重数据泄露！缓存查询必须先按 tenantId + userRole 做硬隔离过滤。',
          },
        ]}
      />
    </div>
  );
}
