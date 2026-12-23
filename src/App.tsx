/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { Header, type TopicId } from './components/Header';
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

const TOPICS: Array<{ id: TopicId; label: string; subtitle: string }> = [
  {
    id: 'roadmap',
    label: '面试路线图',
    subtitle: 'v1 经典闭环 · v2 真实 JD 缺口攻坚路线',
  },
  {
    id: 'jd',
    label: 'JD 缺口审计',
    subtitle: '真实招聘趋势 · 全球调研基准 · 大厂画像对照',
  },
  {
    id: 'mvcc',
    label: 'MySQL MVCC & 锁',
    subtitle: 'ReadView 版本链 · 间隙锁/临键锁防幻读',
  },
  {
    id: 'rediscache',
    label: 'Redis 缓存与一致性',
    subtitle: '穿透/击穿/雪崩 · Cache Aside 双写竞态',
  },
  {
    id: 'spring',
    label: 'Spring IoC & Boot 3',
    subtitle: '三级缓存解循环依赖 · 自动装配条件过滤',
  },
  {
    id: 'mq',
    label: 'Kafka / RocketMQ',
    subtitle: '防丢/幂等/顺序/积压 · sendfile 零拷贝',
  },
  {
    id: 'disttx',
    label: '分布式事务',
    subtitle: 'Seata AT · TCC · RocketMQ 半消息回查',
  },
  {
    id: 'gov',
    label: 'Nacos & Sentinel',
    subtitle: 'CP/AP 长轮询 · LeapArray 滑动窗口限流',
  },
  {
    id: 'k8s',
    label: 'K8s 探针 & 优雅停机',
    subtitle: 'preStop 摘流 · 防发布期 502 · 探针分工',
  },
  {
    id: 'netty',
    label: 'Netty & 虚拟线程',
    subtitle: 'Reactor 粘包拆包 · JDK 21 Loom M:N',
  },
  {
    id: 'ai',
    label: 'Spring AI & RAG',
    subtitle: 'Chunking · 余弦召回 · Rerank · 引用约束',
  },
  {
    id: 'hashmap',
    label: 'HashMap',
    subtitle: '结构 · 扰动 · 扩容 · 2 的幂 · 判等契约',
  },
  {
    id: 'concurrent',
    label: 'ConcurrentHashMap',
    subtitle: '并发事故 · CAS + sync · 协同扩容',
  },
  {
    id: 'linked',
    label: 'LinkedHashMap & LRU',
    subtitle: '双层链表 · 访问顺序 · 缓存淘汰',
  },
  {
    id: 'threadpool',
    label: 'ThreadPoolExecutor',
    subtitle: '调度顺序 · 拒绝策略 · 32 位 ctl 状态机',
  },
  {
    id: 'aqs',
    label: 'AQS & ReentrantLock',
    subtitle: 'CLH 同步队列 · 公平插队 · 可重入',
  },
  {
    id: 'sync',
    label: 'synchronized 锁升级',
    subtitle: '64 位 Mark Word · 偏向/轻量/重量级锁',
  },
  {
    id: 'volatile',
    label: 'volatile & JMM',
    subtitle: '可见性 · 非原子性 · DCL 指令重排',
  },
  {
    id: 'threadlocal',
    label: 'ThreadLocal',
    subtitle: '弱引用 Key · 内存泄漏 · remove 范式',
  },
  {
    id: 'mysql',
    label: 'MySQL B+ 树',
    subtitle: '磁盘页 I/O · 叶子链表 · 聚簇回表',
  },
  {
    id: 'redis',
    label: 'Redis 跳表 & Rehash',
    subtitle: 'ZSet 多层跳表 · ht[0]/ht[1] 渐进迁移',
  },
  {
    id: 'jvm',
    label: 'JVM 三色标记',
    subtitle: '漏标两条件 · G1 SATB · ZGC 读屏障',
  },
  {
    id: 'treemap',
    label: 'TreeMap 红黑树',
    subtitle: '变色 · 左旋 · 右旋 · 5 条不变量',
  },
  {
    id: 'classloader',
    label: '双亲委派模型',
    subtitle: '防篡改 · JDBC TCCL · Tomcat 隔离',
  },
];

