/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Suspense, lazy, useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  Box,
  ClipboardCheck,
  Database,
  Gauge,
  LayoutDashboard,
  MessageSquareWarning,
  PackageSearch,
  ServerCog,
  SlidersHorizontal,
  Table2,
  Terminal,
} from 'lucide-react';
import type { TopicId } from '../data/topics';
import {
  buildUnifiedPreflightReport,
  createInitialNodeSummaries,
  evaluateCrossNodeConflicts,
} from '../lib/preflightEngine';
import { getJointDrillPack } from '../lib/preflightDrillPack';
import {
  DIAGNOSTIC_NODE_ORDER,
  type DdlFacts,
  type DepsFacts,
  type DiagnosticNodeId,
  type DiagnosticTabId,
  type DockerFacts,
  type ExplainFacts,
  type ExtractedFacts,
  type GcFacts,
  type JstackFacts,
  type JvmFacts,
  type K8sFacts,
  type MqFacts,
  type NodeReportSummary,
  type SpringFacts,
  type TimeoutFacts,
} from '../lib/preflightTypes';
import { analyzeDdl, buildDdlNodeSummary } from '../lib/ddlAnalyzer';
import { analyzeDependencies, buildDepsNodeSummary } from '../lib/depsAnalyzer';
import { analyzeDockerfile, buildDockerNodeSummary } from '../lib/dockerAnalyzer';
import { analyzeExplain } from '../lib/explainAnalyzer';
import { analyzeGcLog, buildGcNodeSummary } from '../lib/gcLogAnalyzer';
import { analyzeJstack } from '../lib/jstackAnalyzer';
import { analyzeJvmFlags, buildJvmNodeSummary } from '../lib/jvmFlagsAnalyzer';
import { analyzeK8sYaml } from '../lib/k8sAnalyzer';
import { analyzeMqConfig, buildMqNodeSummary } from '../lib/mqConfigAnalyzer';
import { analyzeSpringConfig, buildSpringNodeSummary } from '../lib/springConfigAnalyzer';
import {
  TIMEOUT_PRESETS,
  analyzeTimeoutChain,
  buildTimeoutNodeSummary,
  type TimeoutChainInput,
} from '../lib/timeoutBudgetAnalyzer';

const PreflightOverview = lazy(() =>
  import('./PreflightOverview').then((m) => ({ default: m.PreflightOverview }))
);
const K8sDiagnosticWorkbench = lazy(() =>
  import('./K8sDiagnosticWorkbench').then((m) => ({ default: m.K8sDiagnosticWorkbench }))
);
const SpringConfigWorkbench = lazy(() =>
  import('./SpringConfigWorkbench').then((m) => ({ default: m.SpringConfigWorkbench }))
);
const TimeoutBudgetWorkbench = lazy(() =>
  import('./TimeoutBudgetWorkbench').then((m) => ({ default: m.TimeoutBudgetWorkbench }))
);
const GcLogWorkbench = lazy(() =>
  import('./GcLogWorkbench').then((m) => ({ default: m.GcLogWorkbench }))
);
const DdlDiagnosticWorkbench = lazy(() =>
  import('./DdlDiagnosticWorkbench').then((m) => ({ default: m.DdlDiagnosticWorkbench }))
);
const ExplainDiagnosticWorkbench = lazy(() =>
  import('./ExplainDiagnosticWorkbench').then((m) => ({ default: m.ExplainDiagnosticWorkbench }))
);
const JstackDiagnosticWorkbench = lazy(() =>
  import('./JstackDiagnosticWorkbench').then((m) => ({ default: m.JstackDiagnosticWorkbench }))
);

const DockerDiagnosticWorkbench = lazy(() =>
  import('./DockerDiagnosticWorkbench').then((m) => ({ default: m.DockerDiagnosticWorkbench }))
);
const JvmFlagsWorkbench = lazy(() =>
  import('./JvmFlagsWorkbench').then((m) => ({ default: m.JvmFlagsWorkbench }))
);
const DepsDiagnosticWorkbench = lazy(() =>
  import('./DepsDiagnosticWorkbench').then((m) => ({ default: m.DepsDiagnosticWorkbench }))
);
const MqConfigWorkbench = lazy(() =>
  import('./MqConfigWorkbench').then((m) => ({ default: m.MqConfigWorkbench }))
);

