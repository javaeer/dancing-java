/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useMemo, useRef, useState, type DragEvent } from 'react';
import {
  AlertOctagon,
  AlertTriangle,
  ArrowRight,
  BookmarkPlus,
  Check,
  CheckCircle2,
  Download,
  FileJson,
  FolderUp,
  Play,
  Printer,
  ShieldCheck,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  buildPreflightMarkdownReport,
  buildPreflightSanitizedSummary,
  clearSanitizedSnapshots,
  deleteSanitizedSnapshot,
  diffSnapshots,
  loadSanitizedSnapshots,
  parseImportedSnapshotJson,
  projectToSanitizedSnapshot,
  sanitizeReportForExport,
  saveSanitizedSnapshot,
} from '../lib/preflightEngine';
import {
  DIAGNOSTIC_NODE_META,
  DIAGNOSTIC_NODE_ORDER,
  type DiagnosticNodeId,
  type PreflightReport,
  type SanitizedSnapshot,
} from '../lib/preflightTypes';
import { SnapshotTrendChart } from './SnapshotTrendChart';

export interface AutoRouteSummaryItem {
  fileName: string;
  nodeId: DiagnosticNodeId | null;
  reason: string;
}

interface PreflightOverviewProps {
  report: PreflightReport;
  onJumpToNode: (nodeId: DiagnosticNodeId) => void;
  onLoadDrillPack: () => void | Promise<void>;
  onAutoRouteFiles: (files: Array<{ name: string; content: string }>) => Promise<AutoRouteSummaryItem[]>;
  onClearAll: () => void;
}

function formatDelta(val: number, suffix = ''): string {
  if (val === 0) return `0${suffix}`;
  return val > 0 ? `+${val}${suffix}` : `${val}${suffix}`;
}

