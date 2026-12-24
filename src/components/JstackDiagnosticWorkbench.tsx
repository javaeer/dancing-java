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
  Copy,
  Download,
  FileUp,
  Info,
  Trash2,
} from 'lucide-react';
import { TOPIC_MAP, type TopicId } from '../data/topics';
import {
  JSTACK_PRESETS,
  MAX_JSTACK_BYTES,
  analyzeJstack,
  buildJstackMarkdownReport,
  type JstackSeverity,
  type ThreadState,
} from '../lib/jstackAnalyzer';
import type { JstackFacts, NodeReportSummary } from '../lib/preflightTypes';

interface JstackDiagnosticWorkbenchProps {
  onSelectTopic: (topicId: TopicId) => void;
  value?: string;
  onChange?: (val: string) => void;
  onReport?: (summary: NodeReportSummary, facts: JstackFacts | null) => void;
}

const STATE_BAR_META: Array<{ key: ThreadState; label: string; color: string; text: string }> = [
  { key: 'BLOCKED', label: 'BLOCKED', color: 'bg-[#B91C1C]', text: 'text-[#B91C1C]' },
  { key: 'RUNNABLE', label: 'RUNNABLE', color: 'bg-[#1D4ED8]', text: 'text-[#1D4ED8]' },
  { key: 'WAITING', label: 'WAITING', color: 'bg-[#B45309]', text: 'text-[#B45309]' },
  { key: 'TIMED_WAITING', label: 'TIMED_WAITING', color: 'bg-[#0F766E]', text: 'text-[#0F766E]' },
];

const SEV_META: Record<JstackSeverity, { label: string; textClass: string; rowBg: string }> = {
  critical: { label: '严重', textClass: 'text-[#B91C1C]', rowBg: 'bg-[#FEF2F2]' },
  warn: { label: '高危', textClass: 'text-[#B45309]', rowBg: 'bg-[#FFFBEB]' },
  info: { label: '建议', textClass: 'text-[#1D4ED8]', rowBg: 'bg-[#EFF6FF]' },
};

function SeverityIcon({ severity }: { severity: JstackSeverity }) {
  if (severity === 'critical') return <AlertOctagon className="w-3.5 h-3.5 text-[#B91C1C] shrink-0" />;
  if (severity === 'warn') return <AlertTriangle className="w-3.5 h-3.5 text-[#B45309] shrink-0" />;
  return <Info className="w-3.5 h-3.5 text-[#1D4ED8] shrink-0" />;
}

function CopyBtn({ text, label = '复制' }: { text: string; label?: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setCopied(true);
          window.setTimeout(() => setCopied(false), 1500);
        } catch {
          setCopied(false);
        }
      }}
      className="inline-flex items-center gap-1 px-2 py-1 rounded border border-[#E2E6EC] bg-white hover:bg-[#F1F5F9] text-[11px] font-medium text-[#334155] whitespace-nowrap cursor-pointer"
    >
      {copied ? <Check className="w-3 h-3 text-[#0F766E]" /> : <Copy className="w-3 h-3" />}
      {copied ? '已复制' : label}
    </button>
  );
}

