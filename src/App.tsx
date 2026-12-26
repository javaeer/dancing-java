/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, CheckCircle2, Circle } from 'lucide-react';
import { Header } from './components/Header';
import { CommandSearch } from './components/CommandSearch';
import { HomeHub } from './components/HomeHub';
import { FloatingTopicToc, ReadingProgressBar } from './components/ReadingProgress';
import { OfflineIndicator } from './components/PWAControls';
import {
  DOMAINS,
  TOPICS,
  TOPIC_MAP,
  getContentTier,
  getPrevNextTopic,
  isValidTopicId,
  type TopicId,
} from './data/topics';
import { loadProgress, saveProgress, type LearningProgress } from './lib/progress';
import {
  buildTopicPath,
  buildTopicSeo,
  normalizeBasePath,
} from './lib/seo';
import {
  ProductionFivePanel,
  QuickSummaryBanner,
  SourcesAndNextPanel,
} from './components/TopicMetaPanels';
import { TOPIC_ENRICHMENT } from './data/topicEnrichment';
import { PRODUCTION_GUIDES } from './data/productionGuides';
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

// Route-level lazy chunks for fast initial & mobile load
const HashMapStage = lazy(() => import('./components/HashMapStage').then((m) => ({ default: m.HashMapStage })));
const PerturbationLab = lazy(() => import('./components/PerturbationLab').then((m) => ({ default: m.PerturbationLab })));
const ResizeAnimator = lazy(() => import('./components/ResizeAnimator').then((m) => ({ default: m.ResizeAnimator })));
const PowerOfTwoProof = lazy(() => import('./components/PowerOfTwoProof').then((m) => ({ default: m.PowerOfTwoProof })));
const EqualityContractLab = lazy(() => import('./components/EqualityContractLab').then((m) => ({ default: m.EqualityContractLab })));
const SourceReference = lazy(() => import('./components/SourceReference').then((m) => ({ default: m.SourceReference })));

const ConcurrentHashMapLab = lazy(() => import('./components/ConcurrentHashMapLab').then((m) => ({ default: m.ConcurrentHashMapLab })));
const LinkedHashMapLab = lazy(() => import('./components/LinkedHashMapLab').then((m) => ({ default: m.LinkedHashMapLab })));
const ThreadPoolLab = lazy(() => import('./components/ThreadPoolLab').then((m) => ({ default: m.ThreadPoolLab })));
const AqsLockLab = lazy(() => import('./components/AqsLockLab').then((m) => ({ default: m.AqsLockLab })));
const SynchronizedLab = lazy(() => import('./components/SynchronizedLab').then((m) => ({ default: m.SynchronizedLab })));
const VolatileJmmLab = lazy(() => import('./components/VolatileJmmLab').then((m) => ({ default: m.VolatileJmmLab })));
const ThreadLocalLab = lazy(() => import('./components/ThreadLocalLab').then((m) => ({ default: m.ThreadLocalLab })));
const ClassLoaderLab = lazy(() => import('./components/ClassLoaderLab').then((m) => ({ default: m.ClassLoaderLab })));
const JvmGcTriColorLab = lazy(() => import('./components/JvmGcTriColorLab').then((m) => ({ default: m.JvmGcTriColorLab })));
const TreeMapRBTreeLab = lazy(() => import('./components/TreeMapRBTreeLab').then((m) => ({ default: m.TreeMapRBTreeLab })));
const TcpHttpTlsLab = lazy(() => import('./components/TcpHttpTlsLab').then((m) => ({ default: m.TcpHttpTlsLab })));
const LinuxJvmOffheapLab = lazy(() => import('./components/LinuxJvmOffheapLab').then((m) => ({ default: m.LinuxJvmOffheapLab })));
const JavaModernLab = lazy(() => import('./components/JavaModernLab').then((m) => ({ default: m.JavaModernLab })));