export function PreflightOverview({
  report,
  onJumpToNode,
  onLoadDrillPack,
  onAutoRouteFiles,
  onClearAll,
}: PreflightOverviewProps) {
  const [snapshots, setSnapshots] = useState<SanitizedSnapshot[]>(() => loadSanitizedSnapshots());
  const [snapLabel, setSnapLabel] = useState('');
  const [snapService, setSnapService] = useState('');
  const [snapVersion, setSnapVersion] = useState('');
  const [compareId, setCompareId] = useState<string | null>(null);
  const [mdSaved, setMdSaved] = useState(false);
  const [jsonSaved, setJsonSaved] = useState(false);
  const [summaryCopied, setSummaryCopied] = useState(false);
  const [snapSaved, setSnapSaved] = useState(false);
  const [stripTableNames, setStripTableNames] = useState(true);
  const [draggingBatch, setDraggingBatch] = useState(false);
  const [batchResults, setBatchResults] = useState<AutoRouteSummaryItem[]>([]);
  const [scanBusy, setScanBusy] = useState(false);
  const [scanSkipped, setScanSkipped] = useState(0);
  const [snapError, setSnapError] = useState<string | null>(null);
  const [loadingDrill, setLoadingDrill] = useState(false);
  const batchFileRef = useRef<HTMLInputElement | null>(null);
  const dirFileRef = useRef<HTMLInputElement | null>(null);
  const snapFileRef = useRef<HTMLInputElement | null>(null);

  const activeCompare = useMemo(
    () => snapshots.find((s) => s.id === compareId) ?? null,
    [snapshots, compareId]
  );

  const compareDiff = useMemo(
    () => (activeCompare ? diffSnapshots(activeCompare, report) : null),
    [activeCompare, report]
  );

  const exportableReport = useMemo(
    () => sanitizeReportForExport(report, { stripTableNames }),
    [report, stripTableNames]
  );

  const handleBatchFiles = async (fileList: FileList | null, fromDirectory = false) => {
    if (!fileList || fileList.length === 0) return;
    setScanBusy(true);
    setScanSkipped(0);
    try {
      const skipSegs = /(?:^|\/)(?:node_modules|\.git|target|build|dist|\.idea|\.vscode|coverage)(?:\/|$)/;
      const relevantExt = /\.(ya?ml|properties|xml|gradle|kts|toml|sql|json|log|txt|sh|env|dockerfile|java)$/i;
      const candidates: Array<{ file: File; relPath: string }> = [];
      let skipped = 0;

      for (const file of Array.from(fileList)) {
        const relPath = (file as File & { webkitRelativePath?: string }).webkitRelativePath || file.name;
        if (fromDirectory && skipSegs.test(relPath)) {
          skipped++;
          continue;
        }
        if (fromDirectory && !relevantExt.test(file.name) && !/^dockerfile/i.test(file.name)) {
          skipped++;
          continue;
        }
        candidates.push({ file, relPath });
      }

      const maxFiles = fromDirectory ? 60 : 20;
      const javaChunks: string[] = [];
      let javaCount = 0;
      const loaded: Array<{ name: string; content: string }> = [];

      for (const { file, relPath } of candidates.slice(0, maxFiles)) {
        if (file.size === 0 || file.size > 1024 * 1024) {
          loaded.push({ name: relPath, content: '' });
          continue;
        }
        const text = await file.text();
        if (file.name.toLowerCase().endsWith('.java')) {
          if (javaCount < 25) {
            javaChunks.push(`// === ${relPath} ===\n${text}`);
            javaCount++;
          }
          continue;
        }
        loaded.push({ name: relPath, content: text });
      }

      if (javaChunks.length > 0) {
        loaded.push({
          name: `${javaChunks.length} 个 Java 文件.java`,
          content: javaChunks.join('\n\n'),
        });
      }

      setScanSkipped(skipped + Math.max(0, candidates.length - maxFiles));
      const summary = await onAutoRouteFiles(loaded);
      setBatchResults(summary);
    } finally {
      setScanBusy(false);
    }
  };

  const handleDropBatch = async (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDraggingBatch(false);
    await handleBatchFiles(e.dataTransfer.files);
  };

  const handleExportMd = () => {
    const md = buildPreflightMarkdownReport(exportableReport);
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'dancing-java-preflight.md';
    a.click();
    URL.revokeObjectURL(url);
    setMdSaved(true);
    window.setTimeout(() => setMdSaved(false), 1500);
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(exportableReport, null, 2)], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'dancing-java-preflight.json';
    a.click();
    URL.revokeObjectURL(url);
    setJsonSaved(true);
    window.setTimeout(() => setJsonSaved(false), 1500);
  };

  const handleExportSnapshotJson = (snap: SanitizedSnapshot) => {
    const blob = new Blob([JSON.stringify(snap, null, 2)], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `dj-snapshot-${snap.id}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportSnapshot = async (file: File | null) => {
    if (!file) return;
    setSnapError(null);
    if (file.size > 64 * 1024) {
      setSnapError('快照 JSON 文件过大（上限 64KB）。');
      return;
    }
    const text = await file.text();
    const { snapshot, error } = parseImportedSnapshotJson(text);
    if (!snapshot) {
      setSnapError(error ?? '快照格式无效。');
      return;
    }
    const updated = saveSanitizedSnapshot(snapshot);
    setSnapshots(updated);
    setCompareId(snapshot.id);
  };

  const handleCopySanitized = async () => {
    try {
      await navigator.clipboard.writeText(buildPreflightSanitizedSummary(report));
      setSummaryCopied(true);
      window.setTimeout(() => setSummaryCopied(false), 1500);
    } catch {
      setSummaryCopied(false);
    }
  };

  const handleSaveSnapshot = () => {
    const snap = projectToSanitizedSnapshot(report, snapLabel, {
      serviceName: snapService,
      appVersion: snapVersion,
    });
    const updated = saveSanitizedSnapshot(snap);
    setSnapshots(updated);
    setSnapLabel('');
    setCompareId(snap.id);
    setSnapSaved(true);
    window.setTimeout(() => setSnapSaved(false), 1500);
  };

  const handleDeleteSnapshot = (id: string) => {
    const updated = deleteSanitizedSnapshot(id);
    setSnapshots(updated);
    if (compareId === id) setCompareId(null);
  };

  const handleClearSnapshots = () => {
    clearSanitizedSnapshots();
    setSnapshots([]);
    setCompareId(null);
  };

  const idleCount = report.totalNodeCount - report.checkedNodeCount;

  return (
    <div className="space-y-6">
      {/* Compact Header */}
      <div className="flex flex-col xl:flex-row xl:items-end justify-between gap-4">
        <div className="space-y-1.5 max-w-3xl">
          <div className="text-xs text-[#64748B] flex flex-wrap items-center gap-2">
            <span>纯前端联合解析</span>
            <span aria-hidden="true">·</span>
            <span>原始数据仅驻留内存</span>
            <span aria-hidden="true">·</span>
            <span>12 大节点实时联动</span>
          </div>
          <h1 className="text-[clamp(1.6rem,3vw,2.35rem)] font-bold tracking-tight leading-[1.18] text-[#0F172A] [text-wrap:balance]">
            发布体检清单（Pre-flight Check）
          </h1>
          <p className="text-sm text-[#475569] leading-relaxed">
            将 Spring 配置、K8s 清单、Dockerfile、JVM 参数、依赖清单、全链路超时、MQ 配置、GC 日志、线程栈、数据库 DDL/EXPLAIN 与 Java 源码纳入同一张清单，自动捕捉跨层冲突并支持目录直扫与多版本趋势追踪。
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0 print:hidden">
          <button
            type="button"
            disabled={loadingDrill}
            onClick={async () => {
              setLoadingDrill(true);
              try {
                await onLoadDrillPack();
              } finally {
                setLoadingDrill(false);
              }
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md border border-[#BFDBFE] bg-[#EFF6FF] hover:bg-[#DBEAFE] disabled:opacity-50 text-xs font-semibold text-[#1D4ED8] whitespace-nowrap cursor-pointer"
          >
            <Play className="w-3.5 h-3.5" />
            {loadingDrill ? '载入中…' : '载入联合演练包'}
          </button>
          <button
            type="button"
            onClick={handleCopySanitized}
            disabled={report.checkedNodeCount === 0}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md border border-[#E2E6EC] bg-white hover:bg-[#F8FAFC] disabled:opacity-40 text-xs font-semibold text-[#334155] whitespace-nowrap cursor-pointer disabled:cursor-not-allowed"
          >
            {summaryCopied ? <Check className="w-3.5 h-3.5 text-[#0F766E]" /> : <ShieldCheck className="w-3.5 h-3.5 text-[#0F766E]" />}
            {summaryCopied ? '已复制摘要' : '复制脱敏摘要'}
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            disabled={report.checkedNodeCount === 0}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md border border-[#E2E6EC] bg-white hover:bg-[#F8FAFC] disabled:opacity-40 text-xs font-semibold text-[#334155] whitespace-nowrap cursor-pointer disabled:cursor-not-allowed"
          >
            <Printer className="w-3.5 h-3.5" />
            打印签核单
          </button>
          <button
            type="button"
            onClick={handleExportJson}
            disabled={report.checkedNodeCount === 0}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md border border-[#E2E6EC] bg-white hover:bg-[#F8FAFC] disabled:opacity-40 text-xs font-semibold text-[#334155] whitespace-nowrap cursor-pointer disabled:cursor-not-allowed"
          >
            {jsonSaved ? <Check className="w-3.5 h-3.5 text-[#0F766E]" /> : <FileJson className="w-3.5 h-3.5" />}
            JSON
          </button>
          <button
            type="button"
            onClick={handleExportMd}
            disabled={report.checkedNodeCount === 0}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:opacity-40 text-xs font-semibold text-white whitespace-nowrap cursor-pointer disabled:cursor-not-allowed"
          >
            {mdSaved ? <Check className="w-3.5 h-3.5" /> : <Download className="w-3.5 h-3.5" />}
            {mdSaved ? '已导出' : '导出体检单'}
          </button>
        </div>
      </div>

      {/* Smart Multi-File Auto-Router Dropzone */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDraggingBatch(true);
        }}
        onDragLeave={() => setDraggingBatch(false)}
        onDrop={handleDropBatch}
        className={`bg-white border border-dashed rounded-lg px-5 py-3.5 flex flex-col md:flex-row md:items-center justify-between gap-3 transition-colors print:hidden ${
          draggingBatch ? 'border-[#1D4ED8] bg-[#EFF6FF]/60' : 'border-[#CBD5E1]'
        }`}
      >
        <div className="space-y-0.5 text-xs">
          <div className="font-semibold text-[#0F172A] flex items-center gap-1.5">
            <FolderUp className="w-4 h-4 text-[#1D4ED8] shrink-0" />
            本地项目目录直扫 / 多文件拖入分流（数据不出浏览器）
          </div>
          <div className="text-[11px] text-[#64748B]">
            支持 *.java（自动聚合最多 25 文件）· Dockerfile · pom.xml · libs.versions.toml · application.yml · deployment.yaml · V1.sql · gc.log · jstack.txt · EXPLAIN
          </div>
          {scanBusy && (
            <div className="pt-1 text-[11px] text-[#1D4ED8] font-medium">正在本地扫描并分发文件…</div>
          )}
          {batchResults.length > 0 && !scanBusy && (
            <div className="pt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px]">
              {batchResults.filter((r) => r.nodeId !== null).slice(0, 12).map((item, idx) => (
                <span
                  key={`${item.fileName}-${idx}`}
                  className="text-[#0F766E] font-medium"
                >
                  {item.fileName.split('/').pop()} → {DIAGNOSTIC_NODE_META[item.nodeId!].shortLabel}
                </span>
              ))}
              {batchResults.filter((r) => r.nodeId === null).length > 0 && (
                <span className="text-[#64748B]">
                  （未匹配 {batchResults.filter((r) => r.nodeId === null).length} 项{scanSkipped > 0 ? ` · 已跳过构建/无关目录 ${scanSkipped} 项` : ''}）
                </span>
              )}
              {batchResults.filter((r) => r.nodeId === null).length === 0 && scanSkipped > 0 && (
                <span className="text-[#64748B]">（已跳过构建/无关目录 {scanSkipped} 项）</span>
              )}
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0 text-xs">
          <label className="inline-flex items-center gap-1.5 text-[11px] text-[#475569] cursor-pointer whitespace-nowrap">
            <input
              type="checkbox"
              checked={stripTableNames}
              onChange={(e) => setStripTableNames(e.target.checked)}
              className="accent-[#1D4ED8]"
            />
            导出时隐去表名
          </label>
          <button
            type="button"
            onClick={() => dirFileRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-[#BFDBFE] bg-[#EFF6FF] hover:bg-[#DBEAFE] text-xs font-semibold text-[#1D4ED8] whitespace-nowrap cursor-pointer"
          >
            <FolderUp className="w-3.5 h-3.5" />
            选择项目目录
          </button>
          <button
            type="button"
            onClick={() => batchFileRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-[#E2E6EC] bg-[#F8FAFC] hover:bg-[#F1F5F9] text-xs font-semibold text-[#334155] whitespace-nowrap cursor-pointer"
          >
            选择多文件
          </button>
          <input
            ref={dirFileRef}
            type="file"
            multiple
            {...({ webkitdirectory: '', directory: '' } as Record<string, string>)}
            className="hidden"
            onChange={async (e) => {
              await handleBatchFiles(e.target.files, true);
              e.target.value = '';
            }}
          />
          <input
            ref={batchFileRef}
            type="file"
            multiple
            className="hidden"
            onChange={async (e) => {
              await handleBatchFiles(e.target.files, false);
              e.target.value = '';
            }}
          />
        </div>
      </div>

      {/* Honest Summary Strip (No Fake 0-100 Score) */}
      <div className="bg-white border border-[#E2E6EC] rounded-lg px-5 py-4 grid grid-cols-2 md:grid-cols-5 gap-4 font-mono tabular-nums">
        <div>
          <div className="text-[11px] text-[#64748B] font-sans">已体检节点</div>
          <div className="text-xl font-bold text-[#0F172A] mt-0.5">
            {report.checkedNodeCount}/{report.totalNodeCount}
          </div>
        </div>
        <div>
          <div className="text-[11px] text-[#64748B] font-sans">阻断项（严重）</div>
          <div className={`text-xl font-bold mt-0.5 ${report.counts.critical > 0 ? 'text-[#B91C1C]' : 'text-[#0F766E]'}`}>
            {report.counts.critical}
          </div>
        </div>
        <div>
          <div className="text-[11px] text-[#64748B] font-sans">高危告警</div>
          <div className={`text-xl font-bold mt-0.5 ${report.counts.warn > 0 ? 'text-[#B45309]' : 'text-[#0F766E]'}`}>
            {report.counts.warn}
          </div>
        </div>
        <div>
          <div className="text-[11px] text-[#64748B] font-sans">跨节点冲突</div>
          <div className={`text-xl font-bold mt-0.5 ${report.conflicts.length > 0 ? 'text-[#B91C1C]' : 'text-[#0F766E]'}`}>
            {report.conflicts.length}
          </div>
        </div>
        <div className="col-span-2 md:col-span-1 flex md:flex-col md:items-end justify-between items-center">
          <div className="text-[11px] text-[#64748B] font-sans">待载入节点 {idleCount}</div>
          {report.checkedNodeCount > 0 && (
            <button
              type="button"
              onClick={onClearAll}
              className="text-xs font-sans text-[#64748B] hover:text-[#B91C1C] cursor-pointer mt-1"
            >
              清空内存会话
            </button>
          )}
        </div>
      </div>

      {/* Cross-Node Conflicts Band */}
      {report.conflicts.length > 0 && (
        <div className="bg-white border border-[#FECACA] rounded-lg overflow-hidden">
          <div className="px-5 py-3 bg-[#FEF2F2] border-b border-[#FECACA] flex items-center justify-between gap-2 text-xs">
            <div className="font-bold text-[#991B1B] flex items-center gap-2">
              <AlertOctagon className="w-4 h-4 shrink-0" />
              检测到 {report.conflicts.length} 项跨节点参数冲突（各自单看易漏判）
            </div>
          </div>
          <div className="divide-y divide-[#FEE2E2]">
            {report.conflicts.map((c) => (
              <div key={c.id} className="px-5 py-3.5 flex flex-col lg:flex-row lg:items-start justify-between gap-3 text-xs">
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-[11px]">
                    {c.severity === 'critical' ? (
                      <span className="font-semibold text-[#B91C1C] inline-flex items-center gap-1">
                        <AlertOctagon className="w-3.5 h-3.5" /> 严重
                      </span>
                    ) : (
                      <span className="font-semibold text-[#B45309] inline-flex items-center gap-1">
                        <AlertTriangle className="w-3.5 h-3.5" /> 高危
                      </span>
                    )}
                    <span aria-hidden="true" className="text-[#CBD5E1]">·</span>
                    <span className="text-[#64748B]">
                      {c.nodes.map((n) => DIAGNOSTIC_NODE_META[n].shortLabel).join(' × ')}
                    </span>
                  </div>
                  <div className="text-[13px] font-bold text-[#0F172A]">{c.title}</div>
                  <div className="font-mono text-[11px] text-[#475569]">{c.evidence}</div>
                  <div className="text-[#334155] leading-relaxed">{c.action}</div>
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {c.nodes.map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => onJumpToNode(n)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-[#E2E6EC] bg-white hover:bg-[#F8FAFC] text-[11px] font-semibold text-[#1D4ED8] whitespace-nowrap cursor-pointer"
                    >
                      查看{DIAGNOSTIC_NODE_META[n].shortLabel}
                      <ArrowRight className="w-3 h-3" />
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 7-Node Status Matrix Table */}
      <div className="bg-white border border-[#E2E6EC] rounded-lg overflow-hidden">
        <div className="px-5 py-3 bg-[#F8FAFC] border-b border-[#E2E6EC] flex items-center justify-between gap-2 text-xs">
          <span className="font-semibold text-[#0F172A]">发布生命周期节点矩阵</span>
          <span className="text-[#64748B]">点击任意行进入对应工作台（切 Tab 不丢输入）</span>
        </div>
        <div className="overflow-x-auto subtle-scroll">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-[#E2E6EC] text-[#64748B] bg-[#F8FAFC]/50">
                <th className="py-2.5 px-5 font-medium whitespace-nowrap">阶段</th>
                <th className="py-2.5 px-4 font-medium whitespace-nowrap">体检节点</th>
                <th className="py-2.5 px-3 font-medium whitespace-nowrap">状态</th>
                <th className="py-2.5 px-3 font-medium text-right whitespace-nowrap">严重</th>
                <th className="py-2.5 px-3 font-medium text-right whitespace-nowrap">高危</th>
                <th className="py-2.5 px-4 font-medium">关键摘要</th>
                <th className="py-2.5 px-5 font-medium text-right whitespace-nowrap">操作</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1F5F9]">
              {DIAGNOSTIC_NODE_ORDER.map((id) => {
                const meta = DIAGNOSTIC_NODE_META[id];
                const node = report.nodes[id];
                return (
                  <tr
                    key={id}
                    onClick={() => onJumpToNode(id)}
                    className="hover:bg-[#F8FAFC] cursor-pointer transition-colors"
                  >
                    <td className="py-3 px-5 text-[#64748B] whitespace-nowrap">{meta.stage}</td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <div className="font-semibold text-[#0F172A]">{meta.label}</div>
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap">
                      {node.status === 'idle' && <span className="text-[#94A3B8]">待载入</span>}
                      {node.status === 'pass' && (
                        <span className="inline-flex items-center gap-1 text-[#0F766E] font-semibold">
                          <CheckCircle2 className="w-3.5 h-3.5" /> 通过
                        </span>
                      )}
                      {node.status === 'risk' && (
                        <span className="inline-flex items-center gap-1 text-[#B91C1C] font-semibold">
                          <AlertTriangle className="w-3.5 h-3.5" /> 有风险
                        </span>
                      )}
                      {node.status === 'error' && (
                        <span className="inline-flex items-center gap-1 text-[#B91C1C] font-semibold">
                          <AlertOctagon className="w-3.5 h-3.5" /> 解析错误
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums font-semibold text-[#B91C1C]">
                      {node.status === 'idle' ? '-' : node.counts.critical}
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums font-semibold text-[#B45309]">
                      {node.status === 'idle' ? '-' : node.counts.warn}
                    </td>
                    <td className="py-3 px-4 text-[#475569] font-mono text-[11.5px] max-w-[320px] truncate">
                      {node.status === 'idle' ? meta.summaryHint : node.headline}
                    </td>
                    <td className="py-3 px-5 text-right whitespace-nowrap">
                      <span className="text-[#1D4ED8] font-semibold inline-flex items-center gap-1">
                        {node.status === 'idle' ? '进入体检' : '查看详情'}
                        <ArrowRight className="w-3 h-3" />
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Opt-in Sanitized Metric Snapshots Panel */}
      <div className="bg-white border border-[#E2E6EC] rounded-lg overflow-hidden">
        <div className="px-5 py-3 bg-[#F8FAFC] border-b border-[#E2E6EC] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-0.5">
            <div className="text-xs font-semibold text-[#0F172A]">脱敏指标快照与多版本趋势（可选本地留存，上限 30 条）</div>
            <div className="text-[11px] text-[#64748B]">
              仅保存服务名、版本号、规则计数、数字型预算与时间戳；结构上排除全部源码、YAML、SQL 与日志正文。
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <input
              type="text"
              value={snapService}
              onChange={(e) => setSnapService(e.target.value)}
              placeholder="服务名（如 order-api）"
              maxLength={40}
              className="px-2.5 py-1.5 rounded border border-[#E2E6EC] bg-white text-xs text-[#0F172A] outline-none focus:border-[#1D4ED8] w-36"
            />
            <input
              type="text"
              value={snapVersion}
              onChange={(e) => setSnapVersion(e.target.value)}
              placeholder="版本（如 v2.4）"
              maxLength={24}
              className="px-2.5 py-1.5 rounded border border-[#E2E6EC] bg-white text-xs text-[#0F172A] outline-none focus:border-[#1D4ED8] w-28"
            />
            <input
              type="text"
              value={snapLabel}
              onChange={(e) => setSnapLabel(e.target.value)}
              placeholder="可选备注"
              maxLength={48}
              className="px-2.5 py-1.5 rounded border border-[#E2E6EC] bg-white text-xs text-[#0F172A] outline-none focus:border-[#1D4ED8] w-32"
            />
            <button
              type="button"
              onClick={handleSaveSnapshot}
              disabled={report.checkedNodeCount === 0}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded bg-[#0F766E] hover:bg-[#115E59] disabled:opacity-40 text-xs font-semibold text-white whitespace-nowrap cursor-pointer disabled:cursor-not-allowed"
            >
              {snapSaved ? <Check className="w-3.5 h-3.5" /> : <BookmarkPlus className="w-3.5 h-3.5" />}
              {snapSaved ? '已保存' : '保存脱敏快照'}
            </button>
            <button
              type="button"
              onClick={() => snapFileRef.current?.click()}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-[#E2E6EC] bg-white hover:bg-[#F8FAFC] text-xs font-medium text-[#334155] whitespace-nowrap cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              导入快照
            </button>
            <input
              ref={snapFileRef}
              type="file"
              accept="application/json,.json"
              className="hidden"
              onChange={async (e) => {
                await handleImportSnapshot(e.target.files?.[0] ?? null);
                e.target.value = '';
              }}
            />
          </div>
        </div>
        {snapError && (
          <div className="px-5 py-2 bg-[#FEF2F2] border-b border-[#FECACA] text-xs text-[#B91C1C]">
            {snapError}
          </div>
        )}

        {snapshots.length > 0 && <SnapshotTrendChart snapshots={snapshots} />}

        {snapshots.length === 0 ? (
          <div className="px-5 py-8 text-center text-xs text-[#64748B]">
            尚未保存快照。完成一次体检或载入联合演练包后，填写服务名与版本保存脱敏指标，即可追踪多版本趋势。
          </div>
        ) : (
          <div className="divide-y divide-[#F1F5F9]">
            {compareDiff && activeCompare && (
              <div className="px-5 py-3 bg-[#EFF6FF]/60 border-b border-[#BFDBFE]/60 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-mono tabular-nums">
                <span className="font-sans font-semibold text-[#1E3A8A]">
                  当前 vs「{activeCompare.label}」变化：
                </span>
                <span className={compareDiff.criticalDelta <= 0 ? 'text-[#0F766E]' : 'text-[#B91C1C]'}>
                  严重 {formatDelta(compareDiff.criticalDelta)}
                </span>
                <span className={compareDiff.warnDelta <= 0 ? 'text-[#0F766E]' : 'text-[#B45309]'}>
                  高危 {formatDelta(compareDiff.warnDelta)}
                </span>
                <span className={compareDiff.conflictDelta <= 0 ? 'text-[#0F766E]' : 'text-[#B91C1C]'}>
                  冲突 {formatDelta(compareDiff.conflictDelta)}
                </span>
                {compareDiff.gcMaxPauseDeltaMs != null && (
                  <span className="text-[#334155]">GC 峰值 {formatDelta(compareDiff.gcMaxPauseDeltaMs, 'ms')}</span>
                )}
                {compareDiff.retryAmpDelta != null && (
                  <span className="text-[#334155]">重试放大 {formatDelta(compareDiff.retryAmpDelta, '×')}</span>
                )}
              </div>
            )}

            {snapshots.map((s) => {
              const selected = s.id === compareId;
              return (
                <div
                  key={s.id}
                  className={`px-5 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs ${
                    selected ? 'bg-[#F8FAFC]' : 'bg-white'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setCompareId(selected ? null : s.id)}
                    className="flex flex-wrap items-center gap-x-3 gap-y-1 text-left cursor-pointer min-w-0"
                  >
                    <span className="font-semibold text-[#0F172A]">{s.label}</span>
                    {s.serviceName && (
                      <span className="font-mono text-[10.5px] text-[#334155] bg-[#F1F5F9] px-1.5 py-0.5 rounded">
                        {s.serviceName}{s.appVersion ? `@${s.appVersion}` : ''}
                      </span>
                    )}
                    {!s.serviceName && s.appVersion && (
                      <span className="font-mono text-[10.5px] text-[#334155] bg-[#F1F5F9] px-1.5 py-0.5 rounded">
                        {s.appVersion}
                      </span>
                    )}
                    <span className="font-mono tabular-nums text-[11px] text-[#64748B]">
                      {new Date(s.savedAt).toLocaleString('zh-CN', { hour12: false })}
                    </span>
                    <span className="font-mono tabular-nums text-[11px] text-[#B91C1C]">严重 {s.counts.critical}</span>
                    <span className="font-mono tabular-nums text-[11px] text-[#B45309]">高危 {s.counts.warn}</span>
                    <span className="font-mono tabular-nums text-[11px] text-[#475569]">冲突 {s.conflictIds.length}</span>
                  </button>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-[11px] text-[#1D4ED8] font-medium">
                      {selected ? '对比中' : '点击对比'}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleExportSnapshotJson(s)}
                      aria-label={`导出快照 ${s.label}`}
                      className="text-[11px] text-[#475569] hover:text-[#1D4ED8] cursor-pointer whitespace-nowrap"
                    >
                      导出
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteSnapshot(s.id)}
                      aria-label={`删除快照 ${s.label}`}
                      className="p-1 text-[#94A3B8] hover:text-[#B91C1C] cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}

            <div className="px-5 py-2 bg-[#F8FAFC]/60 flex items-center justify-between text-[11px] text-[#64748B] print:hidden">
              <span>快照经白名单校验后仅存于当前浏览器 localStorage，点击右侧可立即彻底清除</span>
              <button
                type="button"
                onClick={handleClearSnapshots}
                className="text-[#B91C1C] hover:underline font-medium cursor-pointer"
              >
                清空全部快照
              </button>
            </div>
          </div>
        )}
      </div>

      {/* CLI Quick Line */}
      <div className="text-[11.5px] text-[#64748B] flex flex-wrap items-center gap-x-3 gap-y-1 print:hidden">
        <span>本地 / CI 自动扫描：</span>
        <code className="font-mono text-[#334155]">npx tsx scripts/dj-check.ts scan . --format=sarif</code>
        <span aria-hidden="true">·</span>
        <code className="font-mono text-[#334155]">--format=bundle</code>
        <span aria-hidden="true">·</span>
        <span>规则均基于公开规范推导，B1–B9 实证工作流见 verify-rules.yml（待首次实跑归档）。</span>
      </div>
    </div>
  );
}
