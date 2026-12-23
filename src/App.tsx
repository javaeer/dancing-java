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

type DomainId = 'overview' | 'core' | 'middleware' | 'distributed' | 'ha' | 'cloud';

const DOMAINS: Array<{ id: DomainId; label: string }> = [
  { id: 'overview', label: '路线图 & JD' },
  { id: 'core', label: 'Java 内功' },
  { id: 'middleware', label: '中间件内核' },
  { id: 'distributed', label: '分布式与治理' },
  { id: 'ha', label: '高并发与高可用' },
  { id: 'cloud', label: '云原生 & AI' },
];

const TOPICS: Array<{ id: TopicId; domain: DomainId; label: string; subtitle: string }> = [
  {
    id: 'roadmap',
    domain: 'overview',
    label: '面试路线图',
    subtitle: 'v1 经典闭环 · v2 真实 JD 缺口 · v3 专家内核',
  },
  {
    id: 'jd',
    domain: 'overview',
    label: 'JD 缺口审计',
    subtitle: '真实招聘趋势 · 全球调研基准 · 大厂画像对照',
  },
  {
    id: 'hashmap',
    domain: 'core',
    label: 'HashMap',
    subtitle: '结构 · 扰动 · 扩容 · 2 的幂 · 判等契约',
  },
  {
    id: 'concurrent',
    domain: 'core',
    label: 'ConcurrentHashMap',
    subtitle: '并发事故 · CAS + sync · 协同扩容',
  },
  {
    id: 'linked',
    domain: 'core',
    label: 'LinkedHashMap & LRU',
    subtitle: '双层链表 · 访问顺序 · 缓存淘汰',
  },
  {
    id: 'treemap',
    domain: 'core',
    label: 'TreeMap 红黑树',
    subtitle: '变色 · 左旋 · 右旋 · 5 条不变量',
  },
  {
    id: 'threadpool',
    domain: 'core',
    label: 'ThreadPoolExecutor',
    subtitle: '调度顺序 · 拒绝策略 · 32 位 ctl 状态机',
  },
  {
    id: 'aqs',
    domain: 'core',
    label: 'AQS & ReentrantLock',
    subtitle: 'CLH 同步队列 · 公平插队 · 可重入',
  },
  {
    id: 'sync',
    domain: 'core',
    label: 'synchronized 锁升级',
    subtitle: '64 位 Mark Word · 偏向/轻量/重量级锁',
  },
  {
    id: 'volatile',
    domain: 'core',
    label: 'volatile & JMM',
    subtitle: '可见性 · 非原子性 · DCL 指令重排',
  },
  {
    id: 'threadlocal',
    domain: 'core',
    label: 'ThreadLocal',
    subtitle: '弱引用 Key · 内存泄漏 · remove 范式',
  },
  {
    id: 'classloader',
    domain: 'core',
    label: '双亲委派模型',
    subtitle: '防篡改 · JDBC TCCL · Tomcat 隔离',
  },
  {
    id: 'jvm',
    domain: 'core',
    label: 'JVM 三色标记',
    subtitle: '漏标两条件 · G1 SATB · ZGC 读屏障',
  },
  {
    id: 'mysql',
    domain: 'middleware',
    label: 'MySQL B+ 树',
    subtitle: '磁盘页 I/O · 叶子链表 · 聚簇回表',
  },
  {
    id: 'mvcc',
    domain: 'middleware',
    label: 'MySQL MVCC & 锁',
    subtitle: 'ReadView 版本链 · 间隙锁/临键锁防幻读',
  },
  {
    id: 'mysqlengine',
    domain: 'middleware',
    label: 'MySQL 2PC & 缓冲池',
    subtitle: 'Redo/Binlog 两阶段提交 · Buffer Pool 冷热 LRU',
  },
  {
    id: 'sharding',
    domain: 'middleware',
    label: 'ShardingSphere 分片',
    subtitle: '基因法路由 · Snowflake 时钟回拨 · 平滑迁移',
  },
  {
    id: 'redis',
    domain: 'middleware',
    label: 'Redis 跳表 & Rehash',
    subtitle: 'ZSet 多层跳表 · ht[0]/ht[1] 渐进迁移',
  },
  {
    id: 'rediscache',
    domain: 'middleware',
    label: 'Redis 缓存与一致性',
    subtitle: '穿透/击穿/雪崩 · Cache Aside 双写竞态',
  },
  {
    id: 'es',
    domain: 'middleware',
    label: 'Elasticsearch 内核',
    subtitle: '倒排索引 · NRT Refresh/Flush · 深分页',
  },
  {
    id: 'mq',
    domain: 'middleware',
    label: 'Kafka / RocketMQ',
    subtitle: '防丢/幂等/顺序/积压 · sendfile 零拷贝',
  },
  {
    id: 'spring',
    domain: 'distributed',
    label: 'Spring IoC & Boot 3',
    subtitle: '三级缓存解循环依赖 · 自动装配条件过滤',
  },
  {
    id: 'gov',
    domain: 'distributed',
    label: 'Nacos & Sentinel',
    subtitle: 'CP/AP 长轮询 · LeapArray 滑动窗口限流',
  },
  {
    id: 'distlock',
    domain: 'distributed',
    label: 'Redisson & ZK/Etcd',
    subtitle: '看门狗续期 · Redlock · AP vs CP 分布式锁',
  },
  {
    id: 'disttx',
    domain: 'distributed',
    label: '分布式事务',
    subtitle: 'Seata AT · TCC · RocketMQ 半消息回查',
  },
  {
    id: 'ext',
    domain: 'distributed',
    label: '可扩展架构 & Dubbo',
    subtitle: 'SPI 扩展点 · 状态机 · 一致性哈希虚拟节点',
  },
  {
    id: 'seckill',
    domain: 'ha',
    label: '百万秒杀全链路',
    subtitle: '6 层流量漏斗裁剪 · 分段库存打散行锁',
  },
  {
    id: 'multiregion',
    domain: 'ha',
    label: '异地多活单元化',
    subtitle: 'Cell 闭环路由 · 机房光纤中断秒级切流',
  },
  {
    id: 'resilience',
    domain: 'ha',
    label: '舱壁与 BBR 保护',
    subtitle: '防级联雪崩 · 动态自适应过载准入',
  },
  {
    id: 'obs',
    domain: 'ha',
    label: '可观测性排障',
    subtitle: 'OpenTelemetry 瀑布图 · 慢 SQL / Full GC / 锁竞争',
  },
  {
    id: 'capacity',
    domain: 'ha',
    label: '容量评估计算器',
    subtitle: 'Little 法则 · Pod / 线程 / 分库分表 / Kafka 分区',
  },
  {
    id: 'k8s',
    domain: 'cloud',
    label: 'K8s 探针 & 优雅停机',
    subtitle: 'preStop 摘流 · 防发布期 502 · 探针分工',
  },
  {
    id: 'netty',
    domain: 'cloud',
    label: 'Netty & 虚拟线程',
    subtitle: 'Reactor 粘包拆包 · JDK 21 Loom M:N',
  },
  {
    id: 'ai',
    domain: 'cloud',
    label: 'Spring AI & RAG',
    subtitle: 'Chunking · 余弦召回 · Rerank · 引用约束',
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
    } else if (activeTopic === 'es') {
      const el = document.getElementById('es-inverted');
      el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else if (activeTopic === 'distlock') {
      const el = document.getElementById('dist-lock');
      el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else if (activeTopic === 'mysqlengine') {
      const el = document.getElementById('mysql-2pc');
      el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else if (activeTopic === 'sharding') {
      const el = document.getElementById('sharding-gene');
      el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else if (activeTopic === 'seckill') {
      const el = document.getElementById('seckill-funnel');
      el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else if (activeTopic === 'multiregion') {
      const el = document.getElementById('ha-multi-region');
      el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else if (activeTopic === 'resilience') {
      const el = document.getElementById('ha-bulkhead');
      el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else if (activeTopic === 'ext') {
      const el = document.getElementById('ext-spi');
      el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else if (activeTopic === 'obs') {
      const el = document.getElementById('obs-trace');
      el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else if (activeTopic === 'capacity') {
      const el = document.getElementById('capacity-calc');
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

  const activeDomain: DomainId =
    TOPICS.find((t) => t.id === activeTopic)?.domain ?? 'core';
  const domainTopics = TOPICS.filter((t) => t.domain === activeDomain);

  return (
    <div id="top" className="min-h-screen bg-[#F7F8FA] text-[#0F172A]">
      <Header activeTopic={activeTopic} onStartDemo={handleStartHeaderDemo} />

      {/* 2-Tier Domain-Grouped Switcher (scales cleanly to 30+ expert modules) */}
      <div className="bg-white border-b border-[#E2E6EC]">
        <div className="max-w-[1320px] mx-auto px-6">
          {/* Tier 1: Domain Groups */}
          <div className="py-2.5 flex flex-wrap items-center justify-between gap-4 border-b border-[#F1F5F9]">
            <div className="flex flex-wrap items-center gap-1" role="tablist" aria-label="能力域切换">
              {DOMAINS.map((dom) => {
                const count = TOPICS.filter((t) => t.domain === dom.id).length;
                const isActive = activeDomain === dom.id;
                return (
                  <button
                    key={dom.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => {
                      const first = TOPICS.find((t) => t.domain === dom.id);
                      if (first) handleSwitchTopic(first.id);
                    }}
                    className={`px-3.5 py-1.5 text-xs font-semibold rounded-md cursor-pointer transition-colors whitespace-nowrap ${
                      isActive
                        ? 'bg-[#0F172A] text-white'
                        : 'text-[#475569] hover:text-[#0F172A] hover:bg-[#F1F5F9]'
                    }`}
                  >
                    {dom.label}
                    <span className={`ml-1.5 font-mono text-[11px] ${isActive ? 'text-[#94A3B8]' : 'text-[#94A3B8]'}`}>
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="hidden md:flex items-center gap-2 text-xs text-[#64748B]">
              <span>当前专题</span>
              <span aria-hidden="true">·</span>
              <span className="text-[#334155]">
                {TOPICS.find((t) => t.id === activeTopic)?.subtitle}
              </span>
            </div>
          </div>

          {/* Tier 2: Sub-modules inside active domain */}
          <div className="py-2.5 flex items-center gap-1 overflow-x-auto subtle-scroll" role="tablist" aria-label="当前域专题切换">
            {domainTopics.map((topic) => (
              <button
                key={topic.id}
                role="tab"
                type="button"
                aria-selected={activeTopic === topic.id}
                onClick={() => handleSwitchTopic(topic.id)}
                className={`px-3 py-1.5 text-xs font-semibold rounded cursor-pointer whitespace-nowrap transition-all ${
                  activeTopic === topic.id
                    ? 'bg-[#EFF6FF] text-[#1D4ED8]'
                    : 'text-[#475569] hover:text-[#0F172A] hover:bg-[#F8FAFC]'
                }`}
              >
                {topic.label}
              </button>
            ))}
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

        {activeTopic === 'es' && <EsInternalsLab />}

        {activeTopic === 'distlock' && <DistributedLockLab />}

        {activeTopic === 'mysqlengine' && <MysqlEngineLab />}

        {activeTopic === 'sharding' && <ShardingLab />}

        {activeTopic === 'seckill' && <SeckillArchLab />}

        {activeTopic === 'multiregion' && <MultiRegionArchLab />}

        {activeTopic === 'resilience' && <ResilienceLab />}

        {activeTopic === 'ext' && <ExtensibilityLab />}

        {activeTopic === 'obs' && <ObservabilityLab />}

        {activeTopic === 'capacity' && <CapacityPlannerLab />}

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