const TAB_ITEMS: Array<{
  id: DiagnosticTabId;
  label: string;
  Icon: typeof ServerCog;
}> = [
  { id: 'overview', label: '发布总览', Icon: LayoutDashboard },
  { id: 'spring', label: 'Spring 配置', Icon: SlidersHorizontal },
  { id: 'k8s', label: 'K8s / JVM', Icon: ServerCog },
  { id: 'docker', label: 'Dockerfile', Icon: Box },
  { id: 'jvm', label: 'JVM 参数', Icon: Terminal },
  { id: 'deps', label: '依赖体检', Icon: PackageSearch },
  { id: 'timeout', label: '超时预算', Icon: Gauge },
  { id: 'mq', label: 'MQ 配置', Icon: MessageSquareWarning },
  { id: 'gc', label: 'GC 日志', Icon: ClipboardCheck },
  { id: 'jstack', label: 'jstack', Icon: Activity },
  { id: 'ddl', label: 'MySQL DDL', Icon: Table2 },
  { id: 'explain', label: 'EXPLAIN', Icon: Database },
];

const VALID_TABS = new Set<string>(TAB_ITEMS.map((t) => t.id));

function readInitialTab(): DiagnosticTabId {
  if (typeof window === 'undefined') return 'overview';
  const param = new URLSearchParams(window.location.search).get('tool');
  if (param && VALID_TABS.has(param)) return param as DiagnosticTabId;
  return 'overview';
}

function WorkbenchFallback({ label }: { label: string }) {
  return (
    <div className="bg-white border border-[#E2E6EC] rounded-lg px-6 py-20 text-center space-y-2">
      <div className="text-sm font-semibold text-[#0F172A]">正在按需加载 {label}…</div>
      <p className="text-xs text-[#64748B]">已启用分包懒加载，仅在切换节点时下载对应解析器</p>
    </div>
  );
}

interface DiagnosticHubProps {
  onSelectTopic: (topicId: TopicId) => void;
}

