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
  DDL_PRESETS,
  MAX_DDL_BYTES,
  analyzeDdl,
  buildDdlMarkdownReport,
  buildDdlNodeSummary,
} from '../lib/ddlAnalyzer';
import type { DdlFacts, NodeReportSummary, PreflightSeverity } from '../lib/preflightTypes';

interface DdlDiagnosticWorkbenchProps {
  onSelectTopic: (topicId: TopicId) => void;
  value?: string;
  onChange?: (val: string) => void;
  onReport?: (summary: NodeReportSummary, facts: DdlFacts | null) => void;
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

export function DdlDiagnosticWorkbench({
  onSelectTopic,
  value,
  onChange,
  onReport,
}: DdlDiagnosticWorkbenchProps) {
  const [localInput, setLocalInput] = useState(DDL_PRESETS[0].input);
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
    const t = window.setTimeout(() => setDebounced(input), 120);
    return () => window.clearTimeout(t);
  }, [input]);

  const result = useMemo(() => analyzeDdl(debounced), [debounced]);

  useEffect(() => {
    if (onReport) {
      onReport(buildDdlNodeSummary(result), result.facts);
    }
  }, [result, onReport]);

  const loadFile = (file: File) => {
    setFileError(null);
    if (file.size > MAX_DDL_BYTES) {
      setFileError(`SQL 文件超过 ${Math.round(MAX_DDL_BYTES / 1024)}KB 上限。`);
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
    const md = buildDdlMarkdownReport(result);
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'mysql-ddl-audit.md';
    a.click();
    URL.revokeObjectURL(url);
    setExported(true);
    window.setTimeout(() => setExported(false), 1500);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="space-y-1.5 max-w-3xl">
          <div className="text-xs text-[#64748B] flex flex-wrap items-center gap-2">
            <span>支持 CREATE TABLE / ALTER TABLE / Flyway 迁移脚本</span>
            <span aria-hidden="true">·</span>
            <span>与 EXPLAIN 节点联合提示发布顺序</span>
          </div>
          <h1 className="text-[clamp(1.6rem,3vw,2.35rem)] font-bold tracking-tight leading-[1.18] text-[#0F172A] [text-wrap:balance]">
            MySQL DDL / 迁移脚本体检器
          </h1>
          <p className="text-sm text-[#475569] leading-relaxed">
            上线前静态审查锁表风险 DDL（缺失 ALGORITHM=INSTANT/INPLACE）、缺失主键或 UUID 随机主键、弃用 utf8mb3、冗余前缀索引、金额 FLOAT 与 TIMESTAMP 2038 隐患。
          </p>
        </div>

        <button
          type="button"
          onClick={handleExport}
          disabled={!result.facts}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:opacity-40 text-xs font-semibold text-white whitespace-nowrap shrink-0 cursor-pointer disabled:cursor-not-allowed"
        >
          {exported ? <Check className="w-3.5 h-3.5" /> : <Download className="w-3.5 h-3.5" />}
          {exported ? '已导出' : '导出 DDL 体检单'}
        </button>
      </div>

      {/* Presets & File Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1 p-1 bg-[#E2E6EC]/60 rounded-lg">
          {DDL_PRESETS.map((p) => (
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
            accept=".sql,.txt"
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
            打开本地 SQL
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
            <span className="font-semibold text-[#0F172A]">输入 DDL / 迁移脚本（; 分隔多条）</span>
            <span className="font-mono tabular-nums text-[11px] text-[#64748B]">
              {result.statementCount} 语句 · {result.tableNames.length} 表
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
            aria-label="MySQL DDL 输入框"
            placeholder="在此粘贴 CREATE TABLE / ALTER TABLE / Flyway SQL..."
            className="flex-1 w-full min-h-[380px] max-h-[560px] p-4 font-mono text-[12px] leading-[1.6] text-[#0F172A] bg-[#0F172A]/[0.015] outline-none resize-none overflow-auto subtle-scroll whitespace-pre"
          />
          <div className="px-4 py-2 bg-[#F8FAFC] border-t border-[#E2E6EC] text-[11px] text-[#64748B]">
            原始 SQL 仅驻留当前浏览器内存，不会上传或写入 localStorage
          </div>
        </div>

        <div className="lg:col-span-6 flex flex-col min-w-0">
          <div className="px-4 py-2.5 bg-[#F8FAFC] border-b border-[#E2E6EC] flex flex-wrap items-center gap-2 text-xs font-mono tabular-nums">
            <span className="font-semibold text-[#B91C1C]">严重 {result.counts.critical}</span>
            <span aria-hidden="true" className="text-[#CBD5E1]">·</span>
            <span className="font-semibold text-[#B45309]">高危 {result.counts.warn}</span>
            <span aria-hidden="true" className="text-[#CBD5E1]">·</span>
            <span className="font-semibold text-[#1D4ED8]">建议 {result.counts.info}</span>
            <span aria-hidden="true" className="text-[#CBD5E1]">·</span>
            <span className="text-[#0F766E]">锁表风险 {result.lockingDdlCount}</span>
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

          <div className="flex-1 overflow-y-auto subtle-scroll max-h-[500px] divide-y divide-[#E2E6EC]">
            {!input.trim() ? (
              <div className="px-6 py-14 text-center space-y-2">
                <div className="text-sm font-semibold text-[#0F172A]">等待输入 DDL SQL</div>
                <p className="text-xs text-[#64748B]">可先点击上方预设体验 Flyway 锁表迁移审查与规范基线对比。</p>
              </div>
            ) : result.findings.length === 0 ? (
              <div className="px-6 py-12 text-center space-y-2">
                <CheckCircle2 className="w-7 h-7 text-[#0F766E] mx-auto" />
                <div className="text-sm font-semibold text-[#0F172A]">未检出高危锁表或规范冲突</div>
                <p className="text-xs text-[#64748B]">仍建议结合表真实行数在预发环境确认 Online DDL 耗时。</p>
              </div>
            ) : (
              result.findings.map((f, idx) => {
                const key = `${f.ruleId}-${f.table}-${idx}`;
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
                          <span className="font-mono tabular-nums">第 {f.line} 行</span>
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
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold text-[#0F172A]">建议改写 SQL</span>
                            <CopyBtn text={f.suggestionSql} label="复制 SQL" />
                          </div>
                          <pre className="p-3 rounded border border-[#E2E6EC] bg-white font-mono text-[11.5px] text-[#0F172A] overflow-x-auto subtle-scroll">
                            <code>{f.suggestionSql}</code>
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
