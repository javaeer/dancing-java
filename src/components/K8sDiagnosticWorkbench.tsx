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
  FileDiff,
  FileUp,
  Info,
  RotateCcw,
  ShieldCheck,
  SlidersHorizontal,
  Trash2,
  X,
} from 'lucide-react';
import { TOPIC_MAP, type TopicId } from '../data/topics';
import {
  MAX_INPUT_BYTES,
  analyzeK8sYaml,
  buildMarkdownReport,
  type DiagnosticFinding,
  type DiagnosticSeverity,
} from '../lib/k8sAnalyzer';
import { applySelectedPatches, buildSanitizedSummary } from '../lib/k8sPatcher';
import { DIAGNOSTIC_PRESETS } from '../lib/k8sPresets';
import type { K8sFacts, NodeReportSummary } from '../lib/preflightTypes';

interface K8sDiagnosticWorkbenchProps {
  onSelectTopic: (topicId: TopicId) => void;
  value?: string;
  onChange?: (val: string) => void;
  syncedSpringGraceSec?: number | null;
  onReport?: (summary: NodeReportSummary, facts: K8sFacts | null) => void;
}

type SevFilter = 'all' | DiagnosticSeverity;

const SEV_META: Record<
  DiagnosticSeverity,
  { label: string; textClass: string; rowBg: string; borderClass: string }
> = {
  critical: {
    label: '严重',
    textClass: 'text-[#B91C1C]',
    rowBg: 'bg-[#FEF2F2]',
    borderClass: 'border-[#FECACA]',
  },
  warn: {
    label: '高危',
    textClass: 'text-[#B45309]',
    rowBg: 'bg-[#FFFBEB]',
    borderClass: 'border-[#FDE68A]',
  },
  info: {
    label: '建议',
    textClass: 'text-[#1D4ED8]',
    rowBg: 'bg-[#EFF6FF]',
    borderClass: 'border-[#BFDBFE]',
  },
};

function SeverityIcon({ severity }: { severity: DiagnosticSeverity }) {
  if (severity === 'critical') return <AlertOctagon className="w-3.5 h-3.5 text-[#B91C1C] shrink-0" />;
  if (severity === 'warn') return <AlertTriangle className="w-3.5 h-3.5 text-[#B45309] shrink-0" />;
  return <Info className="w-3.5 h-3.5 text-[#1D4ED8] shrink-0" />;
}

function CopyButton({ text, label = '复制' }: { text: string; label?: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      setCopied(false);
    }
  };

  return (
    <button
      type="button"
      onClick={handleCopy}
      className="inline-flex items-center gap-1 px-2 py-1 rounded border border-[#E2E6EC] bg-white hover:bg-[#F1F5F9] text-[11px] font-medium text-[#334155] whitespace-nowrap shrink-0 cursor-pointer transition-colors"
    >
      {copied ? <Check className="w-3 h-3 text-[#0F766E]" /> : <Copy className="w-3 h-3" />}
      {copied ? '已复制' : label}
    </button>
  );
}

const LINE_HEIGHT_PX = 21;

