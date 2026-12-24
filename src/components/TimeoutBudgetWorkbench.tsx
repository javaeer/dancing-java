/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useMemo, useState } from 'react';
import {
  AlertOctagon,
  AlertTriangle,
  ArrowUpRight,
  Check,
  CheckCircle2,
  Download,
  Info,
  Link2,
} from 'lucide-react';
import { TOPIC_MAP, type TopicId } from '../data/topics';
import type { NodeReportSummary, PreflightSeverity, SpringFacts, TimeoutFacts } from '../lib/preflightTypes';
import {
  TIMEOUT_PRESETS,
  analyzeTimeoutChain,
  buildTimeoutMarkdownReport,
  buildTimeoutNodeSummary,
  type TimeoutChainInput,
} from '../lib/timeoutBudgetAnalyzer';

interface TimeoutBudgetWorkbenchProps {
  onSelectTopic: (topicId: TopicId) => void;
  value?: TimeoutChainInput;
  onChange?: (val: TimeoutChainInput) => void;
  syncedSpringFacts?: SpringFacts | null;
  onReport?: (summary: NodeReportSummary, facts: TimeoutFacts) => void;
}

const SEV_META: Record<PreflightSeverity, { label: string; textClass: string; rowBg: string }> = {
  critical: { label: '严重', textClass: 'text-[#B91C1C]', rowBg: 'bg-[#FEF2F2]' },
  warn: { label: '高危', textClass: 'text-[#B45309]', rowBg: 'bg-[#FFFBEB]' },
  info: { label: '建议', textClass: 'text-[#1D4ED8]', rowBg: 'bg-[#EFF6FF]' },
};

function SeverityIcon({ severity }: { severity: PreflightSeverity }) {
  if (severity === 'critical') return <AlertOctagon className="w-3.5 h-3.5 text-[#B91C1C] shrink-0" />;
  if (severity === 'warn') return <AlertTriangle className="w-3.5 h-3.5 text-[#B45309] shrink-0" />;
  return <Info className="w-3.5 h-3.5 text-[#1D4ED8] shrink-0" />;
}

