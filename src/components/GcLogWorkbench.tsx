/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useMemo, useRef, useState, type DragEvent } from 'react';
import {
  AlertOctagon,
  AlertTriangle,
  ArrowUpRight,
  Check,
  CheckCircle2,
  ChevronDown,
  Download,
  FileUp,
  Info,
  Trash2,
} from 'lucide-react';
import { TOPIC_MAP, type TopicId } from '../data/topics';
import {
  GC_PRESETS,
  MAX_GC_BYTES,
  analyzeGcLog,
  buildGcMarkdownReport,
  buildGcNodeSummary,
} from '../lib/gcLogAnalyzer';
import type { GcFacts, NodeReportSummary, PreflightSeverity } from '../lib/preflightTypes';

interface GcLogWorkbenchProps {
  onSelectTopic: (topicId: TopicId) => void;
  value?: string;
  onChange?: (val: string) => void;
  onReport?: (summary: NodeReportSummary, facts: GcFacts | null) => void;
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

export function GcLogWorkbench({ onSelectTopic, value, onChange, onReport }: GcLogWorkbenchProps) {
  const [localInput, setLocalInput] = useState(GC_PRESETS[0].input);
  const input = value !== undefined ? value : localInput;
  const setInput = (next: string) => {
    if (onChange) onChange(next);
    else setLocalInput(next);
  };

  const [debounced, setDebounced] = useState(input);
  const [activePresetId, setActivePresetId] = useState('');
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const [exported, setExported] = useState(false);
  const fileRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const t = window.setTimeout(() => setDebounced(input), 140);
    return () => window.clearTimeout(t);
  }, [input]);

  const result = useMemo(() => analyzeGcLog(debounced), [debounced]);

  useEffect(() => {
    if (onReport) {
      onReport(buildGcNodeSummary(result), result.facts);
    }
  }, [result, onReport]);

  const loadFile = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        const sliced =
          reader.result.length > MAX_GC_BYTES ? reader.result.slice(-MAX_GC_BYTES) : reader.result;
        setInput(sliced);
        setActivePresetId('');
        setSelectedKey(null);
      }
    };
    reader.readAsText(file);
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragging(false);
    const f = e.dataTransfer.files?.[0];
    if (f) loadFile(f);
  };

  const handleExport = () => {
    const md = buildGcMarkdownReport(result);
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'jvm-gc-audit.md';
    a.click();
    URL.revokeObjectURL(url);
    setExported(true);
    window.setTimeout(() => setExported(false), 1500);
  };

  const svgEvents = result.events.slice(-60);
  const maxPause = Math.max(...svgEvents.map((e) => e.pauseMs), 1);

  return (
    <div className="space-y-5">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="space-y-1.5 max-w-3xl">
          <div className="text-xs text-[#64748B] flex flex-wrap items-center gap-2">
            <span>JDK 8 PrintGCDetails / JDK 11–21 Unified Logging</span>
            <span aria-hidden="true">·</span>
            <span>敏感日志纯本地解析，零上传</span>
          </div>
          <h1 className="text-[clamp(1.6rem,3vw,2.35rem)] font-bold tracking-tight leading-[1.18] text-[#0F172A] [text-wrap:balance]">
            JVM GC 日志停顿与健康分析器
          </h1>
          <p className="text-sm text-[#475569] leading-relaxed">
            解析 G1 / ZGC / Parallel 日志，统计 P50/P95/P99/Max 停顿分布、Humongous 大对象触发占比、To-space exhausted 与 Full GC，并与 K8s 内存余量联动告警。
          </p>
        </div>

        <button
          type="button"
          onClick={handleExport}
          disabled={result.events.length === 0}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:opacity-40 text-xs font-semibold text-white whitespace-nowrap shrink-0 cursor-pointer disabled:cursor-not-allowed"
        >
          {exported ? <Check className="w-3.5 h-3.5" /> : <Download className="w-3.5 h-3.5" />}
          {exported ? '已导出' : '导出 GC 报告'}
        </button>
      </div>

      {/* Presets & File Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1 p-1 bg-[#E2E6EC]/60 rounded-lg">
          {GC_PRESETS.map((p) => (
            <button
              key={p.id}
              type="button"
              title={p.summary}
              onClick={() => {
                setInput(p.input);
                setActivePresetId(p.id);
                setSelectedKey(null);
              }}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                activePresetId === p.id ? 'bg-white text-[#1D4ED8] shadow-xs' : 'text-[#475569] hover:text-[#0F172A]'
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <input
            ref={fileRef}
            type="file"
            accept=".log,.txt,.gc"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) loadFile(f);
              e.target.value = '';
            }}
          />
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-[#E2E6EC] bg-white hover:bg-[#F8FAFC] text-xs font-medium text-[#334155] whitespace-nowrap cursor-pointer"
          >
            <FileUp className="w-3.5 h-3.5 text-[#64748B]" />
            打开本地 GC 日志
          </button>
          <button
            type="button"
            onClick={() => {
              setInput('');
              setActivePresetId('');
              setSelectedKey(null);
            }}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-[#E2E6EC] bg-white hover:bg-[#FEF2F2] hover:border-[#FECACA] text-xs font-medium text-[#475569] hover:text-[#B91C1C] whitespace-nowrap cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            清空
          </button>
        </div>
      </div>

      {/* Main Split Workbench */}
      <div className="bg-white border border-[#E2E6EC] rounded-lg overflow-hidden grid grid-cols-1 lg:grid-cols-12">
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={handleDrop}
          className={`lg:col-span-6 flex flex-col border-b lg:border-b-0 lg:border-r border-[#E2E6EC] min-w-0 ${
            dragging ? 'bg-[#EFF6FF]/60' : 'bg-white'
          }`}
        >
          <div className="px-4 py-2.5 bg-[#F8FAFC] border-b border-[#E2E6EC] flex items-center justify-between text-xs text-[#475569]">
            <span className="font-semibold text-[#0F172A]">输入 GC 日志文本（超 1MB 自动截取末尾）</span>
            <span className="font-mono tabular-nums text-[11px] text-[#64748B]">
              {result.facts?.collectorType ?? '-'} · {result.stats.pauseCount} 事件
            </span>
          </div>
          <textarea
            value={input}
            onChange={(e) => {
              setInput(e.target.value);
              setActivePresetId('');
            }}
            spellCheck={false}
            aria-label="GC 日志输入框"
            placeholder="在此粘贴 -Xlog:gc* 或 -XX:+PrintGCDetails 日志内容，或拖入本地 .log 文件..."
            className="flex-1 w-full min-h-[380px] max-h-[560px] p-4 font-mono text-[11.5px] leading-[1.6] text-[#0F172A] bg-[#0F172A]/[0.015] outline-none resize-none overflow-auto subtle-scroll whitespace-pre"
          />
          <div className="px-4 py-2 bg-[#F8FAFC] border-t border-[#E2E6EC] text-[11px] text-[#64748B]">
            GC 日志仅在浏览器内存中解析，绝不上传至任何服务器
          </div>
        </div>

        <div className="lg:col-span-6 flex flex-col min-w-0">
          {/* Metrics Strip */}
          <div className="px-4 py-3 bg-[#F8FAFC] border-b border-[#E2E6EC] grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs font-mono tabular-nums">
            <div>
              <div className="text-[10.5px] text-[#64748B] font-sans">最大停顿</div>
              <div className={`font-bold ${result.stats.maxPauseMs >= 200 ? 'text-[#B91C1C]' : 'text-[#0F766E]'}`}>
                {result.stats.maxPauseMs} ms
              </div>
            </div>
            <div>
              <div className="text-[10.5px] text-[#64748B] font-sans">P95 / P99</div>
              <div className="font-bold text-[#0F172A]">
                {result.stats.p95PauseMs} / {result.stats.p99PauseMs} ms
              </div>
            </div>
            <div>
              <div className="text-[10.5px] text-[#64748B] font-sans">Full GC / 失败</div>
              <div className={`font-bold ${result.stats.fullGcCount + result.stats.evacFailureCount > 0 ? 'text-[#B91C1C]' : 'text-[#0F766E]'}`}>
                {result.stats.fullGcCount} / {result.stats.evacFailureCount}
              </div>
            </div>
            <div>
              <div className="text-[10.5px] text-[#64748B] font-sans">Humongous 占比</div>
              <div className={`font-bold ${result.stats.humongousRatioPct >= 10 ? 'text-[#B45309]' : 'text-[#0F172A]'}`}>
                {result.stats.humongousRatioPct}%
              </div>
            </div>
          </div>

          {result.notices.length > 0 && (
            <div className="divide-y divide-[#E2E6EC] border-b border-[#E2E6EC]">
              {result.notices.map((n, i) => (
                <div
                  key={i}
                  className={`px-4 py-2 text-xs ${
                    n.level === 'error' ? 'bg-[#FEF2F2] text-[#991B1B]' : 'bg-[#FFFBEB] text-[#92400E]'
                  }`}
                >
                  {n.message}
                </div>
              ))}
            </div>
          )}

          {/* Lightweight Native SVG Pause Timeline */}
          {svgEvents.length > 0 && (
            <div className="px-4 py-3 border-b border-[#E2E6EC] bg-white space-y-2">
              <div className="flex items-center justify-between text-[11px] text-[#64748B]">
                <span className="font-semibold text-[#0F172A]">STW 停顿时间序列（最近 {svgEvents.length} 次）</span>
                <span className="font-mono tabular-nums">峰值 {maxPause}ms</span>
              </div>
              <svg
                viewBox="0 0 560 110"
                className="w-full h-[110px] overflow-visible"
                role="img"
                aria-label="GC 停顿时间柱状图"
              >
                <line x1="0" y1="96" x2="560" y2="96" stroke="#E2E6EC" strokeWidth="1" />
                {svgEvents.map((ev, idx) => {
                  const slot = 560 / Math.max(svgEvents.length, 1);
                  const barW = Math.max(4, Math.min(28, slot - 4));
                  const x = idx * slot + (slot - barW) / 2;
                  const h = Math.max(3, (ev.pauseMs / maxPause) * 84);
                  const fill =
                    ev.kind === 'full' || ev.evacFailure
                      ? '#B91C1C'
                      : ev.humongous || ev.pauseMs >= 150
                        ? '#B45309'
                        : ev.kind === 'zgc'
                          ? '#0F766E'
                          : '#1D4ED8';
                  return (
                    <g key={ev.index}>
                      <rect x={x} y={96 - h} width={barW} height={h} rx="1.5" fill={fill}>
                        <title>{`${ev.label}: ${ev.pauseMs}ms (第 ${ev.line} 行)`}</title>
                      </rect>
                    </g>
                  );
                })}
              </svg>
              <div className="flex flex-wrap items-center gap-3 text-[10.5px] text-[#64748B]">
                <span>蓝色：常规 Young/Remark</span>
                <span>·</span>
                <span>琥珀：Humongous / ≥150ms</span>
                <span>·</span>
                <span>红色：Full GC / Evacuation Failure</span>
                <span>·</span>
                <span>青色：ZGC 亚毫秒</span>
              </div>
            </div>
          )}

          {/* Findings */}
          <div className="flex-1 overflow-y-auto subtle-scroll max-h-[380px] divide-y divide-[#E2E6EC]">
            {!input.trim() ? (
              <div className="px-6 py-12 text-center space-y-2">
                <div className="text-sm font-semibold text-[#0F172A]">等待输入 GC 日志</div>
                <p className="text-xs text-[#64748B]">支持直接拖入线上导出的 gc.log 文件或在上方切换 G1/ZGC 样本。</p>
              </div>
            ) : result.findings.length === 0 ? (
              <div className="px-6 py-10 text-center space-y-2">
                <CheckCircle2 className="w-7 h-7 text-[#0F766E] mx-auto" />
                <div className="text-sm font-semibold text-[#0F172A]">GC 停顿平稳，无异常告警</div>
                <p className="text-xs text-[#64748B]">未检测到 Full GC、晋升失败或过高的 Humongous 占比。</p>
              </div>
            ) : (
              result.findings.map((f, idx) => {
                const key = `${f.ruleId}-${idx}`;
                const open = selectedKey === key;
                const meta = SEV_META[f.severity];
                const topic = TOPIC_MAP[f.relatedTopicId];
                return (
                  <div key={key} className="bg-white">
                    <button
                      type="button"
                      onClick={() => setSelectedKey(open ? null : key)}
                      className={`w-full text-left px-4 py-3 flex items-start justify-between gap-3 cursor-pointer transition-colors ${
                        open ? meta.rowBg : 'hover:bg-[#F8FAFC]'
                      }`}
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex items-center gap-2 text-[11px] text-[#64748B]">
                          <SeverityIcon severity={f.severity} />
                          <span className={`font-semibold ${meta.textClass}`}>{meta.label}</span>
                          <span aria-hidden="true">·</span>
                          <span>{f.group}</span>
                        </div>
                        <div className="text-[13px] font-semibold text-[#0F172A] leading-snug">{f.title}</div>
                        <div className="text-[11px] text-[#64748B] truncate font-mono">{f.evidence}</div>
                      </div>
                      <ChevronDown
                        className={`w-4 h-4 text-[#64748B] shrink-0 mt-1 transition-transform ${
                          open ? 'rotate-180 text-[#0F172A]' : ''
                        }`}
                      />
                    </button>
                    {open && (
                      <div className="px-4 pb-4 pt-2 bg-[#F8FAFC]/70 border-t border-[#E2E6EC]/70 space-y-3 text-xs">
                        <p className="text-[#334155] leading-relaxed">{f.why}</p>
                        <pre className="p-3 rounded border border-[#E2E6EC] bg-white font-mono text-[11.5px] text-[#0F172A] overflow-x-auto subtle-scroll">
                          <code>{f.patchSnippet}</code>
                        </pre>
                        {topic && (
                          <button
                            type="button"
                            onClick={() => onSelectTopic(topic.id)}
                            className="inline-flex items-center gap-1 text-[#1D4ED8] hover:underline font-semibold cursor-pointer"
                          >
                            延伸阅读：{topic.label}
                            <ArrowUpRight className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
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