const MysqlBPlusLab = lazy(() => import('./components/MysqlBPlusLab').then((m) => ({ default: m.MysqlBPlusLab })));
const MysqlExplainLab = lazy(() => import('./components/MysqlExplainLab').then((m) => ({ default: m.MysqlExplainLab })));
const ZeroDowntimeLab = lazy(() => import('./components/ZeroDowntimeLab').then((m) => ({ default: m.ZeroDowntimeLab })));
const MysqlMvccLab = lazy(() => import('./components/MysqlMvccLab').then((m) => ({ default: m.MysqlMvccLab })));
const MysqlEngineLab = lazy(() => import('./components/MysqlEngineLab').then((m) => ({ default: m.MysqlEngineLab })));
const PostgresPgVectorLab = lazy(() => import('./components/PostgresPgVectorLab').then((m) => ({ default: m.PostgresPgVectorLab })));
const LsmTreeLab = lazy(() => import('./components/LsmTreeLab').then((m) => ({ default: m.LsmTreeLab })));
const RaftConsensusLab = lazy(() => import('./components/RaftConsensusLab').then((m) => ({ default: m.RaftConsensusLab })));
const ShardingLab = lazy(() => import('./components/ShardingLab').then((m) => ({ default: m.ShardingLab })));
const DistributedIdLab = lazy(() => import('./components/DistributedIdLab').then((m) => ({ default: m.DistributedIdLab })));
const RedisInternalsLab = lazy(() => import('./components/RedisInternalsLab').then((m) => ({ default: m.RedisInternalsLab })));
const RedisCacheLab = lazy(() => import('./components/RedisCacheLab').then((m) => ({ default: m.RedisCacheLab })));
const EsInternalsLab = lazy(() => import('./components/EsInternalsLab').then((m) => ({ default: m.EsInternalsLab })));
const MqReliabilityLab = lazy(() => import('./components/MqReliabilityLab').then((m) => ({ default: m.MqReliabilityLab })));
const RealtimeOlapLab = lazy(() => import('./components/RealtimeOlapLab').then((m) => ({ default: m.RealtimeOlapLab })));

const SpringIocLab = lazy(() => import('./components/SpringIocLab').then((m) => ({ default: m.SpringIocLab })));
const SpringPitfallsLab = lazy(() => import('./components/SpringPitfallsLab').then((m) => ({ default: m.SpringPitfallsLab })));
const SpringSecurityOAuthLab = lazy(() => import('./components/SpringSecurityOAuthLab').then((m) => ({ default: m.SpringSecurityOAuthLab })));
const MicroserviceGovLab = lazy(() => import('./components/MicroserviceGovLab').then((m) => ({ default: m.MicroserviceGovLab })));
const RpcProtobufLab = lazy(() => import('./components/RpcProtobufLab').then((m) => ({ default: m.RpcProtobufLab })));
const DistributedLockLab = lazy(() => import('./components/DistributedLockLab').then((m) => ({ default: m.DistributedLockLab })));
const DistributedTxLab = lazy(() => import('./components/DistributedTxLab').then((m) => ({ default: m.DistributedTxLab })));
const ExtensibilityLab = lazy(() => import('./components/ExtensibilityLab').then((m) => ({ default: m.ExtensibilityLab })));
const DddModelingLab = lazy(() => import('./components/DddModelingLab').then((m) => ({ default: m.DddModelingLab })));

const SeckillArchLab = lazy(() => import('./components/SeckillArchLab').then((m) => ({ default: m.SeckillArchLab })));
const MultiRegionArchLab = lazy(() => import('./components/MultiRegionArchLab').then((m) => ({ default: m.MultiRegionArchLab })));
const ResilienceLab = lazy(() => import('./components/ResilienceLab').then((m) => ({ default: m.ResilienceLab })));
const SystemDesignSandboxLab = lazy(() => import('./components/SystemDesignSandboxLab').then((m) => ({ default: m.SystemDesignSandboxLab })));
const ObservabilityLab = lazy(() => import('./components/ObservabilityLab').then((m) => ({ default: m.ObservabilityLab })));
const IncidentPlaybookLab = lazy(() => import('./components/IncidentPlaybookLab').then((m) => ({ default: m.IncidentPlaybookLab })));
const CapacityPlannerLab = lazy(() => import('./components/CapacityPlannerLab').then((m) => ({ default: m.CapacityPlannerLab })));