export function JstackDiagnosticWorkbench({
  onSelectTopic,
  value,
  onChange,
  onReport,
}: JstackDiagnosticWorkbenchProps) {
  const [localInput, setLocalInput] = useState(JSTACK_PRESETS[0].input);
  const input = value !== undefined ? value : localInput;
  const setInput = (next: string) => {
    if (onChange) onChange(next);
    else setLocalInput(next);
  };
  const [debounced, setDebounced] = useState(input);
  const [activePresetId, setActivePresetId] = useState('');
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const [fileError, setFileError] = useState<string | null>(null);
  const [exported, setExported] = useState(false);
  const fileRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const t = window.setTimeout(() => setDebounced(input), 140);
    return () => window.clearTimeout(t);
  }, [input]);

  const result = useMemo(() => analyzeJstack(debounced), [debounced]);

  useEffect(() => {
    if (!onReport) return;
    const hasError = result.notices.some((n) => n.level === 'error');
    if (result.totalThreads === 0 && !hasError) {
      onReport(
        {
          nodeId: 'jstack',
          status: 'idle',
          counts: { critical: 0, warn: 0, info: 0 },
          passedRuleCount: 0,
          totalRuleCount: 5,
          headline: '待载入 jstack 线程快照',
          findings: [],
          hasError: false,
        },
        null
      );
      return;
    }
    const status = hasError
      ? 'error'
      : result.counts.critical > 0 || result.counts.warn > 0
        ? 'risk'
        : 'pass';
    const maxWaiters = result.lockHotspots[0]?.waiters.length ?? 0;
    onReport(
      {
        nodeId: 'jstack',
        status,
        counts: result.counts,
        passedRuleCount: Math.max(0, 5 - new Set(result.findings.map((f) => f.ruleId)).size),
        totalRuleCount: 5,
        headline: hasError
          ? '线程快照超限'
          : `${result.totalThreads} 线程 · 死锁 ${result.deadlocks.length} · BLOCKED ${result.stateCounts.BLOCKED}`,
        findings: result.findings.map((f) => ({
          ruleId: f.ruleId,
          severity: f.severity,
          group: f.group,
          location: f.group,
          title: f.title,
        })),
        hasError,
      },
      {
        totalThreads: result.totalThreads,
        blockedCount: result.stateCounts.BLOCKED,
        runnableCount: result.stateCounts.RUNNABLE,
        deadlockCount: result.deadlocks.length,
        maxWaitersOnSingleLock: maxWaiters,
      }
    );
  }, [result, onReport]);

  const loadFile = (file: File) => {
    setFileError(null);
    if (file.size > MAX_JSTACK_BYTES) {
      setFileError(`文件超过 ${Math.round(MAX_JSTACK_BYTES / 1024)}KB 上限。`);
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setInput(reader.result);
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
    const md = buildJstackMarkdownReport(result);
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'jstack-thread-audit.md';
    a.click();
    URL.revokeObjectURL(url);
    setExported(true);
    window.setTimeout(() => setExported(false), 1500);
  };

  return (
    <div className="space-y-5">
      {/* Header Strip */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="space-y-1.5 max-w-3xl">
          <div className="text-xs text-[#64748B] flex flex-wrap items-center gap-2">
            <span>支持 jstack -l / jcmd Thread.print</span>
            <span aria-hidden="true">·</span>
            <span>纯浏览器本地分析，无堆栈上传</span>
          </div>
          <h1 className="text-[clamp(1.6rem,3vw,2.35rem)] font-bold tracking-tight leading-[1.18] text-[#0F172A] [text-wrap:balance]">
            jstack 线程栈与阻塞分析器
          </h1>
          <p className="text-sm text-[#475569] leading-relaxed">
            自动统计线程状态分布、检测死锁环（含 JVM 尾部与 wait-for 图）、归并锁竞争热点与线程池前缀，并识别正则回溯（ReDoS）等 CPU 热点，生成可直接执行的 Arthas 命令。
          </p>
        </div>

        <button
          type="button"
          onClick={handleExport}
          disabled={result.totalThreads === 0}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:opacity-40 text-xs font-semibold text-white whitespace-nowrap shrink-0 cursor-pointer disabled:cursor-not-allowed"
        >
          {exported ? <Check className="w-3.5 h-3.5" /> : <Download className="w-3.5 h-3.5" />}
          {exported ? '已导出' : '导出分析单'}
        </button>
      </div>

      {/* Presets & File Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1 p-1 bg-[#E2E6EC]/60 rounded-lg">
          {JSTACK_PRESETS.map((p) => (
            <button
              key={p.id}
              type="button"
              title={p.summary}
              onClick={() => {
                setInput(p.input);
                setActivePresetId(p.id);
                setSelectedKey(null);
                setFileError(null);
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
            accept=".txt,.log,.dump,.tdump"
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
            打开本地快照
          </button>
          <button
            type="button"
            onClick={() => {
              setInput('');
              setActivePresetId('');
              setSelectedKey(null);
              setFileError(null);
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
            <span className="font-semibold text-[#0F172A]">输入线程栈快照</span>
            <span className="font-mono tabular-nums text-[11px] text-[#64748B]">
              {result.totalThreads} 线程 · {input.split('\n').length} 行
            </span>
          </div>
          {fileError && (
            <div className="px-4 py-2 bg-[#FEF2F2] border-b border-[#FECACA] text-xs text-[#B91C1C]">{fileError}</div>
          )}
          <textarea
            value={input}
            onChange={(e) => {
              setInput(e.target.value);
              setActivePresetId('');
            }}
            spellCheck={false}
            aria-label="jstack 线程栈输入框"
            placeholder="在此粘贴 jstack -l <pid> 或 jcmd <pid> Thread.print 输出..."
            className="flex-1 w-full min-h-[400px] max-h-[580px] p-4 font-mono text-[11.5px] leading-[1.6] text-[#0F172A] bg-[#0F172A]/[0.015] outline-none resize-none overflow-auto subtle-scroll whitespace-pre"
          />
          <div className="px-4 py-2 bg-[#F8FAFC] border-t border-[#E2E6EC] text-[11px] text-[#64748B]">
            原始堆栈仅驻留当前浏览器内存，不会上传或写入 localStorage
          </div>
        </div>

        <div className="lg:col-span-6 flex flex-col min-w-0">
          {/* State Distribution Strip */}
          <div className="px-4 py-3 bg-[#F8FAFC] border-b border-[#E2E6EC] space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono tabular-nums">
              <span className="font-semibold text-[#0F172A]">线程总数 {result.totalThreads}</span>
              <div className="flex flex-wrap items-center gap-2.5 text-[11px]">
                {STATE_BAR_META.map((m) => (
                  <span key={m.key} className={m.text}>
                    {m.label} {result.stateCounts[m.key]}
                  </span>
                ))}
              </div>
            </div>
            {result.totalThreads > 0 && (
              <div className="h-2.5 rounded-sm bg-[#E2E6EC] overflow-hidden flex">
                {STATE_BAR_META.map((m) => {
                  const pct = (result.stateCounts[m.key] / result.totalThreads) * 100;
                  if (pct <= 0) return null;
                  return (
                    <div
                      key={m.key}
                      style={{ width: `${pct}%` }}
                      className={m.color}
                      title={`${m.label}: ${result.stateCounts[m.key]}`}
                    />
                  );
                })}
              </div>
            )}
          </div>

          {result.notices.length > 0 && (
            <div className="divide-y divide-[#E2E6EC] border-b border-[#E2E6EC]">
              {result.notices.map((n, i) => (
                <div
                  key={i}
                  className={`px-4 py-2.5 text-xs ${
                    n.level === 'error' ? 'bg-[#FEF2F2] text-[#991B1B]' : 'bg-[#FFFBEB] text-[#92400E]'
                  }`}
                >
                  {n.message}
                </div>
              ))}
            </div>
          )}

          {/* Deadlock Highlight Banner */}
          {result.deadlocks.length > 0 && (
            <div className="px-4 py-3 bg-[#FEF2F2] border-b border-[#FECACA] text-xs text-[#991B1B] space-y-1">
              <div className="font-bold flex items-center gap-1.5">
                <AlertOctagon className="w-4 h-4 shrink-0" />
                发现 {result.deadlocks.length} 个 Java 级别死锁环
              </div>
              {result.deadlocks.map((d, i) => (
                <div key={i} className="font-mono text-[11px]">{d.description}</div>
              ))}
            </div>
          )}

          {/* Pool Prefix Clustering */}
          {result.poolClusters.length > 0 && (
            <div className="px-4 py-2.5 border-b border-[#E2E6EC] bg-white flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px]">
              <span className="font-semibold text-[#0F172A]">线程池聚合：</span>
              {result.poolClusters.slice(0, 5).map((p) => (
                <span key={p.prefix} className="font-mono tabular-nums text-[#475569]">
                  {p.prefix} <strong className="text-[#0F172A]">{p.count}</strong>
                  {p.blocked > 0 && <span className="text-[#B91C1C]"> (B:{p.blocked})</span>}
                </span>
              ))}
            </div>
          )}

          {/* Findings */}
          <div className="flex-1 overflow-y-auto subtle-scroll max-h-[420px] divide-y divide-[#E2E6EC]">
            {!input.trim() ? (
              <div className="px-6 py-14 text-center space-y-2">
                <div className="text-sm font-semibold text-[#0F172A]">等待输入 jstack 快照</div>
                <p className="text-xs text-[#64748B]">可先切换上方预设体验死锁环、锁堆积与 ReDoS 正则热点检测。</p>
              </div>
            ) : result.findings.length === 0 ? (
              <div className="px-6 py-12 text-center space-y-2">
                <CheckCircle2 className="w-7 h-7 text-[#0F766E] mx-auto" />
                <div className="text-sm font-semibold text-[#0F172A]">未检测到死锁或锁堆积</div>
                <p className="text-xs text-[#64748B]">
                  建议结合连续两次间隔 3 秒的 jstack 快照与 CPU 火焰图确认是否存在偶发抖动。
                </p>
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
                        <p className="text-[#334155] leading-relaxed">
                          <span className="font-semibold text-[#0F172A]">原因：</span>
                          {f.why}
                        </p>
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between">
                            <span className="font-semibold text-[#0F172A]">建议 Arthas 现场命令</span>
                            <CopyBtn text={f.arthasCmd} label="复制命令" />
                          </div>
                          <pre className="px-3 py-2 rounded border border-[#E2E6EC] bg-[#0F172A] font-mono text-[11px] text-[#F1F5F9] overflow-x-auto subtle-scroll">
                            <code>{f.arthasCmd}</code>
                          </pre>
                        </div>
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

          {/* Quick Arthas Strip */}
          {result.suggestedArthas.length > 0 && (
            <div className="px-4 py-2.5 bg-[#F8FAFC] border-t border-[#E2E6EC] flex flex-wrap items-center justify-between gap-2 text-[11px]">
              <code className="font-mono text-[#0F172A] truncate">
                {result.suggestedArthas.join('  |  ')}
              </code>
              <CopyBtn text={result.suggestedArthas.join('\n')} label="复制全部 Arthas" />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
