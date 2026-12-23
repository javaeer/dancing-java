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

const V2_JD_STAGES: RoadmapStage[] = [
  {
    stage: '阶段 05 · v2 第一波（已全部上线！）',
    title: 'MySQL 事务与 Redis 缓存架构（补齐 90%+ JD 必考缺口）',
    subtitle: 'v1 仅覆盖底层数据结构（B+ 树 / 跳表），真实 JD 更重事务并发隔离、慢 SQL 与缓存灾难治理。',
    items: [
      {
        title: 'MySQL MVCC ReadView 版本链与间隙锁（Gap Lock）防幻读？',
        priority: 'P0 必考',
        summary: 'Undo Log 版本链、RC/RR 可见性算法、行锁/间隙锁/临键锁、EXPLAIN 慢 SQL 诊断。',
        targetTopic: 'mvcc',
        targetAnchor: 'mvcc-readview',
      },
      {
        title: 'Redis 缓存穿透/击穿/雪崩与双写一致性（Cache Aside）？',
        priority: 'P0 必考',
        summary: '布隆过滤器防穿透、互斥锁/逻辑过期防击穿、先更新 DB 再删缓存竞态、Redisson 看门狗。',
        targetTopic: 'rediscache',
        targetAnchor: 'redis-cache',
      },
    ],
  },
  {
    stage: '阶段 06 · v2 第一/二波（已全部上线！）',
    title: 'Spring Boot 3 核心与微服务治理',
    subtitle: 'Spring / Spring Boot 在真实 Java JD 中几乎全量出现，现已完成核心机制与治理闭环。',
    items: [
      {
        title: 'Spring IoC 三级缓存解循环依赖与 Boot 3 自动装配机制？',
        priority: 'P0 必考',
        summary: 'Bean 生命周期、singletonObjects/earlySingletonObjects/singletonFactories、AutoConfiguration.imports。',
        targetTopic: 'spring',
        targetAnchor: 'spring-cache',
      },
      {
        title: 'Nacos 注册发现（CP/AP）与 Sentinel 滑动窗口限流熔断？',
        priority: 'P1 高频',
        summary: '临时实例心跳与 Raft/Distro、配置长轮询、LeapArray 滑动窗口与慢调用比例熔断。',
        targetTopic: 'gov',
        targetAnchor: 'gov-nacos',
      },
    ],
  },
  {
    stage: '阶段 07 · v2 第二波（已全部上线！）',
    title: '消息队列与分布式事务（中高级交易/大厂核心分水岭）',
    subtitle: '围绕真实电商/金融/外卖高并发链路，重点解决可靠性、幂等与跨库最终一致性。',
    items: [
      {
        title: 'Kafka / RocketMQ 如何防丢、幂等、保序与应对消息积压？',
        priority: 'P0 必考',
        summary: 'ACK/刷盘确认、消费端幂等防重、分区路由保序、零拷贝 sendfile 与积压应急扩容。',
        targetTopic: 'mq',
        targetAnchor: 'mq-reliability',
      },
      {
        title: '分布式事务 Seata AT / TCC 与 RocketMQ 半消息事务回查？',
        priority: 'P1 高频',
        summary: '两阶段提交与 undo_log 全局锁、TCC 空回滚/悬挂/幂等、本地消息表与最终一致性取舍。',
        targetTopic: 'disttx',
        targetAnchor: 'dist-tx',
      },
    ],
  },
  {
    stage: '阶段 08 · v2 第三波（已全部上线！）',
    title: '云原生 K8s、现代 Java 并发与 AI 工程化（2025-2026 溢价项）',
    subtitle: '回应 Docker（71.1%）、K8s（28.5%）、Java 17/21 迁移与 Spring AI / RAG 招聘新风向。',
    items: [
      {
        title: 'Kubernetes 探针（Liveness/Readiness）、滚动更新与优雅停机？',
        priority: 'P1 高频',
        summary: 'SIGTERM 摘流时序、避免发布期 502、Prometheus 指标与 JVM 容器内存限制。',
        targetTopic: 'k8s',
        targetAnchor: 'k8s-graceful',
      },
      {
        title: 'Netty Reactor 线程模型、零拷贝与 Java 21 虚拟线程（Loom）？',
        priority: 'P2 进阶',
        summary: 'Boss/Worker EventLoop、TCP 粘包拆包帧解码、M:N 虚拟线程挂载与阻塞卸载对比。',
        targetTopic: 'netty',
        targetAnchor: 'netty-reactor',
      },
      {
        title: 'Java AI 工程化：Spring AI / LangChain4j 与 RAG 全链路？',
        priority: 'P2 进阶',
        summary: '文档分块（Chunking）、Embedding 向量化、HNSW 相似检索、Rerank 与 Token 成本可观测。',
        targetTopic: 'ai',
        targetAnchor: 'spring-ai-rag',
      },
    ],
  },
];

interface InterviewRoadmapProps {
  onNavigateTopic: (topic: TopicId, anchor?: string) => void;
}

