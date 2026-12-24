/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Suspense, lazy, useEffect, useState } from 'react';
import { Activity, Database, ServerCog } from 'lucide-react';
import type { TopicId } from '../data/topics';

export type DiagnosticToolId = 'k8s' | 'explain' | 'jstack';

const K8sDiagnosticWorkbench = lazy(() =>
  import('./K8sDiagnosticWorkbench').then((m) => ({ default: m.K8sDiagnosticWorkbench }))
);
const ExplainDiagnosticWorkbench = lazy(() =>
  import('./ExplainDiagnosticWorkbench').then((m) => ({ default: m.ExplainDiagnosticWorkbench }))
);
const JstackDiagnosticWorkbench = lazy(() =>
  import('./JstackDiagnosticWorkbench').then((m) => ({ default: m.JstackDiagnosticWorkbench }))
);

const TOOL_TABS: Array<{
  id: DiagnosticToolId;
  label: string;
  sublabel: string;
  Icon: typeof ServerCog;
}> = [
  { id: 'k8s', label: 'K8s / JVM / Spring 体检', sublabel: '14 条规则 · Diff 补丁', Icon: ServerCog },
  { id: 'explain', label: 'MySQL EXPLAIN 诊断', sublabel: '表格 / TSV / JSON', Icon: Database },
  { id: 'jstack', label: 'jstack 线程栈分析', sublabel: '死锁环 · 锁热点', Icon: Activity },
];

function readInitialTool(): DiagnosticToolId {
  if (typeof window === 'undefined') return 'k8s';
  const param = new URLSearchParams(window.location.search).get('tool');
  if (param === 'explain' || param === 'jstack' || param === 'k8s') return param;
  return 'k8s';
}

function WorkbenchFallback({ label }: { label: string }) {
  return (
    <div className="bg-white border border-[#E2E6EC] rounded-lg px-6 py-20 text-center space-y-2">
      <div className="text-sm font-semibold text-[#0F172A]">正在按需加载 {label}…</div>
      <p className="text-xs text-[#64748B]">已启用分包懒加载，仅在切换工具时下载对应解析器</p>
    </div>
  );
}

interface DiagnosticHubProps {
  onSelectTopic: (topicId: TopicId) => void;
}

export function DiagnosticHub({ onSelectTopic }: DiagnosticHubProps) {
  const [activeTool, setActiveTool] = useState<DiagnosticToolId>(readInitialTool);

  useEffect(() => {
    try {
      const url = new URL(window.location.href);
      if (activeTool === 'k8s') {
        url.searchParams.delete('tool');
      } else {
        url.searchParams.set('tool', activeTool);
      }
      window.history.replaceState(null, '', url.toString());
    } catch {
      // Ignore history API restrictions in embedded sandboxes
    }
  }, [activeTool]);

  const activeMeta = TOOL_TABS.find((t) => t.id === activeTool) ?? TOOL_TABS[0];

  return (
    <section
      id="diagnostic-workbench"
      className="max-w-[1360px] mx-auto px-4 sm:px-6 pt-5 sm:pt-7 pb-8 space-y-6"
    >
      {/* Unified 3-Tool Segmented Switcher */}
      <div
        role="tablist"
        aria-label="纯前端工程诊断工具切换"
        className="flex flex-wrap items-center gap-2 border-b border-[#E2E6EC] pb-3"
      >
        {TOOL_TABS.map(({ id, label, sublabel, Icon }) => {
          const active = activeTool === id;
          return (
            <button
              key={id}
              role="tab"
              aria-selected={active}
              type="button"
              onClick={() => setActiveTool(id)}
              className={`inline-flex items-center gap-2.5 px-3.5 py-2 rounded-lg border text-left cursor-pointer transition-colors ${
                active
                  ? 'bg-white border-[#1D4ED8]/40 text-[#0F172A] shadow-xs'
                  : 'bg-transparent border-transparent text-[#475569] hover:bg-white/70 hover:text-[#0F172A]'
              }`}
            >
              <Icon
                className={`w-4 h-4 shrink-0 ${active ? 'text-[#1D4ED8]' : 'text-[#64748B]'}`}
              />
              <div className="leading-tight">
                <div className="text-xs font-bold whitespace-nowrap">{label}</div>
                <div className="text-[10.5px] text-[#64748B] whitespace-nowrap mt-0.5">{sublabel}</div>
              </div>
            </button>
          );
        })}
      </div>

      <Suspense fallback={<WorkbenchFallback label={activeMeta.label} />}>
        {activeTool === 'k8s' && <K8sDiagnosticWorkbench onSelectTopic={onSelectTopic} />}
        {activeTool === 'explain' && <ExplainDiagnosticWorkbench onSelectTopic={onSelectTopic} />}
        {activeTool === 'jstack' && <JstackDiagnosticWorkbench onSelectTopic={onSelectTopic} />}
      </Suspense>
    </section>
  );
}
