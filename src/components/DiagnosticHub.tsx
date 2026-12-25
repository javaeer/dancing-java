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
  FileCode2,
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
import { detectNodeForFile } from '../lib/fileAutoRouter';
import { adaptExplainResult, adaptJstackResult, adaptK8sResult } from '../lib/nodeReportAdapters';
import {
  buildUnifiedPreflightReport,
  createInitialNodeSummaries,
  evaluateCrossNodeConflicts,
} from '../lib/preflightEngine';
import {
  DIAGNOSTIC_NODE_META,
  DIAGNOSTIC_NODE_ORDER,
  type DdlFacts,
  type DepsFacts,
  type DiagnosticNodeId,
  type DiagnosticTabId,
  type DockerFacts,
  type ExplainFacts,
  type ExtractedFacts,
  type GcFacts,
  type JavaCodeFacts,
  type JstackFacts,
  type JvmFacts,
  type K8sFacts,
  type MqFacts,
  type NodeLifecycleStage,
  type NodeReportSummary,
  type SpringFacts,
  type TimeoutFacts,
} from '../lib/preflightTypes';
import type { TimeoutChainInput } from '../lib/timeoutBudgetAnalyzer';
import type { AutoRouteSummaryItem } from './PreflightOverview';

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
const JavaCodeWorkbench = lazy(() =>
  import('./JavaCodeWorkbench').then((m) => ({ default: m.JavaCodeWorkbench }))
);

const DEFAULT_TIMEOUT_INPUT: TimeoutChainInput = {
  upstreamTimeoutMs: 5000,
  gatewayTimeoutMs: 4000,
  gatewayRetries: 1,
  serviceReadTimeoutMs: 2500,
  serviceRetries: 1,
  jdbcSocketTimeoutMs: 1800,
  dbAcquireTimeoutMs: 1000,
  downstreamRetries: 0,
};

const TAB_ITEMS: Array<{
  id: DiagnosticTabId;
  label: string;
  stage?: NodeLifecycleStage;
  Icon: typeof ServerCog;
}> = [
  { id: 'overview', label: '发布总览', Icon: LayoutDashboard },
  { id: 'spring', label: 'Spring 配置', stage: '配置与容器', Icon: SlidersHorizontal },
  { id: 'k8s', label: 'K8s / JVM', stage: '配置与容器', Icon: ServerCog },
  { id: 'docker', label: 'Dockerfile', stage: '配置与容器', Icon: Box },
  { id: 'jvm', label: 'JVM 参数', stage: '配置与容器', Icon: Terminal },
  { id: 'deps', label: '依赖体检', stage: '配置与容器', Icon: PackageSearch },
  { id: 'timeout', label: '超时预算', stage: '流量与消息', Icon: Gauge },
  { id: 'mq', label: 'MQ 配置', stage: '流量与消息', Icon: MessageSquareWarning },
  { id: 'gc', label: 'GC 日志', stage: '运行时与GC', Icon: ClipboardCheck },
  { id: 'jstack', label: 'jstack', stage: '运行时与GC', Icon: Activity },
  { id: 'ddl', label: 'MySQL DDL', stage: '数据存储', Icon: Table2 },
  { id: 'explain', label: 'EXPLAIN', stage: '数据存储', Icon: Database },
  { id: 'java', label: 'Java 源码', stage: '运行时与GC', Icon: FileCode2 },
];