export function TimeoutBudgetWorkbench({
  onSelectTopic,
  value,
  onChange,
  syncedSpringFacts,
  onReport,
}: TimeoutBudgetWorkbenchProps) {
  const [localInput, setLocalInput] = useState<TimeoutChainInput>(TIMEOUT_PRESETS[0].input);
  const input = value ?? localInput;
  const setInput = (next: TimeoutChainInput) => {
    if (onChange) onChange(next);
    else setLocalInput(next);
  };
  const [activePresetId, setActivePresetId] = useState<string>('');
  const [exported, setExported] = useState(false);

  const result = useMemo(() => analyzeTimeoutChain(input), [input]);

  useEffect(() => {
    if (onReport) {
      onReport(buildTimeoutNodeSummary(result), result.facts);
    }
  }, [result, onReport]);

  const updateField = (key: keyof TimeoutChainInput, num: number) => {
    setActivePresetId('');
    setInput({ ...input, [key]: Number.isFinite(num) ? num : 0 });
  };

  const applySpringSync = () => {
    if (!syncedSpringFacts) return;
    setActivePresetId('');
    setInput({
      ...input,
      ...(syncedSpringFacts.hikariConnTimeoutMs != null
        ? { dbAcquireTimeoutMs: syncedSpringFacts.hikariConnTimeoutMs }
        : {}),
      ...(syncedSpringFacts.httpClientReadTimeoutMs != null
        ? { serviceReadTimeoutMs: syncedSpringFacts.httpClientReadTimeoutMs }
        : {}),
    });
  };

  const handleExport = () => {
    const md = buildTimeoutMarkdownReport(result);
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'timeout-budget-audit.md';
    a.click();
    URL.revokeObjectURL(url);
    setExported(true);
    window.setTimeout(() => setExported(false), 1500);
  };

  const maxMs = Math.max(...result.layers.map((l) => l.timeoutMs), 1000);
  const canSyncFromSpring =
    syncedSpringFacts &&
    (syncedSpringFacts.hikariConnTimeoutMs != null || syncedSpringFacts.httpClientReadTimeoutMs != null);

  return (
    <div className="space-y-5">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="space-y-1.5 max-w-3xl">
          <div className="text-xs text-[#64748B] flex flex-wrap items-center gap-2">
            <span>外宽内紧超时校验</span>
            <span aria-hidden="true">·</span>
            <span>多层重试放大乘法计算</span>
          </div>
          <h1 className="text-[clamp(1.6rem,3vw,2.35rem)] font-bold tracking-tight leading-[1.18] text-[#0F172A] [text-wrap:balance]">
            全链路超时与重试放大预算器
          </h1>
          <p className="text-sm text-[#475569] leading-relaxed">
            对齐入口 LB、API 网关、内部 HTTP/Feign、JDBC Socket 与 HikariCP 取连接超时，即时暴露「下游超时 ≥ 上游超时」倒挂与跨层重试雪崩放大倍数。
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {canSyncFromSpring && (
            <button
              type="button"
              onClick={applySpringSync}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md border border-[#BFDBFE] bg-[#EFF6FF] hover:bg-[#DBEAFE] text-xs font-semibold text-[#1D4ED8] whitespace-nowrap cursor-pointer"
            >
              <Link2 className="w-3.5 h-3.5" />
              从 Spring 配置回填超时
            </button>
          )}
          <button
            type="button"
            onClick={handleExport}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-[#1D4ED8] hover:bg-[#1E40AF] text-xs font-semibold text-white whitespace-nowrap cursor-pointer"
          >
            {exported ? <Check className="w-3.5 h-3.5" /> : <Download className="w-3.5 h-3.5" />}
            {exported ? '已导出' : '导出预算单'}
          </button>
        </div>
      </div>

      {/* Presets */}
      <div className="flex flex-wrap items-center gap-1 p-1 bg-[#E2E6EC]/60 rounded-lg w-fit">
        {TIMEOUT_PRESETS.map((p) => (
          <button
            key={p.id}
            type="button"
            title={p.summary}
            onClick={() => {
              setInput({ ...p.input });
              setActivePresetId(p.id);
            }}
            className={`px-3 py-1.5 rounded-md text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors ${
              activePresetId === p.id ? 'bg-white text-[#1D4ED8] shadow-xs' : 'text-[#475569] hover:text-[#0F172A]'
            }`}
          >
            {p.label}
          </button>
        ))}
      </div>

      {/* Main Split Workbench */}
      <div className="bg-white border border-[#E2E6EC] rounded-lg overflow-hidden grid grid-cols-1 lg:grid-cols-12">
        {/* Left: Structured Numeric Inputs */}
        <div className="lg:col-span-5 border-b lg:border-b-0 lg:border-r border-[#E2E6EC] p-5 space-y-4">
          <div className="text-xs font-semibold text-[#0F172A]">各层超时（ms）与重试次数</div>
          <div className="space-y-3.5 text-xs">
            {(
              [
                { label: '入口 LB / CDN 超时', key: 'upstreamTimeoutMs', step: 500, min: 500, max: 60000 },
                { label: 'API 网关 / Ingress 超时', key: 'gatewayTimeoutMs', step: 500, min: 500, max: 60000 },
                { label: '网关重试次数', key: 'gatewayRetries', step: 1, min: 0, max: 5 },
                { label: 'Feign / HTTP 客户端读取超时', key: 'serviceReadTimeoutMs', step: 500, min: 200, max: 30000 },
                { label: '服务客户端重试次数', key: 'serviceRetries', step: 1, min: 0, max: 5 },
                { label: 'JDBC Socket 超时', key: 'jdbcSocketTimeoutMs', step: 500, min: 200, max: 30000 },
                { label: 'HikariCP 取连接超时', key: 'dbAcquireTimeoutMs', step: 200, min: 200, max: 30000 },
                { label: '下游 / ORM 重试次数', key: 'downstreamRetries', step: 1, min: 0, max: 5 },
              ] as Array<{ label: string; key: keyof TimeoutChainInput; step: number; min: number; max: number }>
            ).map((f) => (
              <label key={f.key} className="grid grid-cols-12 items-center gap-2">
                <span className="col-span-7 text-[#334155] font-medium">{f.label}</span>
                <input
                  type="number"
                  min={f.min}
                  max={f.max}
                  step={f.step}
                  value={input[f.key]}
                  onChange={(e) => updateField(f.key, Number(e.target.value))}
                  className="col-span-5 px-2.5 py-1.5 rounded border border-[#E2E6EC] bg-[#F8FAFC] focus:bg-white focus:border-[#1D4ED8] outline-none font-mono tabular-nums text-right text-[#0F172A]"
                />
              </label>
            ))}
          </div>
        </div>

        {/* Right: Visual Alignment Bars & Findings */}
        <div className="lg:col-span-7 flex flex-col min-w-0">
          <div className="px-5 py-3 bg-[#F8FAFC] border-b border-[#E2E6EC] flex flex-wrap items-center justify-between gap-2 text-xs font-mono tabular-nums">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`font-bold ${
                  result.retryAmplificationFactor >= 6
                    ? 'text-[#B91C1C]'
                    : result.retryAmplificationFactor >= 3
                      ? 'text-[#B45309]'
                      : 'text-[#0F766E]'
                }`}
              >
                重试放大倍数 {result.retryAmplificationFactor}×
              </span>
              <span aria-hidden="true" className="text-[#CBD5E1]">·</span>
              <span className={result.facts.inversionCount > 0 ? 'text-[#B91C1C] font-semibold' : 'text-[#0F766E]'}>
                倒挂 {result.facts.inversionCount} 处
              </span>
            </div>
            <span className="text-[#64748B]">最坏重试耗时 {result.maxWorstCaseMs}ms</span>
          </div>

          {/* Horizontal Timeout Alignment Bars */}
          <div className="p-5 border-b border-[#E2E6EC] space-y-3 bg-white">
            <div className="text-[11.5px] font-semibold text-[#0F172A]">串行超时对齐条（应从上到下严格缩短）</div>
            <div className="space-y-2.5">
              {result.layers.map((layer) => {
                const widthPct = Math.max(4, Math.min(100, (layer.timeoutMs / maxMs) * 100));
                return (
                  <div key={layer.id} className="grid grid-cols-12 items-center gap-3 text-xs">
                    <div className="col-span-4 text-[#334155] truncate font-medium">{layer.label}</div>
                    <div className="col-span-6 h-5 bg-[#F1F5F9] rounded-sm overflow-hidden flex items-center">
                      <div
                        style={{ width: `${widthPct}%` }}
                        className={`h-full transition-opacity ${layer.inverted ? 'bg-[#B91C1C]' : 'bg-[#1D4ED8]'}`}
                      />
                    </div>
                    <div className="col-span-2 text-right font-mono tabular-nums text-[11px] whitespace-nowrap">
                      <span className={layer.inverted ? 'text-[#B91C1C] font-bold' : 'text-[#0F172A]'}>
                        {layer.timeoutMs}ms
                      </span>
                      {layer.retries > 0 && (
                        <span className="text-[#B45309] ml-1">+{layer.retries}r</span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Findings */}
          <div className="flex-1 divide-y divide-[#E2E6EC]">
            {result.findings.length === 0 ? (
              <div className="px-6 py-10 text-center space-y-2">
                <CheckCircle2 className="w-7 h-7 text-[#0F766E] mx-auto" />
                <div className="text-sm font-semibold text-[#0F172A]">超时递减与重试控制健康</div>
                <p className="text-xs text-[#64748B]">各层满足外宽内紧且重试放大可控。</p>
              </div>
            ) : (
              result.findings.map((f) => {
                const meta = SEV_META[f.severity];
                const topic = TOPIC_MAP[f.relatedTopicId];
                return (
                  <div key={f.ruleId} className={`px-5 py-3.5 space-y-1.5 text-xs ${meta.rowBg}/40`}>
                    <div className="flex items-center gap-2 text-[11px] text-[#64748B]">
                      <SeverityIcon severity={f.severity} />
                      <span className={`font-semibold ${meta.textClass}`}>{meta.label}</span>
                      <span aria-hidden="true">·</span>
                      <span>{f.group}</span>
                    </div>
                    <div className="text-[13px] font-semibold text-[#0F172A]">{f.title}</div>
                    <div className="font-mono text-[11px] text-[#475569]">{f.evidence}</div>
                    <p className="text-[#334155] leading-relaxed">{f.suggestion}</p>
                    {topic && (
                      <button
                        type="button"
                        onClick={() => onSelectTopic(topic.id)}
                        className="inline-flex items-center gap-1 text-[#1D4ED8] hover:underline font-semibold cursor-pointer pt-0.5"
                      >
                        延伸阅读：{topic.label}
                        <ArrowUpRight className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
