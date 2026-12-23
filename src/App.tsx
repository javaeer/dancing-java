/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, CheckCircle2, Circle } from 'lucide-react';
import { Header } from './components/Header';
import { CommandSearch } from './components/CommandSearch';
import { HomeHub } from './components/HomeHub';
import { HashMapStage } from './components/HashMapStage';
import { PerturbationLab } from './components/PerturbationLab';
import { ResizeAnimator } from './components/ResizeAnimator';
import { PowerOfTwoProof } from './components/PowerOfTwoProof';
import { EqualityContractLab } from './components/EqualityContractLab';
import { SourceReference } from './components/SourceReference';
import { ConcurrentHashMapLab } from './components/ConcurrentHashMapLab';
import { LinkedHashMapLab } from './components/LinkedHashMapLab';
import { ThreadPoolLab } from './components/ThreadPoolLab';
import { AqsLockLab } from './components/AqsLockLab';
import { SynchronizedLab } from './components/SynchronizedLab';
import { VolatileJmmLab } from './components/VolatileJmmLab';
import { ThreadLocalLab } from './components/ThreadLocalLab';
import { MysqlBPlusLab } from './components/MysqlBPlusLab';
import { RedisInternalsLab } from './components/RedisInternalsLab';
import { JvmGcTriColorLab } from './components/JvmGcTriColorLab';
import { TreeMapRBTreeLab } from './components/TreeMapRBTreeLab';
import { ClassLoaderLab } from './components/ClassLoaderLab';
import { InterviewRoadmap } from './components/InterviewRoadmap';
import { JdInsightsLab } from './components/JdInsightsLab';
import { MysqlMvccLab } from './components/MysqlMvccLab';
import { RedisCacheLab } from './components/RedisCacheLab';
import { SpringIocLab } from './components/SpringIocLab';
import { MqReliabilityLab } from './components/MqReliabilityLab';
import { DistributedTxLab } from './components/DistributedTxLab';
import { MicroserviceGovLab } from './components/MicroserviceGovLab';
import { K8sGracefulLab } from './components/K8sGracefulLab';
import { NettyVirtualThreadLab } from './components/NettyVirtualThreadLab';
import { SpringAiRagLab } from './components/SpringAiRagLab';
import { EsInternalsLab } from './components/EsInternalsLab';
import { DistributedLockLab } from './components/DistributedLockLab';
import { MysqlEngineLab } from './components/MysqlEngineLab';
import { ShardingLab } from './components/ShardingLab';
import { SeckillArchLab } from './components/SeckillArchLab';
import { MultiRegionArchLab } from './components/MultiRegionArchLab';
import { ResilienceLab } from './components/ResilienceLab';
import { ExtensibilityLab } from './components/ExtensibilityLab';
import { ObservabilityLab } from './components/ObservabilityLab';
import { CapacityPlannerLab } from './components/CapacityPlannerLab';
import { PostgresPgVectorLab } from './components/PostgresPgVectorLab';
import { SpringSecurityOAuthLab } from './components/SpringSecurityOAuthLab';
import { TcpHttpTlsLab } from './components/TcpHttpTlsLab';
import { SpringPitfallsLab } from './components/SpringPitfallsLab';
import { McpAgentLab } from './components/McpAgentLab';
import { RealtimeOlapLab } from './components/RealtimeOlapLab';
import { SystemDesignSandboxLab } from './components/SystemDesignSandboxLab';
import { MockInterviewLab } from './components/MockInterviewLab';
import {
  DOMAINS,
  TOPICS,
  TOPIC_MAP,
  getPrevNextTopic,
  isValidTopicId,
  type TopicId,
} from './data/topics';
import { loadProgress, saveProgress, type LearningProgress } from './lib/progress';
import {
  buildPutTrace,
  cloneMapState,
  createEmptyMap,
  createStarterMap,
  findKeysForBucket,
  putImmediate,
  type HashMapState,
  type PutStep,
} from './lib/hashmapSim';

