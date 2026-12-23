import { ArrowRight, CheckCircle2, Clock } from 'lucide-react';
import type { TopicId } from './Header';

interface RoadmapQuestion {
  title: string;
  priority: 'P0 必考' | 'P1 高频' | 'P2 进阶';
  summary: string;
  targetTopic?: TopicId;
  targetAnchor?: string;
}

interface RoadmapStage {
  stage: string;
  title: string;
  subtitle: string;
  items: RoadmapQuestion[];
}

const ROADMAP_STAGES: RoadmapStage[] = [
  {
    stage: '阶段 01',
    title: '集合框架与哈希底层（本阶段已全部上线！）',
    subtitle: 'Java 面试开场最高频阵地，核心考察数据结构、数学推导与契约理解。',
    items: [
      {
        title: 'HashMap 的底层结构、扰动函数与 2 倍扩容机制？',
        priority: 'P0 必考',
        summary: '数组 + 链表 + 红黑树、h ^ (h >>> 16)、e.hash & oldCap 高低位拆分、尾插法。',
        targetTopic: 'hashmap',
        targetAnchor: 'structure',
      },
      {
        title: '为什么 HashMap 容量一定是 2 的幂？',
        priority: 'P0 必考',
        summary: 'hash & (n-1) 等价取模、消除死桶盲区、扩容仅需检验 1 位、tableSizeFor 位涂抹。',
        targetTopic: 'hashmap',
        targetAnchor: 'power-of-two',
      },
      {
        title: '==、equals 与 hashCode 的关系？为什么重写 equals 必须重写 hashCode？',
        priority: 'P0 必考',
        summary: '栈引用 vs 堆内容、String 常量池、Integer 缓存池、HashMap get() 失踪与重复键事故。',
        targetTopic: 'hashmap',
        targetAnchor: 'equality',
      },
      {
        title: 'ConcurrentHashMap 如何保证线程安全？为什么禁止 null？',
        priority: 'P0 必考',
        summary: 'JDK 7 分段锁 vs JDK 8 CAS + 桶头 synchronized、ForwardingNode 协同扩容、CounterCell 计数。',
        targetTopic: 'concurrent',
        targetAnchor: 'chm-race',
      },
      {
        title: '如何基于 LinkedHashMap 手写 O(1) LRU 缓存？',
        priority: 'P1 高频',
        summary: '物理哈希桶 + 逻辑双向链表叠加、accessOrder=true、afterNodeAccess 与 removeEldestEntry。',
        targetTopic: 'linked',
        targetAnchor: 'lhm-structure',
      },
      {
        title: 'TreeMap 红黑树自平衡（左旋、右旋、变色）如何维持 O(log n)？',
        priority: 'P2 进阶',
        summary: '红叔变色、LL 右旋、LR 双旋修复与红黑树 5 条黄金不变量交互图解。',
        targetTopic: 'treemap',
        targetAnchor: 'treemap-rbtree',
      },
    ],
  },
  {
    stage: '阶段 02',
    title: '并发编程与线程池（本阶段 5 大核心已全部上线！）',
    subtitle: '中高级 Java 岗位核心分水岭，重点考核状态机、锁底层与线上故障排查。',
    items: [
      {
        title: 'ThreadPoolExecutor 核心执行顺序、拒绝策略与 32 位 ctl 状态字？',
        priority: 'P0 必考',
        summary: 'core → queue → max → reject 流程、4 种拒绝策略、禁用 Executors 的 OOM 隐患。',
        targetTopic: 'threadpool',
        targetAnchor: 'tp-flow',
      },
      {
        title: 'AQS 底层原理是什么？ReentrantLock 公平锁与非公平锁差在哪？',
        priority: 'P0 必考',
        summary: 'volatile state + CLH 双向同步队列、可重入累加、hasQueuedPredecessors() 插队竞态。',
        targetTopic: 'aqs',
        targetAnchor: 'aqs-queue',
      },
      {
        title: 'synchronized 锁升级全过程（无锁 → 偏向 → 轻量级 → 重量级）？',
        priority: 'P0 必考',
        summary: 'HotSpot 64 位 Mark Word 实时演变、hashCode 撤销偏向陷阱与 ObjectMonitor 队列。',
        targetTopic: 'sync',
        targetAnchor: 'sync-upgrade',
      },
      {
        title: 'volatile 如何保证可见性与有序性？为什么不保证原子性？',
        priority: 'P1 高频',
        summary: 'JMM 主/工作内存、MESI 缓存失效、count++ 丢失更新交错与 DCL 单例重排序。',
        targetTopic: 'volatile',
        targetAnchor: 'volatile-vis',
      },
      {
        title: 'ThreadLocal 内存泄漏原理与父子线程传递？',
        priority: 'P1 高频',
        summary: 'ThreadLocalMap 弱引用 Key、强引用 Value 泄漏链与 try-finally remove() 范式。',
        targetTopic: 'threadlocal',
        targetAnchor: 'tl-leak',
      },
    ],
  },
  {
    stage: '阶段 03',
    title: 'JVM 运行时与垃圾回收（本阶段已全部上线！）',
    subtitle: '定位线上 Full GC、OOM 与性能抖动的必备底层图景。',
    items: [
      {
        title: '类加载双亲委派模型及打破场景（JDBC / Tomcat）？',
        priority: 'P1 高频',
        summary: 'String 核心防篡改、业务类回退、JDBC TCCL 与 Tomcat WebAppClassLoader 隔离。',
        targetTopic: 'classloader',
        targetAnchor: 'jvm-classloader',
      },
      {
        title: 'JVM 堆分代与 G1 / ZGC 垃圾回收三色标记原理？',
        priority: 'P1 高频',
        summary: '白灰黑三色并发标记、漏标两条件、G1 SATB 与 CMS 增量更新写屏障修复动画。',
        targetTopic: 'jvm',
        targetAnchor: 'gc-tricolor',
      },
    ],
  },
  {
    stage: '阶段 04',
    title: '中间件与存储索引（本阶段 2 大核心已上线！）',
    subtitle: '贯通后端全链路的数据结构与高可用设计题。',
    items: [
      {
        title: 'MySQL InnoDB 为什么选 B+ 树而不是哈希或红黑树？',
        priority: 'P0 必考',
        summary: '16KB 磁盘页 I/O 高度对比、叶子双向链表范围扫描与二级索引回表机制。',
        targetTopic: 'mysql',
        targetAnchor: 'mysql-io',
      },
      {
        title: 'Redis 跳表、渐进式 rehash 与分布式锁演进？',
        priority: 'P1 高频',
        summary: 'ZSet 多层跳表 O(log n) 搜索步进、dict ht[0]/ht[1] 渐进迁移与读写路由规则。',
        targetTopic: 'redis',
        targetAnchor: 'redis-skiplist',
      },
    ],
  },
];