export function DiagnosticHub({ onSelectTopic }: DiagnosticHubProps) {
  const [activeTab, setActiveTab] = useState<DiagnosticTabId>(readInitialTab);

  // Pure in-memory drafts across all 11 nodes (never persisted to localStorage!)
  const [springDraft, setSpringDraft] = useState('');
  const [k8sDraft, setK8sDraft] = useState('');
  const [dockerDraft, setDockerDraft] = useState('');
  const [jvmDraft, setJvmDraft] = useState('');
  const [depsDraft, setDepsDraft] = useState('');
  const [timeoutDraft, setTimeoutDraft] = useState<TimeoutChainInput>(
    () => ({ ...TIMEOUT_PRESETS[2].input })
  );
  const [mqDraft, setMqDraft] = useState('');
  const [gcDraft, setGcDraft] = useState('');
  const [jstackDraft, setJstackDraft] = useState('');
  const [ddlDraft, setDdlDraft] = useState('');
  const [explainDraft, setExplainDraft] = useState('');

  // Structured sanitized summaries & cross-node facts reported by each node
  const [summaries, setSummaries] = useState<Record<DiagnosticNodeId, NodeReportSummary>>(
    createInitialNodeSummaries
  );
  const [facts, setFacts] = useState<ExtractedFacts>({});

  useEffect(() => {
    try {
      const url = new URL(window.location.href);
      if (activeTab === 'overview') {
        url.searchParams.delete('tool');
      } else {
        url.searchParams.set('tool', activeTab);
      }
      window.history.replaceState(null, '', url.toString());
    } catch {
      // Ignore history restrictions inside embedded iframes
    }
  }, [activeTab]);

  const updateNode = useCallback(
    <K extends DiagnosticNodeId>(
      nodeId: K,
      summary: NodeReportSummary,
      nodeFacts: ExtractedFacts[K] | null | undefined
    ) => {
      setSummaries((prev) => {
        const cur = prev[nodeId];
        if (
          cur.status === summary.status &&
          cur.headline === summary.headline &&
          cur.counts.critical === summary.counts.critical &&
          cur.counts.warn === summary.counts.warn &&
          cur.counts.info === summary.counts.info &&
          cur.findings.length === summary.findings.length
        ) {
          return prev;
        }
        return { ...prev, [nodeId]: summary };
      });
      setFacts((prev) => {
        const nextVal = nodeFacts ?? undefined;
        if (JSON.stringify(prev[nodeId]) === JSON.stringify(nextVal)) return prev;
        return { ...prev, [nodeId]: nextVal };
      });
    },
    []
  );

  const onSpringReport = useCallback(
    (s: NodeReportSummary, f: SpringFacts | null) => updateNode('spring', s, f),
    [updateNode]
  );
  const onK8sReport = useCallback(
    (s: NodeReportSummary, f: K8sFacts | null) => updateNode('k8s', s, f),
    [updateNode]
  );
  const onTimeoutReport = useCallback(
    (s: NodeReportSummary, f: TimeoutFacts) => updateNode('timeout', s, f),
    [updateNode]
  );
  const onGcReport = useCallback(
    (s: NodeReportSummary, f: GcFacts | null) => updateNode('gc', s, f),
    [updateNode]
  );
  const onDdlReport = useCallback(
    (s: NodeReportSummary, f: DdlFacts | null) => updateNode('ddl', s, f),
    [updateNode]
  );
  const onExplainReport = useCallback(
    (s: NodeReportSummary, f: ExplainFacts | null) => updateNode('explain', s, f),
    [updateNode]
  );
  const onDockerReport = useCallback(
    (s: NodeReportSummary, f: DockerFacts | null) => updateNode('docker', s, f),
    [updateNode]
  );
  const onJvmReport = useCallback(
    (s: NodeReportSummary, f: JvmFacts | null) => updateNode('jvm', s, f),
    [updateNode]
  );
  const onDepsReport = useCallback(
    (s: NodeReportSummary, f: DepsFacts | null) => updateNode('deps', s, f),
    [updateNode]
  );
  const onMqReport = useCallback(
    (s: NodeReportSummary, f: MqFacts | null) => updateNode('mq', s, f),
    [updateNode]
  );
  const onJstackReport = useCallback(
    (s: NodeReportSummary, f: JstackFacts | null) => updateNode('jstack', s, f),
    [updateNode]
  );

  // Immediately analyze all 11 nodes synchronously in-memory when user loads the joint drill pack
  const handleLoadDrillPack = useCallback(() => {
    const pack = getJointDrillPack();
    setSpringDraft(pack.springYaml);
    setK8sDraft(pack.k8sYaml);
    setDockerDraft(pack.dockerfile);
    setJvmDraft(pack.jvmFlags);
    setDepsDraft(pack.depsText);
    setTimeoutDraft(pack.timeoutInput);
    setMqDraft(pack.mqConfig);
    setGcDraft(pack.gcLog);
    setDdlDraft(pack.ddlSql);
    setExplainDraft(pack.explainText);
    setJstackDraft(pack.jstackText);

    const sp = analyzeSpringConfig(pack.springYaml);
    const k8 = analyzeK8sYaml(pack.k8sYaml, {
      springGraceSec: sp.facts?.gracefulTimeoutSec ?? 25,
    });
    const dk = analyzeDockerfile(pack.dockerfile);
    const jv = analyzeJvmFlags(pack.jvmFlags);
    const dp = analyzeDependencies(pack.depsText);
    const to = analyzeTimeoutChain(pack.timeoutInput);
    const mq = analyzeMqConfig(pack.mqConfig);
    const gc = analyzeGcLog(pack.gcLog);
    const dd = analyzeDdl(pack.ddlSql);
    const ex = analyzeExplain(pack.explainText);
    const js = analyzeJstack(pack.jstackText);

    const primaryMem = k8.memoryBudgets[0] ?? null;
    const primarySd = k8.shutdownBudgets[0] ?? null;

    setSummaries({
      spring: buildSpringNodeSummary(sp),
      k8s: {
        nodeId: 'k8s',
        status: k8.counts.critical > 0 || k8.counts.warn > 0 ? 'risk' : 'pass',
        counts: k8.counts,
        passedRuleCount: k8.passedRuleCount,
        totalRuleCount: k8.totalRuleCount,
        headline: `${k8.workloadCount} 工作负载 · 停机 ${primarySd ? `${primarySd.serialTotalSec}/${primarySd.gracePeriodSec}s` : '-'}`,
        findings: k8.findings.map((f) => ({
          ruleId: f.ruleId,
          severity: f.severity,
          group: f.group,
          location: `${f.workloadName} (第 ${f.line} 行)`,
          title: f.title,
        })),
        hasError: false,
      },
      docker: buildDockerNodeSummary(dk),
      jvm: buildJvmNodeSummary(jv),
      deps: buildDepsNodeSummary(dp),
      timeout: buildTimeoutNodeSummary(to),
      mq: buildMqNodeSummary(mq),
      gc: buildGcNodeSummary(gc),
      ddl: buildDdlNodeSummary(dd),
      explain: {
        nodeId: 'explain',
        status: ex.counts.critical > 0 || ex.counts.warn > 0 ? 'risk' : 'pass',
        counts: ex.counts,
        passedRuleCount: ex.passedRuleCount,
        totalRuleCount: ex.totalRuleCount,
        headline: `${ex.rows.length} 步 · 全扫 ${ex.findings.filter((f) => f.ruleId === 'full-table-scan').length} · 覆盖 ${ex.coveringCount}`,
        findings: ex.findings.map((f) => ({
          ruleId: f.ruleId,
          severity: f.severity,
          group: f.group,
          location: f.table,
          title: f.title,
        })),
        hasError: false,
      },
      jstack: {
        nodeId: 'jstack',
        status: js.counts.critical > 0 || js.counts.warn > 0 ? 'risk' : 'pass',
        counts: js.counts,
        passedRuleCount: Math.max(0, 5 - new Set(js.findings.map((f) => f.ruleId)).size),
        totalRuleCount: 5,
        headline: `${js.totalThreads} 线程 · 死锁 ${js.deadlocks.length} · BLOCKED ${js.stateCounts.BLOCKED}`,
        findings: js.findings.map((f) => ({
          ruleId: f.ruleId,
          severity: f.severity,
          group: f.group,
          location: f.group,
          title: f.title,
        })),
        hasError: false,
      },
    });

    setFacts({
      spring: sp.facts ?? undefined,
      k8s: {
        workloadCount: k8.workloadCount,
        terminationGracePeriodSec: primarySd?.gracePeriodSec ?? null,
        preStopSec: primarySd?.preStopSec ?? null,
        memoryLimitMi: primaryMem?.limitMi ?? null,
        estimatedHeapMi: primaryMem?.estimatedHeapMi ?? null,
        replicas: null,
        headroomMi: primaryMem?.headroomMi ?? null,
        willSigkill: primarySd?.willSigkill ?? false,
      },
      docker: dk.facts ?? undefined,
      jvm: jv.facts ?? undefined,
      deps: dp.facts ?? undefined,
      timeout: to.facts,
      mq: mq.facts ?? undefined,
      gc: gc.facts ?? undefined,
      ddl: dd.facts ?? undefined,
      explain: {
        rowCount: ex.rows.length,
        fullScanCount: ex.findings.filter((f) => f.ruleId === 'full-table-scan').length,
        hasJoinBuffer: ex.findings.some((f) => f.ruleId === 'join-buffer'),
        coveringCount: ex.coveringCount,
        tableNames: Array.from(new Set(ex.rows.map((r) => r.table))),
      },
      jstack: {
        totalThreads: js.totalThreads,
        blockedCount: js.stateCounts.BLOCKED,
        runnableCount: js.stateCounts.RUNNABLE,
        deadlockCount: js.deadlocks.length,
        maxWaitersOnSingleLock: js.lockHotspots[0]?.waiters.length ?? 0,
      },
    });
  }, []);

  const handleClearAll = useCallback(() => {
    setSpringDraft('');
    setK8sDraft('');
    setDockerDraft('');
    setJvmDraft('');
    setDepsDraft('');
    setTimeoutDraft({ ...TIMEOUT_PRESETS[2].input });
    setMqDraft('');
    setGcDraft('');
    setJstackDraft('');
    setDdlDraft('');
    setExplainDraft('');
    setSummaries(createInitialNodeSummaries());
    setFacts({});
  }, []);

  const conflicts = useMemo(() => evaluateCrossNodeConflicts(facts), [facts]);
  const report = useMemo(
    () => buildUnifiedPreflightReport(summaries, facts, conflicts),
    [summaries, facts, conflicts]
  );

  const activeMeta = TAB_ITEMS.find((t) => t.id === activeTab) ?? TAB_ITEMS[0];

  return (
    <section
      id="diagnostic-workbench"
      className="max-w-[1360px] mx-auto px-4 sm:px-6 pt-5 sm:pt-7 pb-8 space-y-6"
    >
      {/* Clean Single-Line Scrollable 8-Tab Switcher */}
      <div
        role="tablist"
        aria-label="发布体检清单与诊断节点切换"
        className="flex items-center gap-1.5 border-b border-[#E2E6EC] pb-3 overflow-x-auto subtle-scroll"
      >
        {TAB_ITEMS.map(({ id, label, Icon }) => {
          const active = activeTab === id;
          const nodeStatus =
            id !== 'overview' && DIAGNOSTIC_NODE_ORDER.includes(id)
              ? summaries[id].status
              : null;
          const riskCount =
            id !== 'overview' && DIAGNOSTIC_NODE_ORDER.includes(id)
              ? summaries[id].counts.critical + summaries[id].counts.warn
              : id === 'overview'
                ? conflicts.length
                : 0;
          return (
            <button
              key={id}
              role="tab"
              aria-selected={active}
              type="button"
              onClick={() => setActiveTab(id)}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                active
                  ? 'bg-white border-[#1D4ED8]/40 text-[#1D4ED8] shadow-xs'
                  : 'bg-transparent border-transparent text-[#475569] hover:bg-white/70 hover:text-[#0F172A]'
              }`}
            >
              <Icon className={`w-3.5 h-3.5 shrink-0 ${active ? 'text-[#1D4ED8]' : 'text-[#64748B]'}`} />
              <span>{label}</span>
              {riskCount > 0 && (
                <span
                  className={`font-mono tabular-nums text-[10.5px] ${
                    nodeStatus === 'risk' || id === 'overview' ? 'text-[#B91C1C]' : 'text-[#64748B]'
                  }`}
                >
                  {riskCount}
                </span>
              )}
              {nodeStatus === 'pass' && (
                <span className="font-mono text-[10.5px] text-[#0F766E]">✓</span>
              )}
            </button>
          );
        })}
      </div>

      <Suspense fallback={<WorkbenchFallback label={activeMeta.label} />}>
        {activeTab === 'overview' && (
          <PreflightOverview
            report={report}
            onJumpToNode={(id) => setActiveTab(id)}
            onLoadDrillPack={handleLoadDrillPack}
            onClearAll={handleClearAll}
          />
        )}
        {activeTab === 'spring' && (
          <SpringConfigWorkbench
            onSelectTopic={onSelectTopic}
            value={springDraft}
            onChange={setSpringDraft}
            onReport={onSpringReport}
          />
        )}
        {activeTab === 'k8s' && (
          <K8sDiagnosticWorkbench
            onSelectTopic={onSelectTopic}
            value={k8sDraft}
            onChange={setK8sDraft}
            syncedSpringGraceSec={facts.spring?.gracefulEnabled ? facts.spring.gracefulTimeoutSec : null}
            onReport={onK8sReport}
          />
        )}
        {activeTab === 'docker' && (
          <DockerDiagnosticWorkbench
            onSelectTopic={onSelectTopic}
            value={dockerDraft}
            onChange={setDockerDraft}
            onReport={onDockerReport}
          />
        )}
        {activeTab === 'jvm' && (
          <JvmFlagsWorkbench
            onSelectTopic={onSelectTopic}
            value={jvmDraft}
            onChange={setJvmDraft}
            onReport={onJvmReport}
          />
        )}
        {activeTab === 'deps' && (
          <DepsDiagnosticWorkbench
            onSelectTopic={onSelectTopic}
            value={depsDraft}
            onChange={setDepsDraft}
            onReport={onDepsReport}
          />
        )}
        {activeTab === 'timeout' && (
          <TimeoutBudgetWorkbench
            onSelectTopic={onSelectTopic}
            value={timeoutDraft}
            onChange={setTimeoutDraft}
            syncedSpringFacts={facts.spring ?? null}
            onReport={onTimeoutReport}
          />
        )}
        {activeTab === 'mq' && (
          <MqConfigWorkbench
            onSelectTopic={onSelectTopic}
            value={mqDraft}
            onChange={setMqDraft}
            onReport={onMqReport}
          />
        )}
        {activeTab === 'gc' && (
          <GcLogWorkbench
            onSelectTopic={onSelectTopic}
            value={gcDraft}
            onChange={setGcDraft}
            onReport={onGcReport}
          />
        )}
        {activeTab === 'jstack' && (
          <JstackDiagnosticWorkbench
            onSelectTopic={onSelectTopic}
            value={jstackDraft}
            onChange={setJstackDraft}
            onReport={onJstackReport}
          />
        )}
        {activeTab === 'ddl' && (
          <DdlDiagnosticWorkbench
            onSelectTopic={onSelectTopic}
            value={ddlDraft}
            onChange={setDdlDraft}
            onReport={onDdlReport}
          />
        )}
        {activeTab === 'explain' && (
          <ExplainDiagnosticWorkbench
            onSelectTopic={onSelectTopic}
            value={explainDraft}
            onChange={setExplainDraft}
            onReport={onExplainReport}
          />
        )}
      </Suspense>
    </section>
  );
}