const STAGE_FILTERS: Array<'all' | 'active' | NodeLifecycleStage> = [
  'all',
  'active',
  '配置与容器',
  '流量与消息',
  '运行时与GC',
  '数据存储',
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
  const [stageFilter, setStageFilter] = useState<'all' | 'active' | NodeLifecycleStage>('all');

  // Pure in-memory drafts across all 11 nodes (never persisted to localStorage!)
  const [springDraft, setSpringDraft] = useState('');
  const [k8sDraft, setK8sDraft] = useState('');
  const [dockerDraft, setDockerDraft] = useState('');
  const [jvmDraft, setJvmDraft] = useState('');
  const [depsDraft, setDepsDraft] = useState('');
  const [timeoutDraft, setTimeoutDraft] = useState<TimeoutChainInput>(() => ({ ...DEFAULT_TIMEOUT_INPUT }));
  const [mqDraft, setMqDraft] = useState('');
  const [gcDraft, setGcDraft] = useState('');
  const [jstackDraft, setJstackDraft] = useState('');
  const [ddlDraft, setDdlDraft] = useState('');
  const [explainDraft, setExplainDraft] = useState('');
  const [javaDraft, setJavaDraft] = useState('');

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
  const onTimeoutReport = useCallback(
    (s: NodeReportSummary, f: TimeoutFacts) => updateNode('timeout', s, f),
    [updateNode]
  );
  const onMqReport = useCallback(
    (s: NodeReportSummary, f: MqFacts | null) => updateNode('mq', s, f),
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
  const onJstackReport = useCallback(
    (s: NodeReportSummary, f: JstackFacts | null) => updateNode('jstack', s, f),
    [updateNode]
  );
  const onJavaReport = useCallback(
    (s: NodeReportSummary, f: JavaCodeFacts | null) => updateNode('java', s, f),
    [updateNode]
  );

  // Dynamically load all 12 analyzers ONLY when the user triggers the joint drill pack
  const handleLoadDrillPack = useCallback(async () => {
    const [
      { getJointDrillPack },
      { analyzeSpringConfig, buildSpringNodeSummary },
      { analyzeK8sYaml },
      { analyzeDockerfile, buildDockerNodeSummary },
      { analyzeJvmFlags, buildJvmNodeSummary },
      { analyzeDependencies, buildDepsNodeSummary },
      { analyzeTimeoutChain, buildTimeoutNodeSummary },
      { analyzeMqConfig, buildMqNodeSummary },
      { analyzeGcLog, buildGcNodeSummary },
      { analyzeDdl, buildDdlNodeSummary },
      { analyzeExplain },
      { analyzeJstack },
      { analyzeJavaCode, buildJavaNodeSummary },
    ] = await Promise.all([
      import('../lib/preflightDrillPack'),
      import('../lib/springConfigAnalyzer'),
      import('../lib/k8sAnalyzer'),
      import('../lib/dockerAnalyzer'),
      import('../lib/jvmFlagsAnalyzer'),
      import('../lib/depsAnalyzer'),
      import('../lib/timeoutBudgetAnalyzer'),
      import('../lib/mqConfigAnalyzer'),
      import('../lib/gcLogAnalyzer'),
      import('../lib/ddlAnalyzer'),
      import('../lib/explainAnalyzer'),
      import('../lib/jstackAnalyzer'),
      import('../lib/javaCodeAnalyzer'),
    ]);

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
    setJavaDraft(pack.javaSource);

    const sp = analyzeSpringConfig(pack.springYaml);
    const k8 = adaptK8sResult(
      analyzeK8sYaml(pack.k8sYaml, { springGraceSec: sp.facts?.gracefulTimeoutSec ?? 25 })
    );
    const dk = analyzeDockerfile(pack.dockerfile);
    const jv = analyzeJvmFlags(pack.jvmFlags);
    const dp = analyzeDependencies(pack.depsText);
    const to = analyzeTimeoutChain(pack.timeoutInput);
    const mq = analyzeMqConfig(pack.mqConfig);
    const gc = analyzeGcLog(pack.gcLog);
    const dd = analyzeDdl(pack.ddlSql);
    const ex = adaptExplainResult(analyzeExplain(pack.explainText));
    const js = adaptJstackResult(analyzeJstack(pack.jstackText));
    const jvCode = analyzeJavaCode(pack.javaSource);

    setSummaries({
      spring: buildSpringNodeSummary(sp),
      k8s: k8.summary,
      docker: buildDockerNodeSummary(dk),
      jvm: buildJvmNodeSummary(jv),
      deps: buildDepsNodeSummary(dp),
      timeout: buildTimeoutNodeSummary(to),
      mq: buildMqNodeSummary(mq),
      gc: buildGcNodeSummary(gc),
      ddl: buildDdlNodeSummary(dd),
      explain: ex.summary,
      jstack: js.summary,
      java: buildJavaNodeSummary(jvCode),
    });

    setFacts({
      spring: sp.facts ?? undefined,
      k8s: k8.facts ?? undefined,
      docker: dk.facts ?? undefined,
      jvm: jv.facts ?? undefined,
      deps: dp.facts ?? undefined,
      timeout: to.facts,
      mq: mq.facts ?? undefined,
      gc: gc.facts ?? undefined,
      ddl: dd.facts ?? undefined,
      explain: ex.facts ?? undefined,
      jstack: js.facts ?? undefined,
      java: jvCode.facts ?? undefined,
    });
  }, []);

  // Smart multi-file drag-and-drop auto-router: parses each matched file on demand in memory
  const handleAutoRouteFiles = useCallback(
    async (files: Array<{ name: string; content: string }>): Promise<AutoRouteSummaryItem[]> => {
      const results: AutoRouteSummaryItem[] = [];
      let latestSpringGrace = facts.spring?.gracefulEnabled ? facts.spring.gracefulTimeoutSec : null;

      for (const file of files) {
        if (!file.content.trim()) {
          results.push({ fileName: file.name, nodeId: null, reason: '文件为空或超过 1MB 上限' });
          continue;
        }
        const match = detectNodeForFile(file.name, file.content);
        if (!match) {
          results.push({ fileName: file.name, nodeId: null, reason: '未匹配到已知文件类型' });
          continue;
        }

        const { nodeId, reason } = match;
        results.push({ fileName: file.name, nodeId, reason });

        if (nodeId === 'spring') {
          setSpringDraft(file.content);
          const { analyzeSpringConfig, buildSpringNodeSummary } = await import('../lib/springConfigAnalyzer');
          const sp = analyzeSpringConfig(file.content);
          if (sp.facts?.gracefulEnabled) latestSpringGrace = sp.facts.gracefulTimeoutSec;
          updateNode('spring', buildSpringNodeSummary(sp), sp.facts);
        } else if (nodeId === 'k8s') {
          setK8sDraft(file.content);
          const { analyzeK8sYaml } = await import('../lib/k8sAnalyzer');
          const adapted = adaptK8sResult(
            analyzeK8sYaml(file.content, { springGraceSec: latestSpringGrace ?? 25 })
          );
          updateNode('k8s', adapted.summary, adapted.facts);
        } else if (nodeId === 'docker') {
          setDockerDraft(file.content);
          const { analyzeDockerfile, buildDockerNodeSummary } = await import('../lib/dockerAnalyzer');
          const dk = analyzeDockerfile(file.content);
          updateNode('docker', buildDockerNodeSummary(dk), dk.facts);
        } else if (nodeId === 'jvm') {
          setJvmDraft(file.content);
          const { analyzeJvmFlags, buildJvmNodeSummary } = await import('../lib/jvmFlagsAnalyzer');
          const jv = analyzeJvmFlags(file.content);
          updateNode('jvm', buildJvmNodeSummary(jv), jv.facts);
        } else if (nodeId === 'deps') {
          setDepsDraft(file.content);
          const { analyzeDependencies, buildDepsNodeSummary } = await import('../lib/depsAnalyzer');
          const dp = analyzeDependencies(file.content);
          updateNode('deps', buildDepsNodeSummary(dp), dp.facts);
        } else if (nodeId === 'timeout') {
          try {
            const parsed = JSON.parse(file.content) as TimeoutChainInput;
            setTimeoutDraft(parsed);
            const { analyzeTimeoutChain, buildTimeoutNodeSummary } = await import('../lib/timeoutBudgetAnalyzer');
            const to = analyzeTimeoutChain(parsed);
            updateNode('timeout', buildTimeoutNodeSummary(to), to.facts);
          } catch {
            results[results.length - 1] = { fileName: file.name, nodeId: null, reason: 'JSON 解析失败' };
          }
        } else if (nodeId === 'mq') {
          setMqDraft(file.content);
          const { analyzeMqConfig, buildMqNodeSummary } = await import('../lib/mqConfigAnalyzer');
          const mq = analyzeMqConfig(file.content);
          updateNode('mq', buildMqNodeSummary(mq), mq.facts);
        } else if (nodeId === 'gc') {
          setGcDraft(file.content);
          const { analyzeGcLog, buildGcNodeSummary } = await import('../lib/gcLogAnalyzer');
          const gc = analyzeGcLog(file.content);
          updateNode('gc', buildGcNodeSummary(gc), gc.facts);
        } else if (nodeId === 'jstack') {
          setJstackDraft(file.content);
          const { analyzeJstack } = await import('../lib/jstackAnalyzer');
          const adapted = adaptJstackResult(analyzeJstack(file.content));
          updateNode('jstack', adapted.summary, adapted.facts);
        } else if (nodeId === 'ddl') {
          setDdlDraft(file.content);
          const { analyzeDdl, buildDdlNodeSummary } = await import('../lib/ddlAnalyzer');
          const dd = analyzeDdl(file.content);
          updateNode('ddl', buildDdlNodeSummary(dd), dd.facts);
        } else if (nodeId === 'explain') {
          setExplainDraft(file.content);
          const { analyzeExplain } = await import('../lib/explainAnalyzer');
          const adapted = adaptExplainResult(analyzeExplain(file.content));
          updateNode('explain', adapted.summary, adapted.facts);
        } else if (nodeId === 'java') {
          setJavaDraft(file.content);
          const { analyzeJavaCode, buildJavaNodeSummary } = await import('../lib/javaCodeAnalyzer');
          const jvCode = analyzeJavaCode(file.content);
          updateNode('java', buildJavaNodeSummary(jvCode), jvCode.facts);
        }
      }

      return results;
    },
    [facts.spring, updateNode]
  );

  const handleClearAll = useCallback(() => {
    setSpringDraft('');
    setK8sDraft('');
    setDockerDraft('');
    setJvmDraft('');
    setDepsDraft('');
    setTimeoutDraft({ ...DEFAULT_TIMEOUT_INPUT });
    setMqDraft('');
    setGcDraft('');
    setJstackDraft('');
    setDdlDraft('');
    setExplainDraft('');
    setJavaDraft('');
    setSummaries(createInitialNodeSummaries());
    setFacts({});
    setStageFilter('all');
  }, []);

  const conflicts = useMemo(() => evaluateCrossNodeConflicts(facts), [facts]);
  const report = useMemo(
    () => buildUnifiedPreflightReport(summaries, facts, conflicts),
    [summaries, facts, conflicts]
  );

  const visibleTabs = useMemo(() => {
    return TAB_ITEMS.filter((item) => {
      if (item.id === 'overview' || item.id === activeTab) return true;
      if (stageFilter === 'all') return true;
      if (stageFilter === 'active') return summaries[item.id].status !== 'idle';
      return DIAGNOSTIC_NODE_META[item.id].stage === stageFilter;
    });
  }, [stageFilter, summaries, activeTab]);

  const activeMeta = TAB_ITEMS.find((t) => t.id === activeTab) ?? TAB_ITEMS[0];

  return (
    <section
      id="diagnostic-workbench"
      className="max-w-[1360px] mx-auto px-4 sm:px-6 pt-5 sm:pt-7 pb-8 space-y-5"
    >
      {/* Stage Quick Filter + Clean Single-Line Scrollable 12-Tab Switcher */}
      <div className="space-y-2.5 border-b border-[#E2E6EC] pb-3 print:hidden">
        <div className="flex items-center gap-1.5 overflow-x-auto subtle-scroll text-[11px]">
          <span className="text-[#64748B] shrink-0 mr-1">分组视图：</span>
          {STAGE_FILTERS.map((sf) => {
            const selected = stageFilter === sf;
            const label =
              sf === 'all'
                ? '全部节点 (12)'
                : sf === 'active'
                  ? `已载入 (${report.checkedNodeCount})`
                  : sf;
            return (
              <button
                key={sf}
                type="button"
                onClick={() => setStageFilter(sf)}
                className={`px-2 py-1 rounded whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  selected
                    ? 'bg-[#E2E8F0] text-[#0F172A] font-semibold'
                    : 'text-[#64748B] hover:text-[#0F172A]'
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>

        <div
          role="tablist"
          aria-label="发布体检清单与诊断节点切换"
          className="flex items-center gap-1.5 overflow-x-auto subtle-scroll"
        >
          {visibleTabs.map(({ id, label, Icon }) => {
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
      </div>

      <Suspense fallback={<WorkbenchFallback label={activeMeta.label} />}>
        {activeTab === 'overview' && (
          <PreflightOverview
            report={report}
            onJumpToNode={(id) => setActiveTab(id)}
            onLoadDrillPack={handleLoadDrillPack}
            onAutoRouteFiles={handleAutoRouteFiles}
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
        {activeTab === 'java' && (
          <JavaCodeWorkbench
            input={javaDraft}
            onInputChange={setJavaDraft}
            onReportUpdate={onJavaReport}
            onSelectTopic={onSelectTopic}
          />
        )}
      </Suspense>
    </section>
  );
}