const K8sGracefulLab = lazy(() => import('./components/K8sGracefulLab').then((m) => ({ default: m.K8sGracefulLab })));
const K8sAdvancedLab = lazy(() => import('./components/K8sAdvancedLab').then((m) => ({ default: m.K8sAdvancedLab })));
const K8sSpringDeepLab = lazy(() => import('./components/K8sSpringDeepLab').then((m) => ({ default: m.K8sSpringDeepLab })));
const NettyVirtualThreadLab = lazy(() => import('./components/NettyVirtualThreadLab').then((m) => ({ default: m.NettyVirtualThreadLab })));
const SpringAiRagLab = lazy(() => import('./components/SpringAiRagLab').then((m) => ({ default: m.SpringAiRagLab })));
const McpAgentLab = lazy(() => import('./components/McpAgentLab').then((m) => ({ default: m.McpAgentLab })));
const AiGatewayEvalLab = lazy(() => import('./components/AiGatewayEvalLab').then((m) => ({ default: m.AiGatewayEvalLab })));

const DockerContainerLab = lazy(() => import('./components/DockerContainerLab').then((m) => ({ default: m.DockerContainerLab })));
const ReleaseStrategyLab = lazy(() => import('./components/ReleaseStrategyLab').then((m) => ({ default: m.ReleaseStrategyLab })));
const CicdPipelineLab = lazy(() => import('./components/CicdPipelineLab').then((m) => ({ default: m.CicdPipelineLab })));
const FlywayMigrationLab = lazy(() => import('./components/FlywayMigrationLab').then((m) => ({ default: m.FlywayMigrationLab })));
const TestPyramidLab = lazy(() => import('./components/TestPyramidLab').then((m) => ({ default: m.TestPyramidLab })));
const DataValidateLab = lazy(() => import('./components/DataValidateLab').then((m) => ({ default: m.DataValidateLab })));
const SloAlertingLab = lazy(() => import('./components/SloAlertingLab').then((m) => ({ default: m.SloAlertingLab })));
const MultiTenantLab = lazy(() => import('./components/MultiTenantLab').then((m) => ({ default: m.MultiTenantLab })));
const ApiGatewayLab = lazy(() => import('./components/ApiGatewayLab').then((m) => ({ default: m.ApiGatewayLab })));
const LongConnClusterLab = lazy(() => import('./components/LongConnClusterLab').then((m) => ({ default: m.LongConnClusterLab })));
const AsyncJobLab = lazy(() => import('./components/AsyncJobLab').then((m) => ({ default: m.AsyncJobLab })));
const ObjectStorageLab = lazy(() => import('./components/ObjectStorageLab').then((m) => ({ default: m.ObjectStorageLab })));
const RabbitMqProdLab = lazy(() => import('./components/RabbitMqProdLab').then((m) => ({ default: m.RabbitMqProdLab })));

const InterviewRoadmap = lazy(() => import('./components/InterviewRoadmap').then((m) => ({ default: m.InterviewRoadmap })));
const JdInsightsLab = lazy(() => import('./components/JdInsightsLab').then((m) => ({ default: m.JdInsightsLab })));
const MockInterviewLab = lazy(() => import('./components/MockInterviewLab').then((m) => ({ default: m.MockInterviewLab })));

const APP_BASE_PATH = normalizeBasePath(import.meta.env.BASE_URL);

interface ParsedRoute {
  topic: TopicId;
  anchor?: string;
  shouldReplaceUrl?: boolean;
}

