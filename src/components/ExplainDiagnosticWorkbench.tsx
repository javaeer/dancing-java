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
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { TOPIC_MAP, type TopicId } from '../data/topics';
import {
  EXPLAIN_PRESETS,
  MAX_EXPLAIN_BYTES,
  analyzeExplain,
  buildExplainMarkdownReport,
  buildExplainSanitizedSummary,
  type ExplainFinding,
  type ExplainSeverity,
} from '../lib/explainAnalyzer';
import type { ExplainFacts, NodeReportSummary } from '../lib/preflightTypes';

interface ExplainDiagnosticWorkbenchProps {
  onSelectTopic: (topicId: TopicId) => void;
  value?: string;
  onChange?: (val: string) => void;
  onReport?: (summary: NodeReportSummary, facts: ExplainFacts | null) => void;
}

type SevFilter = 'all' | ExplainSeverity;

const SEV_META: Record<ExplainSeverity, { label: string; textClass: string; rowBg: string }> = {
  critical: { label: '严重', textClass: 'text-[#B91C1C]', rowBg: 'bg-[#FEF2F2]' },
  warn: { label: '高危', textClass: 'text-[#B45309]', rowBg: 'bg-[#FFFBEB]' },
  info: { label: '建议', textClass: 'text-[#1D4ED8]', rowBg: 'bg-[#EFF6FF]' },
};