interface InterviewRoadmapProps {
  onNavigateTopic: (topic: TopicId, anchor?: string) => void;
}

export function InterviewRoadmap({ onNavigateTopic }: InterviewRoadmapProps) {
  const allItems = ROADMAP_STAGES.flatMap((s) => s.items);
  const completedCount = allItems.filter((i) => Boolean(i.targetTopic)).length;
  const totalCount = allItems.length;

  return (
    <div id="roadmap" className="max-w-[1320px] mx-auto px-6 py-12">
      {/* Header */}
      <div className="max-w-3xl mb-8">
        <div className="text-xs font-medium text-[#64748B] mb-2">
          经典 Java 面试题动画路线图
        </div>
        <h1 className="text-[clamp(1.9rem,3.4vw,2.9rem)] font-bold tracking-tight leading-[1.15] text-[#0F172A] [text-wrap:balance]">
          按面试频率组织的交互式学习地图
        </h1>
        <p className="mt-3 text-[15px] leading-[1.7] text-[#475569] max-w-[65ch]">
          优先覆盖 P0 必考与 P1 高频题。每一项标有「进入动画」的知识点均可一键直达对应可交互实验，
          无静态 PPT 堆砌。
        </p>
      </div>

      {/* Progress Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 py-4 px-5 mb-10 bg-white border border-[#E2E6EC] rounded-lg">
        <div>
          <div className="text-xs text-[#64748B]">已上线交互专题</div>
          <div className="mt-1 text-xl font-semibold font-mono tabular-nums text-[#0F766E]">
            13 大模块 / {completedCount} 个核心问题
          </div>
        </div>
        <div>
          <div className="text-xs text-[#64748B]">整体路线进度</div>
          <div className="mt-1 text-xl font-semibold font-mono tabular-nums text-[#1D4ED8]">
            100%（{completedCount} / {totalCount}）
          </div>
        </div>
        <div>
          <div className="text-xs text-[#64748B]">当前状态</div>
          <div className="mt-1 text-sm font-semibold text-[#0F766E]">
            第一版经典面试地图已全部达成
          </div>
        </div>
      </div>

      {/* Stages */}
      <div className="space-y-8">
        {ROADMAP_STAGES.map((stage) => (
          <section
            key={stage.stage}
            className="bg-white border border-[#E2E6EC] rounded-lg overflow-hidden"
          >
            <div className="px-6 py-4 bg-[#F8FAFC] border-b border-[#E2E6EC]">
              <div className="text-xs font-mono text-[#1D4ED8] font-medium">
                {stage.stage}
              </div>
              <h2 className="text-base font-bold text-[#0F172A] mt-0.5">{stage.title}</h2>
              <p className="text-xs text-[#64748B] mt-1">{stage.subtitle}</p>
            </div>

            <div className="divide-y divide-[#E2E6EC]">
              {stage.items.map((item) => {
                const isLive = Boolean(item.targetTopic);
                return (
                  <div
                    key={item.title}
                    className="px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-[#F8FAFC]/60 transition-colors"
                  >
                    <div className="space-y-1 max-w-3xl">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-[#64748B]">
                        <span
                          className={`font-semibold ${
                            item.priority === 'P0 必考'
                              ? 'text-[#B91C1C]'
                              : item.priority === 'P1 高频'
                                ? 'text-[#B45309]'
                                : 'text-[#475569]'
                          }`}
                        >
                          {item.priority}
                        </span>
                        <span aria-hidden="true">·</span>
                        {isLive ? (
                          <span className="inline-flex items-center gap-1 text-[#0F766E] font-medium">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            已上线
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[#64748B]">
                            <Clock className="w-3.5 h-3.5" />
                            规划中
                          </span>
                        )}
                      </div>
                      <div className="text-sm font-semibold text-[#0F172A]">{item.title}</div>
                      <div className="text-xs text-[#475569]">{item.summary}</div>
                    </div>

                    {isLive && item.targetTopic ? (
                      <button
                        type="button"
                        onClick={() => onNavigateTopic(item.targetTopic!, item.targetAnchor)}
                        className="shrink-0 self-start sm:self-center px-3.5 py-2 rounded-md border border-[#1D4ED8] text-[#1D4ED8] hover:bg-[#1D4ED8] hover:text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap"
                      >
                        进入动画
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    ) : (
                      <span className="shrink-0 self-start sm:self-center text-xs text-[#94A3B8] font-mono">
                        待开发
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