function parseRouteFromLocation(): ParsedRoute {
  if (typeof window === 'undefined') return { topic: 'home' };

  const params = new URLSearchParams(window.location.search);
  const redirectedTopic = params.get('p')?.trim();
  const rawHash = window.location.hash.replace(/^#\/?/, '').trim();

  // 1) Handle GitHub Pages 404.html fallback redirect (?p=hashmap#anchor)
  if (redirectedTopic && isValidTopicId(redirectedTopic)) {
    return {
      topic: redirectedTopic,
      anchor: rawHash || undefined,
      shouldReplaceUrl: true,
    };
  }

  // 2) Handle legacy hash deep links (#hashmap or #raft/raft-sim)
  if (rawHash) {
    const [topicPart, anchorPart] = rawHash.split('/');
    if (isValidTopicId(topicPart)) {
      return {
        topic: topicPart,
        anchor: anchorPart || undefined,
        shouldReplaceUrl: true,
      };
    }
  }

  // 3) Clean pathname route (/hashmap/ or /dancing-java/hashmap/)
  const pathname = window.location.pathname || '/';
  let relative = pathname;
  if (APP_BASE_PATH !== '/' && pathname.startsWith(APP_BASE_PATH)) {
    relative = pathname.slice(APP_BASE_PATH.length);
  } else if (APP_BASE_PATH !== '/' && pathname === APP_BASE_PATH.slice(0, -1)) {
    relative = '';
  } else if (pathname.startsWith('/')) {
    relative = pathname.slice(1);
  }

  const firstSegment = relative.split('/').filter(Boolean)[0] ?? '';
  if (firstSegment && isValidTopicId(firstSegment)) {
    return {
      topic: firstSegment,
      anchor: rawHash || undefined,
    };
  }

  return { topic: 'home', anchor: rawHash || undefined };
}

function setMetaContent(selector: string, content: string) {
  const el = document.head.querySelector(selector);
  if (el) {
    el.setAttribute('content', content);
  }
}

function syncDocumentSeo(topicId: TopicId) {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  const baseNoSlash = APP_BASE_PATH === '/' ? '' : APP_BASE_PATH.slice(0, -1);
  const envSiteUrl = import.meta.env.VITE_SITE_URL?.trim().replace(/\/+$/, '');
  const siteUrl = envSiteUrl || `${window.location.origin}${baseNoSlash}`;
  const seo = buildTopicSeo(topicId, siteUrl);

  document.title = seo.title;
  setMetaContent('meta[name="description"]', seo.description);
  setMetaContent('meta[property="og:type"]', seo.ogType);
  setMetaContent('meta[property="og:title"]', seo.title);
  setMetaContent('meta[property="og:description"]', seo.description);
  setMetaContent('meta[property="og:url"]', seo.canonicalUrl);
  setMetaContent('meta[property="og:image"]', seo.imageUrl);
  setMetaContent('meta[property="og:image:alt"]', seo.imageAlt);
  setMetaContent('meta[name="twitter:title"]', seo.title);
  setMetaContent('meta[name="twitter:description"]', seo.description);
  setMetaContent('meta[name="twitter:image"]', seo.imageUrl);

  const canonical = document.head.querySelector('link[rel="canonical"]');
  if (canonical) {
    canonical.setAttribute('href', seo.canonicalUrl);
  }

  const jsonLdScript = document.getElementById('dj-jsonld');
  if (jsonLdScript) {
    jsonLdScript.textContent = JSON.stringify(seo.jsonLd);
  }
}

function scrollToAnchorWithRetry(anchor: string, behavior: ScrollBehavior = 'smooth', retries = 18) {
  const el = document.getElementById(anchor);
  if (el) {
    el.scrollIntoView({ behavior, block: 'start' });
    return;
  }
  if (retries <= 0) return;
  window.setTimeout(() => scrollToAnchorWithRetry(anchor, behavior, retries - 1), 60);
}

function LabLoadingFallback() {
  return (
    <div className="max-w-[1320px] mx-auto px-4 sm:px-6 py-16 flex flex-col items-center justify-center gap-3 text-xs text-[#64748B]">
      <div className="w-6 h-6 rounded-full border-2 border-[#E2E6EC] border-t-[#1D4ED8] animate-spin" />
      <span className="font-mono">正在按需加载交互实验模块...</span>
    </div>
  );
}

export default function App() {
  const [activeTopic, setActiveTopic] = useState<TopicId>(() => parseRouteFromLocation().topic);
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

  // Sync document SEO metadata (title, OG, Twitter, canonical, JSON-LD) on route change
  useEffect(() => {
    syncDocumentSeo(activeTopic);
  }, [activeTopic]);

  // Listen for browser back/forward navigation and legacy hash deep links
  useEffect(() => {
    const syncRoute = () => {
      const { topic, anchor, shouldReplaceUrl } = parseRouteFromLocation();
      setActiveTopic(topic);
      if (shouldReplaceUrl) {
        const cleanUrl = `${buildTopicPath(topic, APP_BASE_PATH)}${anchor ? `#${anchor}` : ''}`;
        window.history.replaceState(null, '', cleanUrl);
      }
      if (anchor) {
        scrollToAnchorWithRetry(anchor, 'smooth');
      } else {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    };
    window.addEventListener('popstate', syncRoute);
    window.addEventListener('hashchange', syncRoute);
    return () => {
      window.removeEventListener('popstate', syncRoute);
      window.removeEventListener('hashchange', syncRoute);
    };
  }, []);

  // Normalize initial legacy hash / 404 fallback URL and scroll to initial anchor
  useEffect(() => {
    const initial = parseRouteFromLocation();
    if (initial.shouldReplaceUrl) {
      const cleanUrl = `${buildTopicPath(initial.topic, APP_BASE_PATH)}${initial.anchor ? `#${initial.anchor}` : ''}`;
      window.history.replaceState(null, '', cleanUrl);
    }
    if (initial.anchor) {
      scrollToAnchorWithRetry(initial.anchor, 'auto');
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
    const nextUrl = `${buildTopicPath(topic, APP_BASE_PATH)}${anchor ? `#${anchor}` : ''}`;
    const currentUrl = `${window.location.pathname}${window.location.search}${window.location.hash}`;
    if (currentUrl !== nextUrl) {
      window.history.pushState(null, '', nextUrl);
    }
    if (TOPIC_MAP[topic]?.domain !== 'overview') {
      setProgress((prev) =>
        prev.lastTopic === topic ? prev : { ...prev, lastTopic: topic }
      );
    }
    if (anchor) {
      scrollToAnchorWithRetry(anchor, 'smooth');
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
      <ReadingProgressBar />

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

      {activeMeta && activeMeta.domain !== 'overview' && (
        <FloatingTopicToc anchors={activeMeta.anchors} />
      )}

      {/* Secondary Sub-Topic Strip (hidden on home so diagnostic workbench owns the first fold) */}
      {activeTopic !== 'home' && (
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
      )}

      {/* Topic Utility Bar (Anchors + Bookmark + Mark Done) for Study Topics */}
      {activeMeta && activeMeta.domain !== 'overview' && (
        <div className="bg-[#F7F8FA] border-b border-[#E2E6EC]/80">
          <div className="max-w-[1320px] mx-auto px-4 sm:px-6 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-3 overflow-x-auto subtle-scroll min-w-0">
              <span className="font-mono text-[11px] text-[#64748B] shrink-0">
                ~{activeMeta.readMinutes} min · {getContentTier(activeTopic) === 'core-lab' ? '核心原理实验' : '速查附录'}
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

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => toggleBookmark(activeTopic)}
                className={`px-2.5 py-1 rounded-md border text-[11px] font-semibold cursor-pointer transition-colors ${
                  isBookmarked
                    ? 'border-[#FDE68A] bg-[#FFFBEB] text-[#B45309]'
                    : 'border-[#E2E6EC] bg-white text-[#475569] hover:text-[#0F172A]'
                }`}
              >
                {isBookmarked ? '已收藏' : '收藏'}
              </button>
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
                {isCompleted ? '已完成' : '标记已学'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1">
        {activeTopic === 'home' ? (
          <HomeHub
            onSelectTopic={navigateTopic}
            onOpenSearch={() => setSearchOpen(true)}
            completed={progress.completed}
            bookmarks={progress.bookmarks}
            lastTopic={progress.lastTopic}
          />
        ) : (
          <Suspense fallback={<LabLoadingFallback />}>
            {activeMeta && activeMeta.domain !== 'overview' && TOPIC_ENRICHMENT[activeTopic] && (
              <QuickSummaryBanner
                topicId={activeTopic}
                enrichment={TOPIC_ENRICHMENT[activeTopic]!}
                hasProductionGuide={Boolean(PRODUCTION_GUIDES[activeTopic])}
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
            {activeTopic === 'linuxoffheap' && <LinuxJvmOffheapLab />}
            {activeTopic === 'javamodern' && <JavaModernLab />}

            {activeTopic === 'mysql' && <MysqlBPlusLab />}
            {activeTopic === 'sqlplan' && <MysqlExplainLab />}
            {activeTopic === 'zerodowntime' && <ZeroDowntimeLab />}
            {activeTopic === 'mvcc' && <MysqlMvccLab />}
            {activeTopic === 'mysqlengine' && <MysqlEngineLab />}
            {activeTopic === 'postgres' && <PostgresPgVectorLab />}
            {activeTopic === 'lsmtree' && <LsmTreeLab />}
            {activeTopic === 'raft' && <RaftConsensusLab />}
            {activeTopic === 'sharding' && <ShardingLab />}
            {activeTopic === 'distid' && <DistributedIdLab />}
            {activeTopic === 'redis' && <RedisInternalsLab />}
            {activeTopic === 'rediscache' && <RedisCacheLab />}
            {activeTopic === 'es' && <EsInternalsLab />}
            {activeTopic === 'mq' && <MqReliabilityLab />}
            {activeTopic === 'rabbitmq' && <RabbitMqProdLab />}
            {activeTopic === 'storage' && <ObjectStorageLab />}
            {activeTopic === 'olap' && <RealtimeOlapLab />}

            {activeTopic === 'spring' && <SpringIocLab />}
            {activeTopic === 'springpitfalls' && <SpringPitfallsLab />}
            {activeTopic === 'security' && <SpringSecurityOAuthLab />}
            {activeTopic === 'gov' && <MicroserviceGovLab />}
            {activeTopic === 'protobuf' && <RpcProtobufLab />}
            {activeTopic === 'distlock' && <DistributedLockLab />}
            {activeTopic === 'disttx' && <DistributedTxLab />}
            {activeTopic === 'ext' && <ExtensibilityLab />}
            {activeTopic === 'ddd' && <DddModelingLab />}
            {activeTopic === 'multitenant' && <MultiTenantLab />}
            {activeTopic === 'gateway' && <ApiGatewayLab />}

            {activeTopic === 'seckill' && <SeckillArchLab />}
            {activeTopic === 'multiregion' && <MultiRegionArchLab />}
            {activeTopic === 'resilience' && <ResilienceLab />}
            {activeTopic === 'sysdesign' && <SystemDesignSandboxLab />}
            {activeTopic === 'obs' && <ObservabilityLab />}
            {activeTopic === 'slo' && <SloAlertingLab />}
            {activeTopic === 'playbook' && <IncidentPlaybookLab />}
            {activeTopic === 'capacity' && <CapacityPlannerLab />}

            {activeTopic === 'docker' && <DockerContainerLab />}
            {activeTopic === 'release' && <ReleaseStrategyLab />}
            {activeTopic === 'cicd' && <CicdPipelineLab />}
            {activeTopic === 'flyway' && <FlywayMigrationLab />}
            {activeTopic === 'testpyramid' && <TestPyramidLab />}
            {activeTopic === 'datavalidate' && <DataValidateLab />}

            {activeTopic === 'k8s' && <K8sGracefulLab />}
            {activeTopic === 'k8sadv' && <K8sAdvancedLab />}
            {activeTopic === 'k8sspring' && <K8sSpringDeepLab />}
            {activeTopic === 'netty' && <NettyVirtualThreadLab />}
            {activeTopic === 'longconn' && <LongConnClusterLab />}
            {activeTopic === 'asyncjob' && <AsyncJobLab />}
            {activeTopic === 'ai' && <SpringAiRagLab />}
            {activeTopic === 'mcp' && <McpAgentLab />}
            {activeTopic === 'aigateway' && <AiGatewayEvalLab />}

            {activeMeta && activeMeta.domain !== 'overview' && PRODUCTION_GUIDES[activeTopic] && (
              <ProductionFivePanel
                topicId={activeTopic}
                guide={PRODUCTION_GUIDES[activeTopic]!}
              />
            )}

            {activeMeta && activeMeta.domain !== 'overview' && TOPIC_ENRICHMENT[activeTopic] && (
              <SourcesAndNextPanel
                enrichment={TOPIC_ENRICHMENT[activeTopic]!}
                onSelectTopic={(tid) => navigateTopic(tid)}
              />
            )}
          </Suspense>
        )}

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

      {/* Clean 7-Domain Grouped Footer */}
      <footer className="border-t border-[#E2E6EC] bg-white">
        <div className="max-w-[1360px] mx-auto px-4 sm:px-6 py-10 space-y-8">
          <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-6 text-xs">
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
            <span className="inline-flex items-center gap-2">
              <img
                src={`${import.meta.env.BASE_URL}brand-icon.png`}
                alt=""
                width={20}
                height={20}
                className="w-5 h-5 rounded shrink-0 object-contain"
              />
              <span>Dancing Java · K8s/JVM/Spring 生产配置体检器与后端原理实验</span>
            </span>
            <span className="font-mono">Apache-2.0 · 纯前端本地解析 · 数据不出浏览器</span>
          </div>
        </div>
      </footer>
      <OfflineIndicator />
    </div>
  );
}