export default function App() {
  const [activeTopic, setActiveTopic] = useState<TopicId>('hashmap');
  const [mapState, setMapState] = useState<HashMapState>(() => createStarterMap());
  const [activeTrace, setActiveTrace] = useState<PutStep[] | null>(null);
  const [traceIndex, setTraceIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [inspectKey, setInspectKey] = useState<string>('java');
  const [resizeSource, setResizeSource] = useState<HashMapState | null>(null);

  const seqRef = useRef(100);
  const pendingFinalRef = useRef<HashMapState | null>(null);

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
      if (pendingFinalRef.current) {
        setMapState(pendingFinalRef.current);
      }
      startPutAnimation(committedBase, key, value);
    },
    [mapState, startPutAnimation]
  );

  const handleTriggerCollision = useCallback(() => {
    const base = pendingFinalRef.current ?? mapState;
    if (pendingFinalRef.current) {
      setMapState(pendingFinalRef.current);
    }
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
    const triggerKey = `grow${seqRef.current + 1}`;
    startPutAnimation(base, triggerKey, '扩容');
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

  const handleStepPrev = () => {
    setIsPlaying(false);
    setTraceIndex((i) => Math.max(0, i - 1));
  };

  const handleStepNext = () => {
    if (!activeTrace) return;
    setIsPlaying(false);
    setTraceIndex((i) => {
      const next = Math.min(activeTrace.length - 1, i + 1);
      if (next === activeTrace.length - 1 && pendingFinalRef.current) {
        setMapState(pendingFinalRef.current);
        pendingFinalRef.current = null;
      }
      return next;
    });
  };

  const handleTogglePlay = () => {
    if (!activeTrace) return;
    if (traceIndex >= activeTrace.length - 1) {
      setTraceIndex(0);
      setIsPlaying(true);
    } else {
      setIsPlaying((p) => !p);
    }
  };

  const handleSkipToEnd = () => {
    if (!activeTrace) return;
    setIsPlaying(false);
    setTraceIndex(activeTrace.length - 1);
    if (pendingFinalRef.current) {
      setMapState(pendingFinalRef.current);
      pendingFinalRef.current = null;
    }
  };

  const handleSendToResize = () => {
    const current = pendingFinalRef.current ?? mapState;
    setResizeSource(cloneMapState(current));
    const el = document.getElementById('resize');
    el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleSwitchTopic = (topic: TopicId) => {
    setActiveTopic(topic);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleNavigateFromRoadmap = (topic: TopicId, anchor?: string) => {
    setActiveTopic(topic);
    if (anchor) {
      window.setTimeout(() => {
        const el = document.getElementById(anchor);
        if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        else window.scrollTo({ top: 0, behavior: 'smooth' });
      }, 60);
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleStartHeaderDemo = () => {
    if (activeTopic === 'roadmap') {
      handleSwitchTopic('jd');
    } else if (activeTopic === 'jd') {
      const el = document.getElementById('jd-gap');
      el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else if (activeTopic === 'mvcc') {
      const el = document.getElementById('mvcc-readview');
      el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else if (activeTopic === 'rediscache') {
      const el = document.getElementById('redis-cache');
      el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else if (activeTopic === 'spring') {
      const el = document.getElementById('spring-cache');
      el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else if (activeTopic === 'mq') {
      const el = document.getElementById('mq-reliability');
      el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else if (activeTopic === 'disttx') {
      const el = document.getElementById('dist-tx');
      el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else if (activeTopic === 'gov') {
      const el = document.getElementById('gov-nacos');
      el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else if (activeTopic === 'k8s') {
      const el = document.getElementById('k8s-graceful');
      el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else if (activeTopic === 'netty') {
      const el = document.getElementById('netty-reactor');
      el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else if (activeTopic === 'ai') {
      const el = document.getElementById('spring-ai-rag');
      el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else if (activeTopic === 'hashmap') {
      const el = document.getElementById('structure');
      el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      handleTriggerCollision();
    } else if (activeTopic === 'concurrent') {
      const el = document.getElementById('chm-race');
      el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else if (activeTopic === 'linked') {
      const el = document.getElementById('lhm-structure');
      el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else if (activeTopic === 'threadpool') {
      const el = document.getElementById('tp-flow');
      el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else if (activeTopic === 'aqs') {
      const el = document.getElementById('aqs-queue');
      el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else if (activeTopic === 'sync') {
      const el = document.getElementById('sync-upgrade');
      el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else if (activeTopic === 'volatile') {
      const el = document.getElementById('volatile-vis');
      el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else if (activeTopic === 'threadlocal') {
      const el = document.getElementById('tl-leak');
      el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else if (activeTopic === 'mysql') {
      const el = document.getElementById('mysql-io');
      el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else if (activeTopic === 'redis') {
      const el = document.getElementById('redis-skiplist');
      el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else if (activeTopic === 'jvm') {
      const el = document.getElementById('gc-tricolor');
      el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else if (activeTopic === 'treemap') {
      const el = document.getElementById('treemap-rbtree');
      el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else {
      const el = document.getElementById('jvm-classloader');
      el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <div id="top" className="min-h-screen bg-[#F7F8FA] text-[#0F172A]">
      <Header activeTopic={activeTopic} onStartDemo={handleStartHeaderDemo} />

      {/* Clean Topic Switcher Strip inside workspace (keeps top header strictly 3-zone) */}
      <div className="bg-white border-b border-[#E2E6EC]">
        <div className="max-w-[1320px] mx-auto px-6 py-3 flex flex-wrap items-center justify-between gap-4">
          <div
            role="tablist"
            aria-label="Java Map 专题切换"
            className="flex items-center gap-1 p-1 bg-[#F1F5F9] rounded-md overflow-x-auto subtle-scroll"
          >
            {TOPICS.map((topic) => (
              <button
                key={topic.id}
                role="tab"
                type="button"
                aria-selected={activeTopic === topic.id}
                onClick={() => handleSwitchTopic(topic.id)}
                className={`px-3.5 py-1.5 text-xs font-semibold rounded cursor-pointer whitespace-nowrap transition-all ${
                  activeTopic === topic.id
                    ? 'bg-white text-[#1D4ED8] shadow-xs'
                    : 'text-[#475569] hover:text-[#0F172A]'
                }`}
              >
                {topic.label}
              </button>
            ))}
          </div>

          <div className="hidden sm:flex items-center gap-2 text-xs text-[#64748B]">
            <span>当前专题</span>
            <span aria-hidden="true">·</span>
            <span className="text-[#334155]">
              {TOPICS.find((t) => t.id === activeTopic)?.subtitle}
            </span>
          </div>
        </div>
      </div>

      <main>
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
              onStepPrev={handleStepPrev}
              onStepNext={handleStepNext}
              onTogglePlay={handleTogglePlay}
              onSkipToEnd={handleSkipToEnd}
              onSendToResize={handleSendToResize}
              onSelectInspectKey={setInspectKey}
            />

            <PerturbationLab externalKey={inspectKey} />

            <ResizeAnimator sourceMap={resizeSource} />

            <PowerOfTwoProof />

            <EqualityContractLab />

            <SourceReference />
          </>
        )}

        {activeTopic === 'roadmap' && (
          <InterviewRoadmap onNavigateTopic={handleNavigateFromRoadmap} />
        )}

        {activeTopic === 'jd' && (
          <JdInsightsLab onNavigateTopic={handleNavigateFromRoadmap} />
        )}

        {activeTopic === 'mvcc' && <MysqlMvccLab />}

        {activeTopic === 'rediscache' && <RedisCacheLab />}

        {activeTopic === 'spring' && <SpringIocLab />}

        {activeTopic === 'mq' && <MqReliabilityLab />}

        {activeTopic === 'disttx' && <DistributedTxLab />}

        {activeTopic === 'gov' && <MicroserviceGovLab />}

        {activeTopic === 'k8s' && <K8sGracefulLab />}

        {activeTopic === 'netty' && <NettyVirtualThreadLab />}

        {activeTopic === 'ai' && <SpringAiRagLab />}

        {activeTopic === 'concurrent' && <ConcurrentHashMapLab />}

        {activeTopic === 'linked' && <LinkedHashMapLab />}

        {activeTopic === 'threadpool' && <ThreadPoolLab />}

        {activeTopic === 'aqs' && <AqsLockLab />}

        {activeTopic === 'sync' && <SynchronizedLab />}

        {activeTopic === 'volatile' && <VolatileJmmLab />}

        {activeTopic === 'threadlocal' && <ThreadLocalLab />}

        {activeTopic === 'mysql' && <MysqlBPlusLab />}

        {activeTopic === 'redis' && <RedisInternalsLab />}

        {activeTopic === 'jvm' && <JvmGcTriColorLab />}

        {activeTopic === 'treemap' && <TreeMapRBTreeLab />}

        {activeTopic === 'classloader' && <ClassLoaderLab />}
      </main>

      <footer className="border-t border-[#E2E6EC] bg-white">
        <div className="max-w-[1320px] mx-auto px-6 py-8 flex flex-wrap items-center justify-between gap-4 text-xs text-[#64748B]">
          <span>Dancing Java · Java 核心集合与并发原理交互图解</span>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
            {TOPICS.map((topic) => (
              <button
                key={topic.id}
                type="button"
                onClick={() => handleSwitchTopic(topic.id)}
                className={`cursor-pointer transition-colors whitespace-nowrap ${
                  activeTopic === topic.id
                    ? 'text-[#1D4ED8] font-semibold'
                    : 'hover:text-[#0F172A]'
                }`}
              >
                {topic.label}
              </button>
            ))}
          </div>
        </div>
      </footer>
    </div>
  );
}