export function K8sDiagnosticWorkbench({
  onSelectTopic,
  value,
  onChange,
  syncedSpringGraceSec,
  onReport,
}: K8sDiagnosticWorkbenchProps) {
  const [localYamlText, setLocalYamlText] = useState<string>(DIAGNOSTIC_PRESETS[0].yaml);
  const yamlText = value !== undefined ? value : localYamlText;
  const setYamlText = (next: string) => {
    if (onChange) onChange(next);
    else setLocalYamlText(next);
  };
  const [activePresetId, setActivePresetId] = useState<string>('');
  const [springGraceSec, setSpringGraceSec] = useState<number>(25);
  const [manualGraceOverride, setManualGraceOverride] = useState<boolean>(false);
  const [poolAwaitSec, setPoolAwaitSec] = useState<number>(15);
  const [showBudgetTuning, setShowBudgetTuning] = useState<boolean>(false);
  const [sevFilter, setSevFilter] = useState<SevFilter>('all');
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [highlightLine, setHighlightLine] = useState<number | null>(null);
  const [dragging, setDragging] = useState(false);
  const [fileError, setFileError] = useState<string | null>(null);
  const [exported, setExported] = useState(false);
  const [selectedRuleIds, setSelectedRuleIds] = useState<Set<string>>(() => new Set());
  const [showDiff, setShowDiff] = useState(false);
  const [patchedSaved, setPatchedSaved] = useState(false);
  const [summaryCopied, setSummaryCopied] = useState(false);

  const [debouncedYaml, setDebouncedYaml] = useState<string>(yamlText);
  const editorRef = useRef<HTMLTextAreaElement | null>(null);
  const gutterRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const effectiveSpringGraceSec =
    !manualGraceOverride && syncedSpringGraceSec != null ? syncedSpringGraceSec : springGraceSec;

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedYaml(yamlText), 140);
    return () => window.clearTimeout(timer);
  }, [yamlText]);

  const analysis = useMemo(
    () =>
      analyzeK8sYaml(debouncedYaml, {
        springGraceSec: effectiveSpringGraceSec,
        poolAwaitSec,
      }),
    [debouncedYaml, effectiveSpringGraceSec, poolAwaitSec]
  );

  useEffect(() => {
    if (!onReport) return;
    const hasError = analysis.notices.some((n) => n.level === 'error');
    if (analysis.workloadCount === 0 && !hasError) {
      onReport(
        {
          nodeId: 'k8s',
          status: 'idle',
          counts: { critical: 0, warn: 0, info: 0 },
          passedRuleCount: 0,
          totalRuleCount: analysis.totalRuleCount,
          headline: '待载入 Deployment / StatefulSet YAML',
          findings: [],
          hasError: false,
        },
        null
      );
      return;
    }
    const status = hasError
      ? 'error'
      : analysis.counts.critical > 0 || analysis.counts.warn > 0
        ? 'risk'
        : 'pass';
    const primaryMem = analysis.memoryBudgets[0] ?? null;
    const primarySd = analysis.shutdownBudgets[0] ?? null;
    onReport(
      {
        nodeId: 'k8s',
        status,
        counts: analysis.counts,
        passedRuleCount: analysis.passedRuleCount,
        totalRuleCount: analysis.totalRuleCount,
        headline: hasError
          ? 'YAML 语法解析错误'
          : `${analysis.workloadCount} 工作负载 · 停机 ${primarySd ? `${primarySd.serialTotalSec}/${primarySd.gracePeriodSec}s` : '-'}`,
        findings: analysis.findings.map((f) => ({
          ruleId: f.ruleId,
          severity: f.severity,
          group: f.group,
          location: `${f.workloadName} (第 ${f.line} 行)`,
          title: f.title,
        })),
        hasError,
      },
      {
        workloadCount: analysis.workloadCount,
        terminationGracePeriodSec: primarySd?.gracePeriodSec ?? null,
        preStopSec: primarySd?.preStopSec ?? null,
        memoryLimitMi: primaryMem?.limitMi ?? null,
        estimatedHeapMi: primaryMem?.estimatedHeapMi ?? null,
        replicas: null,
        headroomMi: primaryMem?.headroomMi ?? null,
        willSigkill: primarySd?.willSigkill ?? false,
      }
    );
  }, [analysis, onReport]);

  const filteredFindings = useMemo(() => {
    if (sevFilter === 'all') return analysis.findings;
    return analysis.findings.filter((f) => f.severity === sevFilter);
  }, [analysis.findings, sevFilter]);

  const uniqueRuleIds = useMemo(
    () => Array.from(new Set(analysis.findings.map((f) => f.ruleId))),
    [analysis.findings]
  );

  // Keep selectedRuleIds synced only with currently active findings (drop stale selections)
  const effectiveSelectedIds = useMemo(() => {
    const valid = new Set<string>();
    for (const id of selectedRuleIds) {
      if (uniqueRuleIds.includes(id)) valid.add(id);
    }
    return valid;
  }, [selectedRuleIds, uniqueRuleIds]);

  const patchOutcome = useMemo(() => {
    if (!showDiff || effectiveSelectedIds.size === 0) return null;
    return applySelectedPatches(debouncedYaml, analysis.findings, effectiveSelectedIds);
  }, [showDiff, debouncedYaml, analysis.findings, effectiveSelectedIds]);

  const toggleRuleSelected = (ruleId: string) => {
    setSelectedRuleIds((prev) => {
      const next = new Set(prev);
      if (next.has(ruleId)) next.delete(ruleId);
      else next.add(ruleId);
      return next;
    });
  };

  const handleDownloadPatched = () => {
    const outcome = applySelectedPatches(yamlText, analysis.findings, effectiveSelectedIds);
    if (!outcome.appliedRuleIds.length) return;
    const blob = new Blob([outcome.patchedYaml], { type: 'text/yaml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'patched-workload.yaml';
    a.click();
    URL.revokeObjectURL(url);
    setPatchedSaved(true);
    window.setTimeout(() => setPatchedSaved(false), 1600);
  };

  const handleCopySanitized = async () => {
    try {
      await navigator.clipboard.writeText(buildSanitizedSummary(analysis));
      setSummaryCopied(true);
      window.setTimeout(() => setSummaryCopied(false), 1600);
    } catch {
      setSummaryCopied(false);
    }
  };

  const lines = useMemo(() => yamlText.split('\n'), [yamlText]);

  const findingKey = (f: DiagnosticFinding, idx: number) => `${f.ruleId}-${f.workloadName}-${f.line}-${idx}`;

  const jumpToLine = (lineNum: number, key: string) => {
    const nextOpen = selectedKey === key ? null : key;
    setSelectedKey(nextOpen);
    setHighlightLine(lineNum);
    const ta = editorRef.current;
    if (ta) {
      const targetTop = Math.max(0, (lineNum - 4) * LINE_HEIGHT_PX);
      ta.scrollTo({ top: targetTop, behavior: 'smooth' });
      if (gutterRef.current) {
        gutterRef.current.scrollTo({ top: targetTop, behavior: 'smooth' });
      }
    }
  };

  const handleLoadFile = (file: File) => {
    setFileError(null);
    if (file.size > MAX_INPUT_BYTES) {
      setFileError(`文件超过 ${Math.round(MAX_INPUT_BYTES / 1024)}KB 上限，请仅上传目标服务的 Deployment/PDB 清单。`);
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setYamlText(reader.result);
        setActivePresetId('');
        setSelectedKey(null);
        setHighlightLine(null);
      }
    };
    reader.onerror = () => {
      setFileError('读取本地文件失败，请确认文件为 UTF-8 文本格式。');
    };
    reader.readAsText(file);
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) handleLoadFile(file);
  };

  const handleExportMarkdown = () => {
    const md = buildMarkdownReport(analysis);
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'k8s-jvm-spring-audit.md';
    a.click();
    URL.revokeObjectURL(url);
    setExported(true);
    window.setTimeout(() => setExported(false), 1600);
  };

  const primaryMem = analysis.memoryBudgets[0] ?? null;
  const primaryShutdown = analysis.shutdownBudgets[0] ?? null;

  return (
    <div className="space-y-5">
      {/* Compact Header Strip */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="space-y-1.5 max-w-3xl">
          <div className="text-xs text-[#64748B] flex flex-wrap items-center gap-2">
            <span>纯前端本地解析</span>
            <span aria-hidden="true">·</span>
            <span>数据不出浏览器</span>
            <span aria-hidden="true">·</span>
            <span>14 条确定性规则</span>
          </div>
          <h1 className="text-[clamp(1.6rem,3vw,2.35rem)] font-bold tracking-tight leading-[1.18] text-[#0F172A] [text-wrap:balance]">
            K8s + JVM + Spring Boot 生产配置体检器
          </h1>
          <p className="text-sm text-[#475569] leading-relaxed">
            粘贴多文档 Deployment / PodDisruptionBudget YAML 或拖入本地文件，即时定位优雅停机缺口、OOMKilled 堆内存冲突、探针误配与安全隐患，每条结论附带可复制补丁与现场核验命令。
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setShowBudgetTuning((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md border border-[#E2E6EC] bg-white hover:bg-[#F8FAFC] text-xs font-semibold text-[#334155] whitespace-nowrap cursor-pointer transition-colors"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            外部停机参数
          </button>
          <button
            type="button"
            onClick={handleCopySanitized}
            disabled={analysis.workloadCount === 0}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md border border-[#E2E6EC] bg-white hover:bg-[#F8FAFC] disabled:opacity-40 text-xs font-semibold text-[#334155] whitespace-nowrap cursor-pointer disabled:cursor-not-allowed transition-colors"
          >
            {summaryCopied ? <Check className="w-3.5 h-3.5 text-[#0F766E]" /> : <ShieldCheck className="w-3.5 h-3.5 text-[#0F766E]" />}
            {summaryCopied ? '已复制脱敏摘要' : '复制脱敏摘要'}
          </button>
          <button
            type="button"
            onClick={handleExportMarkdown}
            disabled={analysis.workloadCount === 0}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:opacity-40 text-xs font-semibold text-white whitespace-nowrap cursor-pointer disabled:cursor-not-allowed transition-colors"
          >
            {exported ? <Check className="w-3.5 h-3.5" /> : <Download className="w-3.5 h-3.5" />}
            {exported ? '已导出' : '导出体检单'}
          </button>
        </div>
      </div>

      {/* Optional External Spring/Pool Budget Controls */}
      {showBudgetTuning && (
        <div className="bg-white border border-[#E2E6EC] rounded-lg px-4 sm:px-5 py-4 grid grid-cols-1 md:grid-cols-3 gap-5 text-xs">
          <div className="space-y-1.5">
            <div className="flex justify-between font-semibold text-[#0F172A]">
              <span>
                Spring graceful 窗口
                {!manualGraceOverride && syncedSpringGraceSec != null ? '（已联动）' : '（YAML 外）'}
              </span>
              <span className="font-mono tabular-nums text-[#0F766E]">{effectiveSpringGraceSec}s</span>
            </div>
            <input
              type="range"
              min={0}
              max={60}
              value={effectiveSpringGraceSec}
              onChange={(e) => {
                setManualGraceOverride(true);
                setSpringGraceSec(Number(e.target.value));
              }}
              className="w-full accent-[#0F766E]"
            />
            <div className="flex items-center justify-between text-[11px] text-[#64748B]">
              <span>spring.lifecycle.timeout-per-shutdown-phase</span>
              {manualGraceOverride && syncedSpringGraceSec != null && (
                <button
                  type="button"
                  onClick={() => setManualGraceOverride(false)}
                  className="text-[#1D4ED8] hover:underline cursor-pointer"
                >
                  恢复联动
                </button>
              )}
            </div>
          </div>
          <div className="space-y-1.5">
            <div className="flex justify-between font-semibold text-[#0F172A]">
              <span>自定义线程池 awaitTermination</span>
              <span className="font-mono tabular-nums text-[#B45309]">{poolAwaitSec}s</span>
            </div>
            <input
              type="range"
              min={0}
              max={45}
              value={poolAwaitSec}
              onChange={(e) => setPoolAwaitSec(Number(e.target.value))}
              className="w-full accent-[#B45309]"
            />
            <div className="text-[11px] text-[#64748B]">异步消费线程、定时任务收尾等待秒数</div>
          </div>
          <div className="flex items-center justify-between md:justify-end gap-3 text-[11px] text-[#64748B]">
            <span>已固定预留 10s JVM 退出与文件系统缓冲</span>
            <button
              type="button"
              onClick={() => {
                setSpringGraceSec(25);
                setPoolAwaitSec(15);
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-[#E2E6EC] bg-[#F8FAFC] hover:bg-[#F1F5F9] text-[#334155] font-medium whitespace-nowrap cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              恢复默认
            </button>
          </div>
        </div>
      )}

      {/* Preset Selector Row */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1 p-1 bg-[#E2E6EC]/60 rounded-lg">
          {DIAGNOSTIC_PRESETS.map((preset) => {
            const active = activePresetId === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => {
                  setYamlText(preset.yaml);
                  setActivePresetId(preset.id);
                  setSelectedKey(null);
                  setHighlightLine(null);
                  setFileError(null);
                }}
                title={preset.summary}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                  active ? 'bg-white text-[#1D4ED8] shadow-xs' : 'text-[#475569] hover:text-[#0F172A]'
                }`}
              >
                {preset.label}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept=".yaml,.yml,.txt"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) handleLoadFile(f);
              e.target.value = '';
            }}
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-[#E2E6EC] bg-white hover:bg-[#F8FAFC] text-xs font-medium text-[#334155] whitespace-nowrap cursor-pointer transition-colors"
          >
            <FileUp className="w-3.5 h-3.5 text-[#64748B]" />
            打开本地 YAML
          </button>
          <button
            type="button"
            onClick={() => {
              setYamlText('');
              setActivePresetId('');
              setSelectedKey(null);
              setHighlightLine(null);
              setFileError(null);
            }}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-[#E2E6EC] bg-white hover:bg-[#FEF2F2] hover:border-[#FECACA] text-xs font-medium text-[#475569] hover:text-[#B91C1C] whitespace-nowrap cursor-pointer transition-colors"
          >
            <Trash2 className="w-3.5 h-3.5" />
            清空
          </button>
        </div>
      </div>

      {/* Main Two-Column Workbench (Single Elevation Flat Split) */}
      <div className="bg-white border border-[#E2E6EC] rounded-lg overflow-hidden grid grid-cols-1 lg:grid-cols-12">
        {/* Left: YAML Input Editor with Line Gutter */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={handleDrop}
          className={`lg:col-span-6 flex flex-col border-b lg:border-b-0 lg:border-r border-[#E2E6EC] min-w-0 transition-colors ${
            dragging ? 'bg-[#EFF6FF]/60' : 'bg-white'
          }`}
        >
          <div className="px-4 py-2.5 bg-[#F8FAFC] border-b border-[#E2E6EC] flex items-center justify-between gap-2 text-xs text-[#475569]">
            <span className="font-semibold text-[#0F172A] truncate">输入清单（支持多文档 ---）</span>
            <span className="font-mono tabular-nums text-[11px] text-[#64748B] shrink-0">
              {lines.length} 行 · {Math.round(new TextEncoder().encode(yamlText).length / 1024 * 10) / 10} KB
            </span>
          </div>

          {fileError && (
            <div className="px-4 py-2 bg-[#FEF2F2] border-b border-[#FECACA] text-xs text-[#B91C1C]">
              {fileError}
            </div>
          )}

          <div className="relative flex flex-1 min-h-[420px] max-h-[600px] overflow-hidden bg-[#0F172A]/[0.015]">
            <div
              ref={gutterRef}
              aria-hidden="true"
              className="w-11 shrink-0 py-3 pr-2 text-right font-mono text-[11.5px] leading-[21px] text-[#94A3B8] bg-[#F8FAFC] border-r border-[#E2E6EC] select-none overflow-hidden tabular-nums"
            >
              {lines.map((_, idx) => {
                const ln = idx + 1;
                const isHl = highlightLine === ln;
                return (
                  <div
                    key={ln}
                    className={isHl ? 'text-[#B91C1C] font-bold bg-[#FEE2E2]/80 -mr-2 pr-2' : ''}
                  >
                    {ln}
                  </div>
                );
              })}
            </div>
            <textarea
              ref={editorRef}
              value={yamlText}
              onChange={(e) => {
                setYamlText(e.target.value);
                setActivePresetId('');
                setHighlightLine(null);
              }}
              onScroll={(e) => {
                if (gutterRef.current) {
                  gutterRef.current.scrollTop = e.currentTarget.scrollTop;
                }
              }}
              spellCheck={false}
              aria-label="Kubernetes YAML 输入编辑器"
              placeholder="在此粘贴 Deployment / StatefulSet / PodDisruptionBudget YAML，或直接拖入本地 .yaml 文件..."
              className="flex-1 w-full py-3 px-3 font-mono text-[12px] leading-[21px] text-[#0F172A] bg-transparent outline-none resize-none overflow-auto subtle-scroll whitespace-pre"
            />
          </div>
          <div className="px-4 py-2 bg-[#F8FAFC] border-t border-[#E2E6EC] flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#64748B]">
            <span>原始内容仅驻留当前浏览器内存，不会上传或写入 localStorage</span>
            {highlightLine && (
              <span className="font-mono tabular-nums text-[#B91C1C]">已定位第 {highlightLine} 行</span>
            )}
          </div>
        </div>

        {/* Right: Deterministic Diagnostic Report & Budget Bars */}
        <div className="lg:col-span-6 flex flex-col min-w-0">
          {/* Report Summary Bar */}
          <div className="px-4 py-2.5 bg-[#F8FAFC] border-b border-[#E2E6EC] flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs font-mono tabular-nums text-[#475569] flex flex-wrap items-center gap-2">
              <span className="font-semibold text-[#B91C1C]">严重 {analysis.counts.critical}</span>
              <span aria-hidden="true" className="text-[#CBD5E1]">·</span>
              <span className="font-semibold text-[#B45309]">高危 {analysis.counts.warn}</span>
              <span aria-hidden="true" className="text-[#CBD5E1]">·</span>
              <span className="font-semibold text-[#1D4ED8]">建议 {analysis.counts.info}</span>
              <span aria-hidden="true" className="text-[#CBD5E1]">·</span>
              <span className="text-[#0F766E]">
                通过 {analysis.passedRuleCount}/{analysis.totalRuleCount}
              </span>
            </div>

            <div className="flex items-center gap-1 p-0.5 bg-[#E2E6EC]/70 rounded text-[11px]">
              {(
                [
                  { id: 'all', label: '全部' },
                  { id: 'critical', label: '严重' },
                  { id: 'warn', label: '高危' },
                  { id: 'info', label: '建议' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setSevFilter(tab.id)}
                  className={`px-2 py-0.5 rounded font-medium whitespace-nowrap cursor-pointer transition-colors ${
                    sevFilter === tab.id ? 'bg-white text-[#0F172A] shadow-xs' : 'text-[#475569]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {/* Multi-Fix Patch Action Bar */}
          {uniqueRuleIds.length > 0 && (
            <div className="px-4 py-2 bg-[#F8FAFC]/80 border-b border-[#E2E6EC] flex flex-wrap items-center justify-between gap-2 text-[11px]">
              <div className="flex items-center gap-2 text-[#475569]">
                <button
                  type="button"
                  onClick={() => setSelectedRuleIds(new Set(uniqueRuleIds))}
                  className="text-[#1D4ED8] hover:underline font-medium cursor-pointer"
                >
                  全选规则 ({uniqueRuleIds.length})
                </button>
                <span aria-hidden="true" className="text-[#CBD5E1]">·</span>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedRuleIds(new Set());
                    setShowDiff(false);
                  }}
                  className="hover:text-[#0F172A] cursor-pointer"
                >
                  清空勾选
                </button>
                {effectiveSelectedIds.size > 0 && (
                  <span className="font-mono tabular-nums text-[#0F766E]">
                    已选 {effectiveSelectedIds.size} 条
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={effectiveSelectedIds.size === 0}
                  onClick={() => setShowDiff((v) => !v)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-[#E2E6EC] bg-white hover:bg-[#EFF6FF] hover:border-[#BFDBFE] disabled:opacity-40 text-[#0F172A] font-semibold cursor-pointer disabled:cursor-not-allowed transition-colors"
                >
                  <FileDiff className="w-3.5 h-3.5 text-[#1D4ED8]" />
                  {showDiff ? '收起 Diff' : '生成 Diff 与补丁'}
                </button>
              </div>
            </div>
          )}

          {/* Parse Notices */}
          {analysis.notices.length > 0 && (
            <div className="divide-y divide-[#E2E6EC] border-b border-[#E2E6EC]">
              {analysis.notices.map((n, idx) => (
                <div
                  key={`${n.level}-${idx}`}
                  className={`px-4 py-2.5 text-xs leading-relaxed ${
                    n.level === 'error'
                      ? 'bg-[#FEF2F2] text-[#991B1B]'
                      : 'bg-[#FFFBEB] text-[#92400E]'
                  }`}
                >
                  {n.message}
                </div>
              ))}
            </div>
          )}

          {analysis.skippedNonServiceKinds.length > 0 && (
            <div className="px-4 py-2 border-b border-[#E2E6EC] bg-[#F8FAFC] text-[11px] text-[#64748B]">
              已跳过非长期服务对象：{analysis.skippedNonServiceKinds.join('、')}
            </div>
          )}

          {/* Dual Real Budget Bars (Memory & Serial Shutdown) */}
          {(primaryMem || primaryShutdown) && (
            <div className="px-4 py-3.5 border-b border-[#E2E6EC] grid grid-cols-1 sm:grid-cols-2 gap-4 bg-white">
              {primaryMem && (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-semibold text-[#0F172A]">内存预算</span>
                    <span
                      className={`font-mono tabular-nums ${
                        primaryMem.risk === 'critical' || primaryMem.risk === 'missing'
                          ? 'text-[#B91C1C]'
                          : primaryMem.risk === 'warn'
                            ? 'text-[#B45309]'
                            : 'text-[#0F766E]'
                      }`}
                    >
                      {primaryMem.limitMi
                        ? `堆 ${primaryMem.estimatedHeapMi ?? 0} / ${primaryMem.limitMi} Mi`
                        : '缺少 limits.memory'}
                    </span>
                  </div>
                  <div className="h-2.5 rounded-sm bg-[#F1F5F9] overflow-hidden flex">
                    {primaryMem.limitMi && primaryMem.estimatedHeapMi !== null ? (
                      <>
                        <div
                          style={{ width: `${Math.min(100, (primaryMem.estimatedHeapMi / primaryMem.limitMi) * 100)}%` }}
                          className={
                            primaryMem.risk === 'critical'
                              ? 'bg-[#B91C1C]'
                              : primaryMem.risk === 'warn'
                                ? 'bg-[#B45309]'
                                : 'bg-[#1D4ED8]'
                          }
                        />
                        <div className="flex-1 bg-[#0F766E]/25" />
                      </>
                    ) : (
                      <div className="w-full bg-[#FECACA]" />
                    )}
                  </div>
                  <div className="text-[11px] text-[#64748B] font-mono tabular-nums">
                    {primaryMem.limitMi && primaryMem.headroomMi !== null
                      ? `堆占比 ${primaryMem.heapPct}% · 堆外余量 ${primaryMem.headroomMi} Mi`
                      : '无法计算 cgroup 堆外安全余量'}
                  </div>
                </div>
              )}

              {primaryShutdown && (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-semibold text-[#0F172A]">串行停机预算</span>
                    <span
                      className={`font-mono tabular-nums ${
                        primaryShutdown.willSigkill ? 'text-[#B91C1C]' : 'text-[#0F766E]'
                      }`}
                    >
                      {primaryShutdown.serialTotalSec}s / {primaryShutdown.gracePeriodSec}s
                    </span>
                  </div>
                  <div className="h-2.5 rounded-sm bg-[#F1F5F9] overflow-hidden flex">
                    {(() => {
                      const denom = Math.max(primaryShutdown.serialTotalSec, primaryShutdown.gracePeriodSec, 1);
                      return (
                        <>
                          <div
                            style={{ width: `${(primaryShutdown.preStopSec / denom) * 100}%` }}
                            className="bg-[#1D4ED8]"
                            title={`preStop ${primaryShutdown.preStopSec}s`}
                          />
                          <div
                            style={{ width: `${(primaryShutdown.springGraceSec / denom) * 100}%` }}
                            className="bg-[#0F766E]"
                            title={`Spring ${primaryShutdown.springGraceSec}s`}
                          />
                          <div
                            style={{ width: `${(primaryShutdown.poolAwaitSec / denom) * 100}%` }}
                            className="bg-[#B45309]"
                            title={`线程池 ${primaryShutdown.poolAwaitSec}s`}
                          />
                          <div
                            style={{ width: `${(primaryShutdown.exitBufferSec / denom) * 100}%` }}
                            className="bg-[#94A3B8]"
                            title={`退出缓冲 ${primaryShutdown.exitBufferSec}s`}
                          />
                        </>
                      );
                    })()}
                  </div>
                  <div className="text-[11px] text-[#64748B] font-mono tabular-nums">
                    {primaryShutdown.willSigkill
                      ? `缺口 ${Math.abs(primaryShutdown.marginSec)}s（存在 SIGKILL）`
                      : `余量 +${primaryShutdown.marginSec}s（preStop ${primaryShutdown.preStopSec}s）`}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Findings List */}
          <div className="flex-1 overflow-y-auto subtle-scroll max-h-[520px] divide-y divide-[#E2E6EC]">
            {!yamlText.trim() ? (
              <div className="px-6 py-16 text-center space-y-3">
                <div className="text-sm font-semibold text-[#0F172A]">等待输入 Kubernetes 清单</div>
                <p className="text-xs text-[#64748B] max-w-xs mx-auto leading-relaxed">
                  粘贴 Deployment / StatefulSet YAML 或从左上角选择典型故障预设，即可获得行级定位与修复补丁。
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setYamlText(DIAGNOSTIC_PRESETS[0].yaml);
                    setActivePresetId(DIAGNOSTIC_PRESETS[0].id);
                  }}
                  className="px-3.5 py-2 rounded-md bg-[#1D4ED8] text-white text-xs font-semibold cursor-pointer hover:bg-[#1E40AF] transition-colors"
                >
                  载入「发布期 502」反例
                </button>
              </div>
            ) : analysis.workloadCount === 0 && analysis.notices.every((n) => n.level !== 'error') ? (
              <div className="px-6 py-12 text-center space-y-1.5">
                <div className="text-sm font-semibold text-[#0F172A]">未识别到 Deployment / StatefulSet / DaemonSet</div>
                <p className="text-xs text-[#64748B]">
                  请确保 YAML 中包含有效的 <code className="font-mono">kind</code> 与 <code className="font-mono">spec.template.spec.containers</code>。
                </p>
              </div>
            ) : filteredFindings.length === 0 ? (
              <div className="px-6 py-14 text-center space-y-2">
                <CheckCircle2 className="w-7 h-7 text-[#0F766E] mx-auto" />
                <div className="text-sm font-semibold text-[#0F172A]">
                  {sevFilter === 'all' ? '未命中任何风险项' : `当前「${SEV_META[sevFilter].label}」筛选下无命中项`}
                </div>
                <p className="text-xs text-[#64748B]">
                  {sevFilter === 'all'
                    ? '已覆盖的 14 条停机、内存、安全与高可用基线全部满足。建议继续在预发执行压测与滚动重启演练。'
                    : '可切换回「全部」查看其余级别条目。'}
                </p>
              </div>
            ) : (
              filteredFindings.map((f, idx) => {
                const key = findingKey(f, idx);
                const open = selectedKey === key;
                const meta = SEV_META[f.severity];
                const relatedTopic = TOPIC_MAP[f.relatedTopicId];
                  const checked = effectiveSelectedIds.has(f.ruleId);
                return (
                  <div key={key} className="bg-white">
                    <div
                      className={`px-4 py-3 flex items-start gap-2.5 transition-colors ${
                        open ? meta.rowBg : 'hover:bg-[#F8FAFC]'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleRuleSelected(f.ruleId)}
                        aria-label={`勾选自动修复规则 ${f.ruleId}`}
                        className="mt-1.5 h-3.5 w-3.5 accent-[#1D4ED8] shrink-0 cursor-pointer"
                      />
                      <button
                        type="button"
                        onClick={() => jumpToLine(f.line, key)}
                        className="flex-1 text-left flex items-start justify-between gap-3 cursor-pointer min-w-0"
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
                          <div className="text-[13px] font-semibold text-[#0F172A] leading-snug">
                            {f.title}
                          </div>
                          <div className="text-[11px] text-[#64748B] truncate font-mono">
                            {f.workloadName} — {f.evidence}
                          </div>
                        </div>
                        <ChevronDown
                          className={`w-4 h-4 text-[#64748B] shrink-0 mt-1 transition-transform ${
                            open ? 'rotate-180 text-[#0F172A]' : ''
                          }`}
                        />
                      </button>
                    </div>

                    {open && (
                      <div className="px-4 pb-4 pt-2 bg-[#F8FAFC]/70 border-t border-[#E2E6EC]/70 space-y-3 text-xs">
                        <div className="text-[#334155] leading-relaxed">
                          <span className="font-semibold text-[#0F172A]">原因：</span>
                          {f.why}
                        </div>

                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold text-[#0F172A]">修复补丁片段</span>
                            <CopyButton text={f.patchSnippet} label="复制 YAML" />
                          </div>
                          <pre className="p-3 rounded border border-[#E2E6EC] bg-white font-mono text-[11.5px] leading-relaxed text-[#0F172A] overflow-x-auto subtle-scroll">
                            <code>{f.patchSnippet}</code>
                          </pre>
                        </div>

                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold text-[#0F172A]">最小复现 / 现场核验命令</span>
                            <CopyButton text={f.verifyCmd} label="复制命令" />
                          </div>
                          <pre className="px-3 py-2 rounded border border-[#E2E6EC] bg-[#0F172A] font-mono text-[11px] text-[#F1F5F9] overflow-x-auto subtle-scroll">
                            <code>{f.verifyCmd}</code>
                          </pre>
                        </div>

                        {relatedTopic && (
                          <button
                            type="button"
                            onClick={() => onSelectTopic(relatedTopic.id)}
                            className="inline-flex items-center gap-1 text-[#1D4ED8] hover:underline font-semibold cursor-pointer"
                          >
                            延伸阅读：{relatedTopic.label}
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

      {/* Inline Unified Diff Preview Panel */}
      {showDiff && patchOutcome && (
        <div className="bg-white border border-[#E2E6EC] rounded-lg overflow-hidden">
          <div className="px-4 py-2.5 bg-[#F8FAFC] border-b border-[#E2E6EC] flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <FileDiff className="w-4 h-4 text-[#1D4ED8]" />
              <span className="font-semibold text-[#0F172A]">Unified Diff 补丁预览</span>
              <span className="font-mono tabular-nums text-[#0F766E]">+{patchOutcome.addedCount}</span>
              <span className="font-mono tabular-nums text-[#B91C1C]">-{patchOutcome.removedCount}</span>
              <span className="text-[#64748B]">
                · 已应用 {patchOutcome.appliedRuleIds.length} 条规则（建议合并前执行 kubectl diff -f）
              </span>
            </div>
            <div className="flex items-center gap-2">
              <CopyButton text={patchOutcome.patchedYaml} label="复制修复后 YAML" />
              <button
                type="button"
                onClick={handleDownloadPatched}
                disabled={patchOutcome.appliedRuleIds.length === 0}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#0F766E] hover:bg-[#115E59] disabled:opacity-40 text-[11px] font-semibold text-white cursor-pointer transition-colors"
              >
                {patchedSaved ? <Check className="w-3 h-3" /> : <Download className="w-3 h-3" />}
                {patchedSaved ? '已下载' : '下载 YAML'}
              </button>
              <button
                type="button"
                onClick={() => setShowDiff(false)}
                aria-label="关闭 Diff 预览"
                className="p-1 rounded hover:bg-[#E2E6EC]/70 text-[#64748B] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
          {patchOutcome.diff.length === 0 ? (
            <div className="px-4 py-8 text-center text-xs text-[#64748B]">
              所选规则在当前清单中未产生结构变更（可能存在 YAML 语法错误或规则仅需人工确认参数值）。
            </div>
          ) : (
            <div className="max-h-[380px] overflow-auto subtle-scroll font-mono text-[11.5px] leading-[20px]">
              {patchOutcome.diff.map((line, i) => (
                <div
                  key={i}
                  className={`px-4 whitespace-pre ${
                    line.type === 'add'
                      ? 'bg-[#ECFDF5] text-[#065F46]'
                      : line.type === 'remove'
                        ? 'bg-[#FEF2F2] text-[#991B1B]'
                        : 'text-[#475569]'
                  }`}
                >
                  <span className="inline-block w-4 select-none opacity-60">
                    {line.type === 'add' ? '+' : line.type === 'remove' ? '-' : ' '}
                  </span>
                  {line.text}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Honest Rule Provenance & CI Verification Note */}
      <div className="text-[11.5px] text-[#64748B] flex flex-wrap items-center gap-x-3 gap-y-1">
        <span>规则依据：Kubernetes / HotSpot / Spring Boot 官方语义推导，不展示虚构基准分。</span>
        <span aria-hidden="true">·</span>
        <span>CI 实证状态：B1–B5 容器验证工作流（verify-rules.yml）已就绪，待首次实跑归档。</span>
        <span aria-hidden="true">·</span>
        <span>
          本地 CLI：<code className="font-mono text-[#334155]">npm run check:k8s -- manifest.yaml --strict</code>
        </span>
      </div>
    </div>
  );
}