function SeverityIcon({ severity }: { severity: ExplainSeverity }) {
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

export function ExplainDiagnosticWorkbench({
  onSelectTopic,
  value,
  onChange,
  onReport,
}: ExplainDiagnosticWorkbenchProps) {
  const [localInput, setLocalInput] = useState(EXPLAIN_PRESETS[0].input);
  const input = value !== undefined ? value : localInput;
  const setInput = (next: string) => {
    if (onChange) onChange(next);
    else setLocalInput(next);
  };
  const [debounced, setDebounced] = useState(input);
  const [activePresetId, setActivePresetId] = useState('');
  const [sevFilter, setSevFilter] = useState<SevFilter>('all');
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const [fileError, setFileError] = useState<string | null>(null);
  const [exported, setExported] = useState(false);
  const [summaryCopied, setSummaryCopied] = useState(false);
  const fileRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const t = window.setTimeout(() => setDebounced(input), 120);
    return () => window.clearTimeout(t);
  }, [input]);

  const result = useMemo(() => analyzeExplain(debounced), [debounced]);

  useEffect(() => {
    if (!onReport) return;
    const hasError = result.notices.some((n) => n.level === 'error');
    if (result.rows.length === 0 && result.findings.length === 0 && !hasError) {
      onReport(
        {
          nodeId: 'explain',
          status: 'idle',
          counts: { critical: 0, warn: 0, info: 0 },
          passedRuleCount: 0,
          totalRuleCount: result.totalRuleCount,
          headline: '待载入 MySQL EXPLAIN 输出',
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
    onReport(
      {
        nodeId: 'explain',
        status,
        counts: result.counts,
        passedRuleCount: result.passedRuleCount,
        totalRuleCount: result.totalRuleCount,
        headline: hasError
          ? '执行计划解析失败'
          : `${result.rows.length} 步 · 全扫 ${result.findings.filter((f) => f.ruleId === 'full-table-scan').length} · 覆盖 ${result.coveringCount}`,
        findings: result.findings.map((f) => ({
          ruleId: f.ruleId,
          severity: f.severity,
          group: f.group,
          location: f.table,
          title: f.title,
        })),
        hasError,
      },
      {
        rowCount: result.rows.length,
        fullScanCount: result.findings.filter((f) => f.ruleId === 'full-table-scan').length,
        hasJoinBuffer: result.findings.some((f) => f.ruleId === 'join-buffer'),
        coveringCount: result.coveringCount,
        tableNames: Array.from(new Set(result.rows.map((r) => r.table))),
      }
    );
  }, [result, onReport]);

  const filtered = useMemo(() => {
    if (sevFilter === 'all') return result.findings;
    return result.findings.filter((f) => f.severity === sevFilter);
  }, [result.findings, sevFilter]);

  const loadFile = (file: File) => {
    setFileError(null);
    if (file.size > MAX_EXPLAIN_BYTES) {
      setFileError(`文件超过 ${Math.round(MAX_EXPLAIN_BYTES / 1024)}KB 上限。`);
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
    const md = buildExplainMarkdownReport(result);
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'mysql-explain-audit.md';
    a.click();
    URL.revokeObjectURL(url);
    setExported(true);
    window.setTimeout(() => setExported(false), 1500);
  };

  const findKey = (f: ExplainFinding, idx: number) => `${f.ruleId}-${f.table}-${f.line}-${idx}`;

  return (
    <div className="space-y-5">
      {/* Header Strip */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="space-y-1.5 max-w-3xl">
          <div className="text-xs text-[#64748B] flex flex-wrap items-center gap-2">
            <span>支持表格 / TSV / \G / FORMAT=JSON / ANALYZE</span>
            <span aria-hidden="true">·</span>
            <span>纯浏览器本地解析</span>
          </div>
          <h1 className="text-[clamp(1.6rem,3vw,2.35rem)] font-bold tracking-tight leading-[1.18] text-[#0F172A] [text-wrap:balance]">
            MySQL EXPLAIN 执行计划诊断器
          </h1>
          <p className="text-sm text-[#475569] leading-relaxed">
            直接粘贴 MySQL CLI 或客户端导出的执行计划，即时定位全表扫描、Join Buffer 无索引关联、Filesort、磁盘临时表与预估行数倾斜，并给出联合索引改写思路。
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={result.rows.length === 0 && result.findings.length === 0}
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(buildExplainSanitizedSummary(result));
                setSummaryCopied(true);
                window.setTimeout(() => setSummaryCopied(false), 1500);
              } catch {
                setSummaryCopied(false);
              }
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md border border-[#E2E6EC] bg-white hover:bg-[#F8FAFC] disabled:opacity-40 text-xs font-semibold text-[#334155] whitespace-nowrap cursor-pointer disabled:cursor-not-allowed"
          >
            {summaryCopied ? <Check className="w-3.5 h-3.5 text-[#0F766E]" /> : <ShieldCheck className="w-3.5 h-3.5 text-[#0F766E]" />}
            {summaryCopied ? '已复制摘要' : '复制脱敏摘要'}
          </button>
          <button
            type="button"
            onClick={handleExport}
            disabled={result.rows.length === 0 && result.findings.length === 0}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:opacity-40 text-xs font-semibold text-white whitespace-nowrap cursor-pointer disabled:cursor-not-allowed"
          >
            {exported ? <Check className="w-3.5 h-3.5" /> : <Download className="w-3.5 h-3.5" />}
            {exported ? '已导出' : '导出诊断单'}
          </button>
        </div>
      </div>

      {/* Presets & File Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1 p-1 bg-[#E2E6EC]/60 rounded-lg">
          {EXPLAIN_PRESETS.map((p) => (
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
            accept=".txt,.json,.log,.tsv"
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
            打开本地文件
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
            <span className="font-semibold text-[#0F172A]">输入 EXPLAIN / FORMAT=JSON / ANALYZE</span>
            <span className="font-mono tabular-nums text-[11px] text-[#64748B]">
              格式 {result.format} · {input.split('\n').length} 行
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
            aria-label="MySQL EXPLAIN 输入框"
            placeholder="在此粘贴 EXPLAIN SELECT ... 输出（表格、TSV、\G 或 FORMAT=JSON）..."
            className="flex-1 w-full min-h-[380px] max-h-[560px] p-4 font-mono text-[12px] leading-[1.6] text-[#0F172A] bg-[#0F172A]/[0.015] outline-none resize-none overflow-auto subtle-scroll whitespace-pre"
          />
          <div className="px-4 py-2 bg-[#F8FAFC] border-t border-[#E2E6EC] text-[11px] text-[#64748B]">
            原始执行计划仅驻留当前浏览器内存，不会上传或写入 localStorage
          </div>
        </div>

        <div className="lg:col-span-6 flex flex-col min-w-0">
          <div className="px-4 py-2.5 bg-[#F8FAFC] border-b border-[#E2E6EC] flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs font-mono tabular-nums text-[#475569] flex flex-wrap items-center gap-2">
              <span className="font-semibold text-[#B91C1C]">严重 {result.counts.critical}</span>
              <span aria-hidden="true" className="text-[#CBD5E1]">·</span>
              <span className="font-semibold text-[#B45309]">高危 {result.counts.warn}</span>
              <span aria-hidden="true" className="text-[#CBD5E1]">·</span>
              <span className="font-semibold text-[#1D4ED8]">建议 {result.counts.info}</span>
              <span aria-hidden="true" className="text-[#CBD5E1]">·</span>
              <span className="text-[#0F766E]">覆盖索引 {result.coveringCount}</span>
            </div>

            <div className="flex items-center gap-1 p-0.5 bg-[#E2E6EC]/70 rounded text-[11px]">
              {(
                [
                  { id: 'all', label: '全部' },
                  { id: 'critical', label: '严重' },
                  { id: 'warn', label: '高危' },
                  { id: 'info', label: '建议' },
                ] as const
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setSevFilter(t.id)}
                  className={`px-2 py-0.5 rounded font-medium cursor-pointer ${
                    sevFilter === t.id ? 'bg-white text-[#0F172A] shadow-xs' : 'text-[#475569]'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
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

          {/* Parsed Plan Compact Table */}
          {result.rows.length > 0 && (
            <div className="border-b border-[#E2E6EC] overflow-x-auto subtle-scroll bg-white">
              <table className="w-full text-left border-collapse text-[11.5px] font-mono tabular-nums">
                <thead>
                  <tr className="bg-[#F8FAFC] text-[#64748B] border-b border-[#E2E6EC]">
                    <th className="py-2 px-3 font-medium">table</th>
                    <th className="py-2 px-2 font-medium">type</th>
                    <th className="py-2 px-2 font-medium">key</th>
                    <th className="py-2 px-2 font-medium text-right">rows</th>
                    <th className="py-2 px-2 font-medium text-right">filtered</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1F5F9]">
                  {result.rows.map((r, i) => (
                    <tr key={`${r.table}-${i}`}>
                      <td className="py-1.5 px-3 font-semibold text-[#0F172A] whitespace-nowrap">{r.table}</td>
                      <td
                        className={`py-1.5 px-2 whitespace-nowrap font-semibold ${
                          r.accessType.toLowerCase() === 'all'
                            ? 'text-[#B91C1C]'
                            : r.accessType.toLowerCase() === 'index'
                              ? 'text-[#B45309]'
                              : 'text-[#0F766E]'
                        }`}
                      >
                        {r.accessType || '-'}
                      </td>
                      <td className="py-1.5 px-2 text-[#475569] truncate max-w-[140px]">{r.key ?? 'NULL'}</td>
                      <td className="py-1.5 px-2 text-right text-[#0F172A]">{r.rows.toLocaleString()}</td>
                      <td className="py-1.5 px-2 text-right text-[#64748B]">
                        {r.filtered != null ? `${r.filtered}%` : '-'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* Findings */}
          <div className="flex-1 overflow-y-auto subtle-scroll max-h-[460px] divide-y divide-[#E2E6EC]">
            {!input.trim() ? (
              <div className="px-6 py-14 text-center space-y-2">
                <div className="text-sm font-semibold text-[#0F172A]">等待输入 MySQL 执行计划</div>
                <p className="text-xs text-[#64748B]">可先切换上方预设体验全表扫描、Join Buffer 与覆盖索引对比。</p>
              </div>
            ) : filtered.length === 0 ? (
              <div className="px-6 py-12 text-center space-y-2">
                <CheckCircle2 className="w-7 h-7 text-[#0F766E] mx-auto" />
                <div className="text-sm font-semibold text-[#0F172A]">
                  {sevFilter === 'all' ? '未命中高风险反模式' : `当前筛选下无命中项`}
                </div>
                <p className="text-xs text-[#64748B]">
                  {result.coveringCount > 0
                    ? `检测到 ${result.coveringCount} 个步骤命中覆盖索引，仍建议结合线上 QPS 与 EXPLAIN ANALYZE 复核尾延迟。`
                    : '建议在预发真实数据分布下补充 EXPLAIN ANALYZE 验证实际耗时。'}
                </p>
              </div>
            ) : (
              filtered.map((f, idx) => {
                const key = findKey(f, idx);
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
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">表 {f.table}</span>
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
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold text-[#0F172A]">索引 / 改写建议</span>
                            <CopyBtn text={f.suggestionSql} label="复制 SQL" />
                          </div>
                          <pre className="p-3 rounded border border-[#E2E6EC] bg-white font-mono text-[11.5px] text-[#0F172A] overflow-x-auto subtle-scroll">
                            <code>{f.suggestionSql}</code>
                          </pre>
                        </div>
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold text-[#0F172A]">核验命令</span>
                            <CopyBtn text={f.verifyCmd} label="复制命令" />
                          </div>
                          <pre className="px-3 py-2 rounded border border-[#E2E6EC] bg-[#0F172A] font-mono text-[11px] text-[#F1F5F9] overflow-x-auto subtle-scroll">
                            <code>{f.verifyCmd}</code>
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
        </div>
      </div>
    </div>
  );
}
