/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useMemo, useRef, useState, type DragEvent, type ReactNode } from 'react';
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
import type { PatchFixOption } from '../lib/configPatchers';
import type { PreflightSeverity, UnifiedFinding } from '../lib/preflightTypes';
import { ConfigPatchPanel } from './ConfigPatchPanel';

export interface WorkbenchPresetOption {
  id: string;
  label: string;
  description: string;
  input: string;
}

interface NodeDiagnosticWorkbenchProps {
  title: string;
  subtitle: string;
  placeholder: string;
  inputLabel: string;
  fileAccept: string;
  maxBytes: number;
  exportFilename: string;
  presets: WorkbenchPresetOption[];
  input: string;
  onInputChange: (val: string) => void;
  findings: UnifiedFinding[];
  counts: { critical: number; warn: number; info: number };
  passedRuleCount: number;
  totalRuleCount: number;
  notices: Array<{ level: 'error' | 'warn'; message: string }>;
  emptyHeadline: string;
  emptyHint: string;
  metricsStrip?: ReactNode;
  patchConfig?: { fileLabel: string; options: PatchFixOption[] };
  buildMarkdown: () => string;
  onSelectTopic: (topicId: TopicId) => void;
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

export function NodeDiagnosticWorkbench({
  title,
  subtitle,
  placeholder,
  inputLabel,
  fileAccept,
  maxBytes,
  exportFilename,
  presets,
  input,
  onInputChange,
  findings,
  counts,
  passedRuleCount,
  totalRuleCount,
  notices,
  emptyHeadline,
  emptyHint,
  metricsStrip,
  patchConfig,
  buildMarkdown,
  onSelectTopic,
}: NodeDiagnosticWorkbenchProps) {
  const [activePresetId, setActivePresetId] = useState('');
  const [severityFilter, setSeverityFilter] = useState<'all' | PreflightSeverity>('all');
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const [fileError, setFileError] = useState<string | null>(null);
  const [exported, setExported] = useState(false);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const hasError = notices.some((n) => n.level === 'error');
  const hasInput = input.trim().length > 0;

  const visibleFindings = useMemo(
    () => (severityFilter === 'all' ? findings : findings.filter((f) => f.severity === severityFilter)),
    [findings, severityFilter]
  );

  const loadFile = (file: File) => {
    setFileError(null);
    if (file.size > maxBytes) {
      setFileError(`文件超过 ${Math.round(maxBytes / 1024)}KB 安全上限。`);
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onInputChange(reader.result);
        setActivePresetId('');
        setSelectedKey(null);
      }
    };
    reader.readAsText(file);
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) loadFile(file);
  };

  const handleExport = () => {
    const blob = new Blob([buildMarkdown()], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = exportFilename;
    a.click();
    URL.revokeObjectURL(url);
    setExported(true);
    window.setTimeout(() => setExported(false), 1500);
  };

  return (
    <div className="space-y-4">
      {/* Header & Controls */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-3">
        <div className="space-y-1">
          <h2 className="text-lg font-bold text-[#0F172A]">{title}</h2>
          <p className="text-xs text-[#64748B]">{subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="载入预设样本"
            value={activePresetId}
            onChange={(e) => {
              const p = presets.find((item) => item.id === e.target.value);
              if (p) {
                onInputChange(p.input);
                setActivePresetId(p.id);
                setSelectedKey(null);
                setFileError(null);
              }
            }}
            className="h-9 px-3 rounded-lg border border-[#E2E6EC] bg-white text-xs text-[#0F172A] font-medium cursor-pointer focus-visible:outline-2 focus-visible:outline-[#1D4ED8]"
          >
            <option value="">载入内置样本…</option>
            {presets.map((p) => (
              <option key={p.id} value={p.id}>
                {p.label}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="h-9 inline-flex items-center gap-1.5 px-3 rounded-lg border border-[#E2E6EC] bg-white hover:bg-[#F8FAFC] text-xs font-medium text-[#334155] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <FileUp className="w-3.5 h-3.5" />
            导入文件
          </button>
          <input
            ref={fileRef}
            type="file"
            accept={fileAccept}
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) loadFile(f);
              e.target.value = '';
            }}
          />

          <button
            type="button"
            onClick={handleExport}
            disabled={!hasInput || hasError}
            className="h-9 inline-flex items-center gap-1.5 px-3 rounded-lg border border-[#E2E6EC] bg-white hover:bg-[#F8FAFC] disabled:opacity-40 text-xs font-medium text-[#334155] whitespace-nowrap shrink-0 cursor-pointer"
          >
            {exported ? <Check className="w-3.5 h-3.5 text-[#0F766E]" /> : <Download className="w-3.5 h-3.5" />}
            {exported ? '已导出' : '导出报告'}
          </button>

          {hasInput && (
            <button
              type="button"
              onClick={() => {
                onInputChange('');
                setActivePresetId('');
                setSelectedKey(null);
                setFileError(null);
              }}
              className="h-9 inline-flex items-center gap-1 px-2.5 rounded-lg border border-[#E2E6EC] bg-white hover:bg-[#FEF2F2] hover:text-[#B91C1C] text-xs text-[#64748B] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              清空
            </button>
          )}
        </div>
      </div>

      {/* Main Split Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        {/* Left: Input Editor */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={handleDrop}
          className={`lg:col-span-5 bg-white border rounded-lg flex flex-col overflow-hidden transition-colors ${
            dragging ? 'border-[#1D4ED8] ring-2 ring-[#1D4ED8]/15' : 'border-[#E2E6EC]'
          }`}
        >
          <div className="px-4 py-2.5 border-b border-[#E2E6EC] flex items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-[#0F172A]">{inputLabel}</span>
            <span className="text-[#64748B]">仅内存解析 · 不上传</span>
          </div>
          <textarea
            value={input}
            onChange={(e) => {
              onInputChange(e.target.value);
              setActivePresetId('');
            }}
            placeholder={placeholder}
            spellCheck={false}
            className="flex-1 min-h-[380px] p-4 font-mono text-[12px] leading-relaxed text-[#0F172A] bg-white resize-y focus:outline-none"
          />
          {fileError && (
            <div className="px-4 py-2 border-t border-[#E2E6EC] bg-[#FEF2F2] text-xs text-[#B91C1C]">
              {fileError}
            </div>
          )}
        </div>

        {/* Right: Results */}
        <div className="lg:col-span-7 bg-white border border-[#E2E6EC] rounded-lg flex flex-col overflow-hidden">
          <div className="px-4 py-2.5 border-b border-[#E2E6EC] flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-3 text-xs tabular-nums">
              <span className="font-semibold text-[#0F172A]">
                诊断结果
              </span>
              {hasInput && !hasError && (
                <>
                  <span className="text-[#64748B]">·</span>
                  <span className="text-[#B91C1C] font-mono">严重 {counts.critical}</span>
                  <span className="text-[#B45309] font-mono">高危 {counts.warn}</span>
                  <span className="text-[#1D4ED8] font-mono">建议 {counts.info}</span>
                  <span className="text-[#0F766E] font-mono">通过 {passedRuleCount}/{totalRuleCount}</span>
                </>
              )}
            </div>

            {findings.length > 0 && (
              <div className="flex items-center gap-1 bg-[#F1F5F9] p-0.5 rounded-md text-[11px]">
                {(['all', 'critical', 'warn', 'info'] as const).map((lvl) => (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => setSeverityFilter(lvl)}
                    className={`px-2 py-1 rounded whitespace-nowrap cursor-pointer ${
                      severityFilter === lvl
                        ? 'bg-white text-[#0F172A] font-semibold shadow-xs'
                        : 'text-[#64748B] hover:text-[#0F172A]'
                    }`}
                  >
                    {lvl === 'all' ? '全部' : SEV_META[lvl].label}
                  </button>
                ))}
              </div>
            )}
          </div>

          {metricsStrip && hasInput && !hasError && (
            <div className="px-4 py-2.5 border-b border-[#E2E6EC] bg-[#F8FAFC] text-xs text-[#475569] flex flex-wrap items-center gap-x-4 gap-y-1 tabular-nums">
              {metricsStrip}
            </div>
          )}

          <div className="flex-1 overflow-y-auto divide-y divide-[#E2E6EC]">
            {!hasInput ? (
              <div className="px-6 py-16 text-center space-y-3">
                <div className="text-sm font-semibold text-[#0F172A]">{emptyHeadline}</div>
                <p className="text-xs text-[#64748B] max-w-md mx-auto leading-relaxed">{emptyHint}</p>
                {presets.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      onInputChange(presets[0].input);
                      setActivePresetId(presets[0].id);
                      setSelectedKey(null);
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
                  >
                    载入典型反例
                  </button>
                )}
              </div>
            ) : hasError ? (
              <div className="p-6 space-y-2">
                {notices.map((n, i) => (
                  <div key={i} className="p-3 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-xs text-[#B91C1C]">
                    {n.message}
                  </div>
                ))}
              </div>
            ) : visibleFindings.length === 0 ? (
              <div className="px-6 py-16 text-center space-y-2">
                <CheckCircle2 className="w-7 h-7 text-[#0F766E] mx-auto" />
                <div className="text-sm font-semibold text-[#0F172A]">
                  {findings.length === 0 ? '未命中风险规则' : '当前筛选级别下无命中项'}
                </div>
                <p className="text-xs text-[#64748B]">
                  {findings.length === 0
                    ? `已通过全部 ${totalRuleCount} 条确定性检查规则`
                    : '可切换筛选器查看其余级别提示'}
                </p>
              </div>
            ) : (
              visibleFindings.map((f, idx) => {
                const key = `${f.ruleId}-${f.location}-${idx}`;
                const expanded = selectedKey === key;
                const meta = SEV_META[f.severity];
                const topic = TOPIC_MAP[f.relatedTopicId];
                return (
                  <div key={key} className={expanded ? meta.rowBg : 'bg-white hover:bg-[#F8FAFC]'}>
                    <button
                      type="button"
                      onClick={() => setSelectedKey(expanded ? null : key)}
                      className="w-full px-4 py-3 flex items-start gap-2.5 text-left cursor-pointer"
                    >
                      <SeverityIcon severity={f.severity} />
                      <div className="flex-1 min-w-0 space-y-0.5">
                        <div className="flex flex-wrap items-center gap-x-2 text-[11px] text-[#64748B]">
                          <span className={`font-semibold ${meta.textClass}`}>{meta.label}</span>
                          <span>·</span>
                          <span className="font-mono">{f.ruleId}</span>
                          <span>·</span>
                          <span>{f.group}</span>
                          <span>·</span>
                          <span>{f.location}</span>
                        </div>
                        <div className="text-xs font-semibold text-[#0F172A] leading-snug">{f.title}</div>
                      </div>
                      <ChevronDown
                        className={`w-4 h-4 text-[#64748B] shrink-0 transition-transform ${
                          expanded ? 'rotate-180' : ''
                        }`}
                      />
                    </button>

                    {expanded && (
                      <div className="px-4 pb-4 pl-10 space-y-2.5 text-xs text-[#334155]">
                        <div>
                          <span className="font-semibold text-[#0F172A]">证据：</span>
                          <code className="font-mono text-[11px] text-[#0F172A] break-all">{f.evidence}</code>
                        </div>
                        <div>
                          <span className="font-semibold text-[#0F172A]">原因：</span>
                          {f.why}
                        </div>
                        <div>
                          <span className="font-semibold text-[#0F172A]">修复建议：</span>
                          {f.remediation}
                        </div>
                        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                          <div className="flex items-center gap-2 min-w-0">
                            <code className="font-mono text-[11px] text-[#475569] truncate max-w-[340px]">
                              {f.verifyCmd}
                            </code>
                            <CopyBtn text={f.verifyCmd} label="复制核验命令" />
                          </div>
                          <div className="flex items-center gap-3 shrink-0">
                            <a
                              href={`https://github.com/javaeer/dancing-java/issues/new?template=rule_feedback.yml&title=${encodeURIComponent(`[规则反馈] ${f.nodeId}/${f.ruleId}`)}&rule_id=${encodeURIComponent(`${f.nodeId}/${f.ruleId}`)}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-[#64748B] hover:text-[#1D4ED8] hover:underline whitespace-nowrap"
                            >
                              报告误报/漏报
                              <ArrowUpRight className="w-3 h-3" />
                            </a>
                            {topic && (
                              <button
                                type="button"
                                onClick={() => onSelectTopic(topic.id)}
                                className="inline-flex items-center gap-1 text-[#1D4ED8] hover:underline font-medium whitespace-nowrap cursor-pointer"
                              >
                                延伸阅读：{topic.label}
                                <ArrowUpRight className="w-3 h-3" />
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>

      {patchConfig && hasInput && !hasError && (
        <ConfigPatchPanel
          raw={input}
          fileLabel={patchConfig.fileLabel}
          options={patchConfig.options}
          onApplyFixed={(patched) => {
            onInputChange(patched);
            setActivePresetId('');
          }}
        />
      )}
    </div>
  );
}