export function InterviewRoadmap({ onNavigateTopic }: InterviewRoadmapProps) {
  const allV1Items = ROADMAP_STAGES.flatMap((s) => s.items);
  const completedV1Count = allV1Items.filter((i) => Boolean(i.targetTopic)).length;
  const totalV1Count = allV1Items.length;

  const allV2Items = V2_JD_STAGES.flatMap((s) => s.items);
  const completedV2Count = allV2Items.filter((i) => Boolean(i.targetTopic)).length;

  return (
    <div id="roadmap" className="max-w-[1320px] mx-auto px-6 py-12">
      {/* Header */}
      <div className="max-w-3xl mb-8">
        <div className="text-xs font-medium text-[#64748B] mb-2">
          经典 + 真实 JD 双轨交互路线图
        </div>
        <h1 className="text-[clamp(1.9rem,3.4vw,2.9rem)] font-bold tracking-tight leading-[1.15] text-[#0F172A] [text-wrap:balance]">
          按面试频率与真实 JD 缺口组织的扩展地图
        </h1>
        <p className="mt-3 text-[15px] leading-[1.7] text-[#475569] max-w-[68ch]">
          第一版（阶段 01–04）已完成经典内功 100% 闭环；经过对真实招聘需求与全球调研数据的审计，
          我们新增了面向工程与分布式的第二版缺口攻坚路线（阶段 05–08）。
        </p>
      </div>

      {/* Progress Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-6 py-4 px-5 mb-10 bg-white border border-[#E2E6EC] rounded-lg">
        <div>
          <div className="text-xs text-[#64748B]">v1 经典基础版</div>
          <div className="mt-1 text-xl font-semibold font-mono tabular-nums text-[#0F766E]">
            100%（{completedV1Count} / {totalV1Count}）
          </div>
          <div className="text-[11px] text-[#64748B] mt-0.5">13 大交互模块已上线</div>
        </div>
        <div>
          <div className="text-xs text-[#64748B]">v2 JD 缺口扩展版</div>
          <div className="mt-1 text-xl font-semibold font-mono tabular-nums text-[#0F766E]">
            100%（{completedV2Count} / {allV2Items.length}）
          </div>
          <div className="text-[11px] text-[#64748B] mt-0.5">三波 9 大 JD 缺口实验已全部收官</div>
        </div>
        <div>
          <div className="text-xs text-[#64748B]">双轨总专题规划</div>
          <div className="mt-1 text-xl font-semibold font-mono tabular-nums text-[#1D4ED8]">
            {totalV1Count + allV2Items.length} 项核心问题
          </div>
          <div className="text-[11px] text-[#64748B] mt-0.5">从开场八股贯通到生产架构</div>
        </div>
        <div className="flex items-center sm:justify-end">
          <button
            type="button"
            onClick={() => onNavigateTopic('jd', 'jd-gap')}
            className="px-3.5 py-2 rounded-md border border-[#1D4ED8] text-[#1D4ED8] hover:bg-[#1D4ED8] hover:text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap"
          >
            查看 JD 缺口审计数据
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* V1 Stages */}
      <div className="space-y-8">
        {ROADMAP_STAGES.map((stage) => (
          <section
            key={stage.stage}
            className="bg-white border border-[#E2E6EC] rounded-lg overflow-hidden"
          >
            <div className="px-6 py-4 bg-[#F8FAFC] border-b border-[#E2E6EC]">
              <div className="text-xs font-mono text-[#0F766E] font-medium">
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

      {/* V2 JD-Driven Expansion Section */}
      <div id="roadmap-v2" className="mt-14 pt-10 border-t border-[#E2E6EC]">
        <div className="max-w-3xl mb-6">
          <div className="text-xs font-mono font-semibold text-[#B91C1C] mb-1">
            v2 扩展规划 · 基于真实 JD 缺口审计排序
          </div>
          <h2 className="text-xl font-bold text-[#0F172A]">
            从「八股底层」迈向「真实工程与架构现场」
          </h2>
          <p className="mt-2 text-sm text-[#475569] leading-relaxed">
            下列 9 项专题严格按照「招聘 JD 高频度 × v1 覆盖盲区」排序，优先补齐数据库事务、缓存灾难、Spring 微服务、消息可靠性与云原生/AI 工程化。
          </p>
        </div>

        <div className="space-y-8">
          {V2_JD_STAGES.map((stage) => (
            <section
              key={stage.stage}
              className="bg-white border border-[#E2E6EC] rounded-lg overflow-hidden"
            >
              <div className="px-6 py-4 bg-[#F8FAFC] border-b border-[#E2E6EC]">
                <div className="text-xs font-mono text-[#1D4ED8] font-medium">
                  {stage.stage}
                </div>
                <h3 className="text-base font-bold text-[#0F172A] mt-0.5">{stage.title}</h3>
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
                              JD 驱动规划中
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
    </div>
  );
}