function parseHashRoute(): { topic: TopicId; anchor?: string } {
  if (typeof window === 'undefined') return { topic: 'home' };
  const raw = window.location.hash.replace(/^#\/?/, '').trim();
  if (!raw) return { topic: 'home' };
  const [topicPart, anchorPart] = raw.split('/');
  if (isValidTopicId(topicPart)) {
    return { topic: topicPart, anchor: anchorPart || undefined };
  }
  return { topic: 'home' };
}

export default function App() {
  const [activeTopic, setActiveTopic] = useState<TopicId>(() => parseHashRoute().topic);
  const [searchOpen, setSearchOpen] = useState(false);
  const [progress, setProgress] = useState<LearningProgress>(() => loadProgress());

  // HashMap interactive sandbox state
  const [mapState, setMapState] = useState<HashMapState>(() => createStarterMap());
  const [activeTrace, setActiveTrace] = useState<PutStep[] | null>(null);
  const [traceIndex, setTraceIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [inspectKey, setInspectKey] = useState<string>('java');
  const [resizeSource, setResizeSource] = useState<HashMapState | null>(null);

  const seqRef = useRef(100);
  const pendingFinalRef = useRef<HashMapState | null>(null);

  // Sync progress to localStorage
  useEffect(() => {
    saveProgress(progress);
  }, [progress]);

  // Listen for browser back/forward hash navigation
  useEffect(() => {
    const onHashChange = () => {
      const { topic, anchor } = parseHashRoute();
      setActiveTopic(topic);
      if (anchor) {
        window.setTimeout(() => {
          const el = document.getElementById(anchor);
          if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }, 60);
      } else {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  // Scroll to initial anchor if page loaded with a deep link like #pg/pg-hnsw
  useEffect(() => {
    const initial = parseHashRoute();
    if (initial.anchor) {
      window.setTimeout(() => {
        const el = document.getElementById(initial.anchor!);
        el?.scrollIntoView({ behavior: 'auto', block: 'start' });
      }, 100);
    }
  }, []);

  // Cmd+K / Ctrl+K global search shortcut
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const navigateTopic = useCallback((topic: TopicId, anchor?: string) => {
    setActiveTopic(topic);
    const nextHash = anchor ? `#${topic}/${anchor}` : `#${topic}`;
    if (window.location.hash !== nextHash) {
      window.history.pushState(null, '', nextHash);
    }
    if (TOPIC_MAP[topic]?.domain !== 'overview') {
      setProgress((prev) =>
        prev.lastTopic === topic ? prev : { ...prev, lastTopic: topic }
      );
    }
    if (anchor) {
      window.setTimeout(() => {
        const el = document.getElementById(anchor);
        if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        else window.scrollTo({ top: 0, behavior: 'smooth' });
      }, 60);
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, []);

  const toggleCompleted = useCallback((topicId: TopicId) => {
    setProgress((prev) => {
      const exists = prev.completed.includes(topicId);
      return {
        ...prev,
        completed: exists
          ? prev.completed.filter((id) => id !== topicId)
          : [...prev.completed, topicId],
      };
    });
  }, []);

  const toggleBookmark = useCallback((topicId: TopicId) => {
    setProgress((prev) => {
      const exists = prev.bookmarks.includes(topicId);
      return {
        ...prev,
        bookmarks: exists
          ? prev.bookmarks.filter((id) => id !== topicId)
          : [...prev.bookmarks, topicId],
      };
    });
  }, []);

  const recordQuizAnswer = useCallback((questionId: string, correct: boolean) => {
    setProgress((prev) => {
      if (correct) {
        return {
          ...prev,
          solvedQuestions: prev.solvedQuestions.includes(questionId)
            ? prev.solvedQuestions
            : [...prev.solvedQuestions, questionId],
          wrongQuestions: prev.wrongQuestions.filter((id) => id !== questionId),
        };
      }
      return {
        ...prev,
        wrongQuestions: prev.wrongQuestions.includes(questionId)
          ? prev.wrongQuestions
          : [...prev.wrongQuestions, questionId],
      };
    });
  }, []);

  const clearMistakes = useCallback(() => {
    setProgress((prev) => ({ ...prev, wrongQuestions: [] }));
  }, []);

  // HashMap simulation handlers
  const startPutAnimation = useCallback(
    (baseState: HashMapState, key: string, value: string) => {
      seqRef.current += 1;
      const { steps, finalState } = buildPutTrace(baseState, key, value, seqRef.current);
      pendingFinalRef.current = finalState;
      setInspectKey(key);
      setActiveTrace(steps);
      setTraceIndex(0);
      setIsPlaying(true);
    },
    []
  );

  const handlePut = useCallback(
    (key: string, value: string) => {
      const committedBase = pendingFinalRef.current ?? mapState;
      if (pendingFinalRef.current) setMapState(pendingFinalRef.current);
      startPutAnimation(committedBase, key, value);
    },
    [mapState, startPutAnimation]
  );

  const handleTriggerCollision = useCallback(() => {
    const base = pendingFinalRef.current ?? mapState;
    if (pendingFinalRef.current) setMapState(pendingFinalRef.current);
    const existingKeys = new Set<string>();
    let busiest = base.buckets[0];
    for (const b of base.buckets) {
      b.nodes.forEach((n) => existingKeys.add(n.key));
      if (b.nodes.length > busiest.nodes.length) busiest = b;
    }
    const targetBucket = busiest.nodes.length > 0 ? busiest.index : 2;
    const candidates = findKeysForBucket(targetBucket, base.capacity, 1, existingKeys, 'col');
    const key = candidates[0] || `c${seqRef.current + 1}`;
    startPutAnimation(base, key, '冲突');
  }, [mapState, startPutAnimation]);

  const handleTriggerResize = useCallback(() => {
    let base = pendingFinalRef.current
      ? cloneMapState(pendingFinalRef.current)
      : cloneMapState(mapState);
    const existingKeys = new Set<string>();
    base.buckets.forEach((b) => b.nodes.forEach((n) => existingKeys.add(n.key)));
    let guard = 0;
    while (base.size < base.threshold && guard < 32) {
      const candidate = `e${seqRef.current++}`;
      if (existingKeys.has(candidate)) continue;
      existingKeys.add(candidate);
      base = putImmediate(base, candidate, `v${guard + 1}`, seqRef.current, {
        allowAutoResize: false,
      });
      guard += 1;
    }
    setMapState(base);
    pendingFinalRef.current = null;
    startPutAnimation(base, `grow${seqRef.current + 1}`, '扩容');
  }, [mapState, startPutAnimation]);

  const handleReset = useCallback((capacity = 8, loadFactor = 0.75) => {
    setIsPlaying(false);
    setActiveTrace(null);
    setTraceIndex(0);
    pendingFinalRef.current = null;
    if (capacity === 8 && loadFactor === 0.75) {
      setMapState(createStarterMap());
    } else {
      let next = createEmptyMap(capacity, loadFactor);
      const seedCount = Math.min(3, Math.max(1, Math.floor(capacity * 0.4)));
      const used = new Set<string>();
      for (let i = 0; i < seedCount; i++) {
        const k = findKeysForBucket(i % capacity, capacity, 1, used, 'init')[0];
        if (!k) continue;
        used.add(k);
        next = putImmediate(next, k, String(i + 1), i + 1, { allowAutoResize: false });
      }
      setMapState(next);
    }
  }, []);

  const handleChangeLoadFactor = useCallback((lf: number) => {
    setIsPlaying(false);
    setActiveTrace(null);
    pendingFinalRef.current = null;
    setMapState((prev) => ({
      ...prev,
      loadFactor: lf,
      threshold: Math.floor(prev.capacity * lf),
    }));
  }, []);

  useEffect(() => {
    if (!isPlaying || !activeTrace) return;
    const timer = window.setInterval(() => {
      setTraceIndex((prev) => {
        if (prev >= activeTrace.length - 1) {
          setIsPlaying(false);
          if (pendingFinalRef.current) {
            setMapState(pendingFinalRef.current);
            pendingFinalRef.current = null;
          }
          return prev;
        }
        return prev + 1;
      });
    }, 1150);
    return () => window.clearInterval(timer);
  }, [isPlaying, activeTrace]);

  const activeMeta = TOPIC_MAP[activeTopic];
  const activeDomain = activeMeta?.domain ?? 'overview';
  const domainTopics = TOPICS.filter((t) => t.domain === activeDomain);
  const { prev, next } = getPrevNextTopic(activeTopic);
  const isCompleted = progress.completed.includes(activeTopic);
  const isBookmarked = progress.bookmarks.includes(activeTopic);

  return (
    <div id="top" className="min-h-screen bg-[#F7F8FA] text-[#0F172A] flex flex-col">
      <Header
        activeTopic={activeTopic}
        onSelectTopic={navigateTopic}
        onOpenSearch={() => setSearchOpen(true)}
        completed={progress.completed}
        bookmarks={progress.bookmarks}
        isBookmarked={isBookmarked}
        onToggleBookmark={() => toggleBookmark(activeTopic)}
      />

      <CommandSearch
        open={searchOpen}
        onClose={() => setSearchOpen(false)}
        onSelect={(tid) => navigateTopic(tid)}
        completed={progress.completed}
      />

      {/* Secondary Sub-Topic Strip (visible when inside a domain with multiple topics) */}
      <div className="bg-white border-b border-[#E2E6EC]">
        <div className="max-w-[1360px] mx-auto px-4 sm:px-6 py-2 flex items-center gap-1.5 overflow-x-auto subtle-scroll" role="tablist" aria-label="当前域专题切换">
          {domainTopics.map((topic) => {
            const active = activeTopic === topic.id;
            const done = progress.completed.includes(topic.id);
            return (
              <button
                key={topic.id}
                role="tab"
                type="button"
                aria-selected={active}
                onClick={() => navigateTopic(topic.id)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md cursor-pointer whitespace-nowrap inline-flex items-center gap-1.5 transition-colors ${
                  active
                    ? 'bg-[#EFF6FF] text-[#1D4ED8]'
                    : 'text-[#475569] hover:text-[#0F172A] hover:bg-[#F8FAFC]'
                }`}
              >
                <span>{topic.label}</span>
                {done && <CheckCircle2 className="w-3 h-3 text-[#0F766E]" />}
              </button>
            );
          })}
        </div>
      </div>

      {/* Topic Utility Bar (Anchors + Mark Done) for Study Topics */}
      {activeMeta && activeMeta.domain !== 'overview' && (
        <div className="bg-[#F7F8FA] border-b border-[#E2E6EC]/80">
          <div className="max-w-[1320px] mx-auto px-4 sm:px-6 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-3 overflow-x-auto subtle-scroll min-w-0">
              <span className="font-mono text-[11px] text-[#64748B] shrink-0">
                ~{activeMeta.readMinutes} min · {activeMeta.depth === 'flagship' ? '旗舰深挖' : '标准实验'}
              </span>
              {activeMeta.anchors.length > 0 && (
                <div className="flex items-center gap-3 shrink-0">
                  {activeMeta.anchors.map((a) => (
                    <button
                      key={a.href}
                      type="button"
                      onClick={() => {
                        const target = document.getElementById(a.href.slice(1));
                        target?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                      }}
                      className="text-[#475569] hover:text-[#1D4ED8] font-medium cursor-pointer whitespace-nowrap"
                    >
                      {a.label}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => toggleCompleted(activeTopic)}
              className={`px-3 py-1 rounded-md border text-[11px] font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors shrink-0 ${
                isCompleted
                  ? 'border-[#99F6E4] bg-[#F0FDFA] text-[#0F766E]'
                  : 'border-[#E2E6EC] bg-white text-[#475569] hover:text-[#0F172A]'
              }`}
            >
              {isCompleted ? <CheckCircle2 className="w-3.5 h-3.5" /> : <Circle className="w-3.5 h-3.5" />}
              {isCompleted ? '已完成学习' : '标记为已学'}
            </button>
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1">
        {activeTopic === 'home' && (
          <HomeHub
            onSelectTopic={navigateTopic}
            onOpenSearch={() => setSearchOpen(true)}
            completed={progress.completed}
            bookmarks={progress.bookmarks}
            lastTopic={progress.lastTopic}
          />
        )}

        {activeTopic === 'roadmap' && (
          <InterviewRoadmap onNavigateTopic={navigateTopic} completed={progress.completed} />
        )}

        {activeTopic === 'jd' && <JdInsightsLab onNavigateTopic={navigateTopic} />}

        {activeTopic === 'quiz' && (
          <MockInterviewLab
            onNavigateTopic={(tid) => navigateTopic(tid)}
            wrongQuestions={progress.wrongQuestions}
            solvedQuestions={progress.solvedQuestions}
            onRecordAnswer={recordQuizAnswer}
            onClearMistakes={clearMistakes}
          />
        )}

        {activeTopic === 'hashmap' && (
          <>
            <HashMapStage
              mapState={mapState}
              activeTrace={activeTrace}
              traceIndex={traceIndex}
              isPlaying={isPlaying}
              onPut={handlePut}
              onTriggerCollision={handleTriggerCollision}
              onTriggerResize={handleTriggerResize}
              onReset={handleReset}
              onChangeLoadFactor={handleChangeLoadFactor}
              onStepPrev={() => {
                setIsPlaying(false);
                setTraceIndex((i) => Math.max(0, i - 1));
              }}
              onStepNext={() => {
                if (!activeTrace) return;
                setIsPlaying(false);
                setTraceIndex((i) => {
                  const n = Math.min(activeTrace.length - 1, i + 1);
                  if (n === activeTrace.length - 1 && pendingFinalRef.current) {
                    setMapState(pendingFinalRef.current);
                    pendingFinalRef.current = null;
                  }
                  return n;
                });
              }}
              onTogglePlay={() => {
                if (!activeTrace) return;
                if (traceIndex >= activeTrace.length - 1) {
                  setTraceIndex(0);
                  setIsPlaying(true);
                } else {
                  setIsPlaying((p) => !p);
                }
              }}
              onSkipToEnd={() => {
                if (!activeTrace) return;
                setIsPlaying(false);
                setTraceIndex(activeTrace.length - 1);
                if (pendingFinalRef.current) {
                  setMapState(pendingFinalRef.current);
                  pendingFinalRef.current = null;
                }
              }}
              onSendToResize={() => {
                const current = pendingFinalRef.current ?? mapState;
                setResizeSource(cloneMapState(current));
                document.getElementById('resize')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
              }}
              onSelectInspectKey={setInspectKey}
            />
            <PerturbationLab externalKey={inspectKey} />
            <ResizeAnimator sourceMap={resizeSource} />
            <PowerOfTwoProof />
            <EqualityContractLab />
            <SourceReference />
          </>
        )}

        {activeTopic === 'concurrent' && <ConcurrentHashMapLab />}
        {activeTopic === 'linked' && <LinkedHashMapLab />}
        {activeTopic === 'treemap' && <TreeMapRBTreeLab />}
        {activeTopic === 'threadpool' && <ThreadPoolLab />}
        {activeTopic === 'aqs' && <AqsLockLab />}
        {activeTopic === 'sync' && <SynchronizedLab />}
        {activeTopic === 'volatile' && <VolatileJmmLab />}
        {activeTopic === 'threadlocal' && <ThreadLocalLab />}
        {activeTopic === 'classloader' && <ClassLoaderLab />}
        {activeTopic === 'jvm' && <JvmGcTriColorLab />}
        {activeTopic === 'tcp' && <TcpHttpTlsLab />}

        {activeTopic === 'mysql' && <MysqlBPlusLab />}
        {activeTopic === 'mvcc' && <MysqlMvccLab />}
        {activeTopic === 'mysqlengine' && <MysqlEngineLab />}
        {activeTopic === 'postgres' && <PostgresPgVectorLab />}
        {activeTopic === 'sharding' && <ShardingLab />}
        {activeTopic === 'redis' && <RedisInternalsLab />}
        {activeTopic === 'rediscache' && <RedisCacheLab />}
        {activeTopic === 'es' && <EsInternalsLab />}
        {activeTopic === 'mq' && <MqReliabilityLab />}
        {activeTopic === 'olap' && <RealtimeOlapLab />}

        {activeTopic === 'spring' && <SpringIocLab />}
        {activeTopic === 'springpitfalls' && <SpringPitfallsLab />}
        {activeTopic === 'security' && <SpringSecurityOAuthLab />}
        {activeTopic === 'gov' && <MicroserviceGovLab />}
        {activeTopic === 'distlock' && <DistributedLockLab />}
        {activeTopic === 'disttx' && <DistributedTxLab />}
        {activeTopic === 'ext' && <ExtensibilityLab />}

        {activeTopic === 'seckill' && <SeckillArchLab />}
        {activeTopic === 'multiregion' && <MultiRegionArchLab />}
        {activeTopic === 'resilience' && <ResilienceLab />}
        {activeTopic === 'sysdesign' && <SystemDesignSandboxLab />}
        {activeTopic === 'obs' && <ObservabilityLab />}
        {activeTopic === 'capacity' && <CapacityPlannerLab />}

        {activeTopic === 'k8s' && <K8sGracefulLab />}
        {activeTopic === 'netty' && <NettyVirtualThreadLab />}
        {activeTopic === 'ai' && <SpringAiRagLab />}
        {activeTopic === 'mcp' && <McpAgentLab />}

        {/* Prev / Next Topic Continuous Reading Bar */}
        {activeMeta && activeMeta.domain !== 'overview' && (
          <div className="max-w-[1320px] mx-auto px-4 sm:px-6 pb-12">
            <div className="pt-8 border-t border-[#E2E6EC] grid grid-cols-1 sm:grid-cols-2 gap-3">
              {prev ? (
                <button
                  type="button"
                  onClick={() => navigateTopic(prev.id)}
                  className="text-left p-4 bg-white border border-[#E2E6EC] hover:border-[#1D4ED8]/50 rounded-xl cursor-pointer transition-colors group"
                >
                  <div className="text-[11px] font-mono text-[#64748B] inline-flex items-center gap-1">
                    <ArrowLeft className="w-3.5 h-3.5" />
                    上一专题
                  </div>
                  <div className="mt-1 text-sm font-bold text-[#0F172A] group-hover:text-[#1D4ED8]">
                    {prev.label}
                  </div>
                </button>
              ) : (
                <div />
              )}

              {next && (
                <button
                  type="button"
                  onClick={() => navigateTopic(next.id)}
                  className="text-left sm:text-right p-4 bg-white border border-[#E2E6EC] hover:border-[#1D4ED8]/50 rounded-xl cursor-pointer transition-colors group"
                >
                  <div className="text-[11px] font-mono text-[#64748B] inline-flex items-center justify-end gap-1">
                    下一专题
                    <ArrowRight className="w-3.5 h-3.5" />
                  </div>
                  <div className="mt-1 text-sm font-bold text-[#0F172A] group-hover:text-[#1D4ED8]">
                    {next.label}
                  </div>
                </button>
              )}
            </div>
          </div>
        )}
      </main>

      {/* Clean 6-Domain Grouped Footer */}
      <footer className="border-t border-[#E2E6EC] bg-white">
        <div className="max-w-[1360px] mx-auto px-4 sm:px-6 py-10 space-y-8">
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-6 text-xs">
            {DOMAINS.map((dom) => (
              <div key={dom.id} className="space-y-2.5">
                <div className="font-bold text-[#0F172A]">{dom.shortLabel}</div>
                <ul className="space-y-1.5 text-[#64748B]">
                  {TOPICS.filter((t) => t.domain === dom.id).map((topic) => (
                    <li key={topic.id}>
                      <button
                        type="button"
                        onClick={() => navigateTopic(topic.id)}
                        className={`text-left cursor-pointer hover:text-[#1D4ED8] transition-colors ${
                          activeTopic === topic.id ? 'text-[#1D4ED8] font-semibold' : ''
                        }`}
                      >
                        {topic.label}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>

          <div className="pt-6 border-t border-[#F1F5F9] flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-[#64748B]">
            <span>Dancing Java · Java 后端核心原理、中间件与架构交互图解</span>
            <span className="font-mono">Apache-2.0 · 纯前端本地运行 · 无需后端与 API Key</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
