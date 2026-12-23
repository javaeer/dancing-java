/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type { TopicId } from './topics';

export type SourceType = 'spec' | 'production-pattern' | 'rehearsal' | 'model';
export type ReadingTier = 'quick' | 'standard' | 'deep';

export interface TopicSource {
  label: string;
  ref: string;
}

export interface TopicEnrichment {
  sourceType: SourceType;
  tier: ReadingTier;
  tldr: [string, string, string];
  sources: TopicSource[];
  nextTopics: TopicId[];
}

export const SOURCE_TYPE_META: Record<
  SourceType,
  { label: string; desc: string; className: string }
> = {
  spec: {
    label: '源码/规范核验',
    desc: '核心机制对应公开源码、RFC、JEP 或官方文档',
    className: 'border-[#BFDBFE] bg-[#EFF6FF] text-[#1D4ED8]',
  },
  'production-pattern': {
    label: '通用生产模式',
    desc: '基于公开工程实践与常见生产故障模式总结',
    className: 'border-[#99F6E4] bg-[#F0FDFA] text-[#0F766E]',
  },
  rehearsal: {
    label: '演练/验证方案',
    desc: '聚焦测试、对账、回滚与可证伪验证流程',
    className: 'border-[#FDE68A] bg-[#FFFBEB] text-[#B45309]',
  },
  model: {
    label: '原理模型',
    desc: '用于建立心智模型的简化仿真与结构拆解',
    className: 'border-[#E2E6EC] bg-[#F8FAFC] text-[#475569]',
  },
};

export const TIER_META: Record<
  ReadingTier,
  { label: string; desc: string; className: string }
> = {
  quick: {
    label: '速览入门',
    desc: '适合快速建立直觉与排查主线',
    className: 'border-[#E2E6EC] bg-white text-[#475569]',
  },
  standard: {
    label: '工程进阶',
    desc: '包含机制对比、常见陷阱与权衡',
    className: 'border-[#BFDBFE] bg-[#EFF6FF]/60 text-[#1D4ED8]',
  },
  deep: {
    label: '生产深挖',
    desc: '覆盖底层约束、故障定位与验证策略',
    className: 'border-[#CBD5E1] bg-[#0F172A] text-white',
  },
};

/**
 * 全站 65 个学习专题的公开通用口径元数据：
 * - 60 秒首屏速览（3 条核心结论）
 * - 内容来源类型（避免混淆为个人履历声明）
 * - 阅读梯度（quick / standard / deep）
 * - 可核验官方文档/源码/RFC/JEP 出处
 * - 下一步推荐学习链路
 */
export const TOPIC_ENRICHMENT: Partial<Record<TopicId, TopicEnrichment>> = {
  // === Core (14) ===
  hashmap: {
    sourceType: 'spec',
    tier: 'quick',
    tldr: [
      'JDK 8+ 使用数组 + 链表 + 红黑树；哈希扰动将高 16 位异或到低 16 位减少短掩码碰撞。',
      '容量保持 2 的幂使取模等价于 (n - 1) & hash，并在扩容时靠高位 bit 判断原地留桶或迁移 +oldCap。',
      '桶链长 ≥ 8 且数组容量 ≥ 64 才会树化；使用可变对象作 Key 会破坏 equals/hashCode 契约导致查不到值。',
    ],
    sources: [
      { label: 'OpenJDK HashMap.java', ref: 'java.util.HashMap (JDK 17/21)' },
      { label: 'Oracle Java Docs', ref: 'Map & Object.hashCode() Contract' },
    ],
    nextTopics: ['concurrent', 'linked', 'treemap'],
  },
  concurrent: {
    sourceType: 'spec',
    tier: 'deep',
    tldr: [
      'JDK 8 放弃 Segment 分段锁，改为 CAS + 单桶 synchronized（锁头节点）以降低锁粒度与内存开销。',
      '扩容时通过 ForwardingNode 与 transferIndex 支持多线程协作迁移，同时读写无全局停顿。',
      'size() 估算使用 CounterCell 分片计数（类似 LongAdder）缓解热点 CAS 竞争。',
    ],
    sources: [
      { label: 'OpenJDK ConcurrentHashMap.java', ref: 'java.util.concurrent.ConcurrentHashMap' },
    ],
    nextTopics: ['aqs', 'volatile', 'threadpool'],
  },
  linked: {
    sourceType: 'spec',
    tier: 'quick',
    tldr: [
      '继承 HashMap 并在节点上维护双向链表，支持按插入顺序或访问顺序（accessOrder）迭代。',
      '覆写 removeEldestEntry 即可用极少代码实现单线程 LRU 淘汰策略。',
      'LinkedHashMap 本身非线程安全，并发场景应结合同步控制或专业本地缓存（如 Caffeine）。',
    ],
    sources: [
      { label: 'OpenJDK LinkedHashMap.java', ref: 'java.util.LinkedHashMap' },
    ],
    nextTopics: ['hashmap', 'rediscache', 'treemap'],
  },
  treemap: {
    sourceType: 'spec',
    tier: 'standard',
    tldr: [
      'TreeMap 基于红黑树实现有序映射，查询/插入/删除最坏时间复杂度稳定在 O(log n)。',
      '通过左旋、右旋与节点变色维持“黑高一致、无连续红节点”等平衡约束。',
      '需要范围查询（subMap/floorKey/ceilingKey）时优先 TreeMap 或跳表（ConcurrentSkipListMap）。',
    ],
    sources: [
      { label: 'OpenJDK TreeMap.java', ref: 'java.util.TreeMap' },
    ],
    nextTopics: ['hashmap', 'mysql', 'lsmtree'],
  },
  threadpool: {
    sourceType: 'spec',
    tier: 'standard',
    tldr: [
      '执行顺序固定为：核心线程 → 有界任务队列 → 最大线程 → 拒绝策略，队列无界会导致 maxPoolSize 永不生效。',
      'IO 密集与 CPU 密集业务应线程池隔离，避免慢依赖拖垮整个服务线程池。',
      '生产必须显式指定有界队列、可识别线程名与拒绝告警，严禁直接依赖 Executors 无界默认工厂。',
    ],
    sources: [
      { label: 'OpenJDK ThreadPoolExecutor.java', ref: 'java.util.concurrent.ThreadPoolExecutor' },
    ],
    nextTopics: ['aqs', 'springpitfalls', 'resilience'],
  },
  aqs: {
    sourceType: 'spec',
    tier: 'deep',
    tldr: [
      'AQS 以 volatile int state 与 CLH 双向等待队列为骨架，支撑 ReentrantLock、Semaphore、CountDownLatch 等组件。',
      '公平锁每次入队前检查 hasQueuedPredecessors，非公平锁允许插队 CAS 以换取更高吞吐。',
      'Condition 条件队列与同步队列分离，await 释放锁并转入等待，signal 将节点移回同步队列争抢锁。',
    ],
    sources: [
      { label: 'Doug Lea AQS Paper', ref: 'The java.util.concurrent Synchronizer Framework' },
      { label: 'OpenJDK AbstractQueuedSynchronizer', ref: 'java.util.concurrent.locks' },
    ],
    nextTopics: ['sync', 'volatile', 'threadpool'],
  },
  sync: {
    sourceType: 'spec',
    tier: 'standard',
    tldr: [
      'HotSpot 在对象头 Mark Word 记录锁状态，从无锁经轻量级锁（CAS 自旋）到重量级锁（ObjectMonitor）。',
      'JDK 15+ 默认废弃偏向锁（JEP 374），因为现代高并发应用的撤销偏向成本常大于收益。',
      'JDK 21 下 synchronized 曾导致虚拟线程 pinning，JDK 24（JEP 491）已解除这一限制。',
    ],
    sources: [
      { label: 'JEP 374', ref: 'Disable and Deprecate Biased Locking' },
      { label: 'JEP 491', ref: 'Synchronize Virtual Threads without Pinning' },
    ],
    nextTopics: ['aqs', 'netty', 'volatile'],
  },
  volatile: {
    sourceType: 'spec',
    tier: 'standard',
    tldr: [
      'volatile 保证可见性与禁止特定重排序（内存屏障），但不保证复合操作（如 i++）的原子性。',
      'JMM 通过 happens-before 规则定义跨线程读写可见性，涵盖程序顺序、锁、volatile、线程启动/终结。',
      '双重检查锁（DCL）单例必须给实例引用加 volatile，防止对象半初始化引用被其他线程看到。',
    ],
    sources: [
      { label: 'JLS Chapter 17', ref: 'Java Memory Model (Threads and Locks)' },
    ],
    nextTopics: ['aqs', 'concurrent', 'threadlocal'],
  },
  threadlocal: {
    sourceType: 'spec',
    tier: 'standard',
    tldr: [
      'ThreadLocal 数据实际存储在当前线程的 ThreadLocalMap 中，Entry Key 是弱引用但 Value 是强引用。',
      '线程池线程长期复用，若不调用 remove()，既会造成 Value 内存泄漏，也会造成跨请求脏上下文串数据。',
      '异步/虚拟线程场景推荐结合上下文传递装饰器或 JDK Scoped Values 避免继承泄漏。',
    ],
    sources: [
      { label: 'OpenJDK ThreadLocal.java', ref: 'java.lang.ThreadLocal' },
      { label: 'JEP 487/506', ref: 'Scoped Values' },
    ],
    nextTopics: ['multitenant', 'obs', 'javamodern'],
  },
  classloader: {
    sourceType: 'spec',
    tier: 'standard',
    tldr: [
      '双亲委派优先交由父加载器加载，保护核心 API 不被篡改；相同全限定名由不同加载器加载视为不同类。',
      'JDBC SPI 通过线程上下文类加载器（TCCL）打破双亲委派；Tomcat/插件框架则隔离不同应用依赖版本。',
      '动态加载或频繁热部署需关注 Metaspace 占用与类加载器引用残留导致的卸载失败。',
    ],
    sources: [
      { label: 'JVMS Chapter 5', ref: 'Loading, Linking, and Initializing' },
    ],
    nextTopics: ['jvm', 'ext', 'docker'],
  },
  jvm: {
    sourceType: 'spec',
    tier: 'deep',
    tldr: [
      'G1 与 ZGC 均采用并发标记，三色标记需靠写屏障（SATB 或读屏障染色指针）消除并发漏标风险。',
      'GC 调优先看分配速率、晋升速率与 STW 分位耗时，而不是盲目套用过期参数模板。',
      '在容器内需关注堆外内存（Metaspace、DirectBuffer、线程栈）总和与 cgroup limit 的安全余量。',
    ],
    sources: [
      { label: 'JEP 439', ref: 'Generational ZGC' },
      { label: 'HotSpot GC Tuning Guide', ref: 'Oracle JDK Documentation' },
    ],
    nextTopics: ['linuxoffheap', 'k8sadv', 'docker'],
  },
  tcp: {
    sourceType: 'spec',
    tier: 'standard',
    tldr: [
      'TCP 面向字节流无消息边界；三次握手防历史失效连接，TIME_WAIT（2MSL）防止旧报文串入新连接并确保 ACK 到达。',
      'TLS 1.3 将完整握手缩减至 1-RTT（甚至 0-RTT），大幅降低移动端与跨机房建连延迟。',
      '大量短连接易耗尽本地端口并推高 TIME_WAIT，生产应优先启用 Keep-Alive 与 HTTP/2 复用连接。',
    ],
    sources: [
      { label: 'RFC 9293', ref: 'Transmission Control Protocol (TCP)' },
      { label: 'RFC 8446', ref: 'The Transport Layer Security (TLS) Protocol Version 1.3' },
    ],
    nextTopics: ['netty', 'longconn', 'gateway'],
  },
  linuxoffheap: {
    sourceType: 'spec',
    tier: 'deep',
    tldr: [
      'Linux 进程实际内存 RSS 包含堆、Metaspace、线程栈、DirectBuffer 与 malloc 分配的 Native 内存。',
      'epoll 通过事件就绪队列避免 select/poll 的 O(n) 扫描，支撑高并发长连接；零拷贝（sendfile/mmap）减少内核态拷贝。',
      '排查“Java 没报 OOM 却被杀”应优先检查 cgroup memory.events、dmesg 与 jemalloc/NMT 堆外分布。',
    ],
    sources: [
      { label: 'OpenJDK NMT Docs', ref: 'Native Memory Tracking' },
      { label: 'Linux man-pages', ref: 'epoll(7) & cgroups(7)' },
    ],
    nextTopics: ['jvm', 'k8sadv', 'docker'],
  },
  javamodern: {
    sourceType: 'spec',
    tier: 'quick',
    tldr: [
      'Record、Sealed Class 与模式匹配让领域 DTO 和状态分支更紧凑且可被编译器穷尽检查。',
      '虚拟线程（JEP 444）用极低成本表达阻塞式并发，适合高并发 IO 场景，但需避开无界线程数打爆下游池。',
      'Structured Concurrency 与 Scoped Values 补齐了异步子任务生命周期与上下文安全传递短板。',
    ],
    sources: [
      { label: 'JEP 444', ref: 'Virtual Threads' },
      { label: 'JEP 441', ref: 'Pattern Matching for switch' },
    ],
    nextTopics: ['netty', 'threadpool', 'docker'],
  },

  // === Middleware (17) ===
  mysql: {
    sourceType: 'spec',
    tier: 'quick',
    tldr: [
      'InnoDB 采用聚簇索引，二级索引叶子存主键；主键有序紧凑（如递增或趋势有序）可减少页分裂。',
      'B+ 树将大量索引键压入 16KB 数据页，数千万行通常仅需 3~4 层 IO 即可定位记录。',
      '避免在业务里盲目使用无序 UUID 作 InnoDB 主键，也警惕二级索引未覆盖列时的频繁随机回表。',
    ],
    sources: [
      { label: 'MySQL 8.0 Reference Manual', ref: 'InnoDB Index & Page Structure' },
    ],
    nextTopics: ['sqlplan', 'mvcc', 'mysqlengine'],
  },
  sqlplan: {
    sourceType: 'production-pattern',
    tier: 'deep',
    tldr: [
      '调优看真实执行：EXPLAIN ANALYZE 揭示预估行数偏差、回表次数与实际耗时分布。',
      '索引失效高频原因包括隐式类型转换、列上套函数、违背最左前缀与高回表率退化为全扫。',
      '深分页应改写为游标分页或覆盖索引延迟关联，减少大量被丢弃的随机回表 IO。',
    ],
    sources: [
      { label: 'MySQL 8.0 Reference Manual', ref: 'EXPLAIN & Optimizer Switch' },
    ],
    nextTopics: ['zerodowntime', 'flyway', 'sharding'],
  },
  zerodowntime: {
    sourceType: 'production-pattern',
    tier: 'deep',
    tldr: [
      '大表变更遵循 Expand-Contract：先加新列/影子表并双写兼容，老版本全下线后再清理旧结构。',
      '执行 DDL 必设会话级 lock_wait_timeout，避免遇长事务阻塞 MDL 锁造成全表雪崩。',
      '变更工具（gh-ost / pt-osc）可限速暂停并守住主从延迟，代价是临时双倍磁盘与 binlog 压力。',
    ],
    sources: [
      { label: 'MySQL 8.0 Online DDL', ref: 'InnoDB Online DDL Operations' },
      { label: 'GitHub gh-ost Docs', ref: 'Triggerless Online Schema Migration' },
    ],
    nextTopics: ['flyway', 'release', 'datavalidate'],
  },
  mvcc: {
    sourceType: 'spec',
    tier: 'deep',
    tldr: [
      'InnoDB 通过隐藏列 trx_id/roll_pointer、Undo Log 版本链与 ReadView 实现无锁快照读。',
      'RC 隔离级别每次 SELECT 生成新 ReadView，RR 级别沿用事务内第一次读的 ReadView。',
      'RR 下当前读（FOR UPDATE / UPDATE）配合间隙锁（Next-Key Lock）抑制幻读，但也更易引发锁等待与死锁。',
    ],
    sources: [
      { label: 'MySQL 8.0 Reference Manual', ref: 'InnoDB Multi-Versioning & Locking' },
    ],
    nextTopics: ['mysqlengine', 'sqlplan', 'disttx'],
  },
  mysqlengine: {
    sourceType: 'spec',
    tier: 'deep',
    tldr: [
      '写操作先写 WAL（redo log）保证持久性，再异步刷脏页提升随机写性能；undo log 保障回滚与 MVCC。',
      'binlog 用于归档与主从复制，两阶段提交（prepare/commit）确保 redo log 与 binlog 崩溃恢复一致。',
      'Buffer Pool 与双写缓冲（Doublewrite）分别解决内存加速与 16KB 页部分写坏问题。',
    ],
    sources: [
      { label: 'MySQL 8.0 Reference Manual', ref: 'InnoDB Architecture & Doublewrite Buffer' },
    ],
    nextTopics: ['mvcc', 'lsmtree', 'zerodowntime'],
  },
  postgres: {
    sourceType: 'spec',
    tier: 'standard',
    tldr: [
      'PostgreSQL MVCC 将新旧版本同存堆表，靠 VACUUM 回收死元组并防事务 ID 回卷。',
      'JSONB + GIN 索引适合半结构化属性检索，pgvector HNSW 则将关系数据与向量召回融于一库。',
      '高频更新场景需重点关注 autovacuum 频率与表膨胀，避免无索引宽更新拖垮 IO。',
    ],
    sources: [
      { label: 'PostgreSQL Docs', ref: 'MVCC & Routine Vacuuming' },
      { label: 'pgvector Documentation', ref: 'HNSW & IVFFlat Indexing' },
    ],
    nextTopics: ['flyway', 'ai', 'lsmtree'],
  },
  lsmtree: {
    sourceType: 'model',
    tier: 'deep',
    tldr: [
      'LSM 将随机写转化为顺序追加 WAL + 内存 MemTable，满阈值后刷盘为不可变 SSTable。',
      '读路径需合并内存表与多层 SSTable，借助布隆过滤器与稀疏索引降低无效磁盘 IO。',
      '核心权衡是写放大、读放大与空间放大（Compaction 策略：Size-Tiered vs Leveled）。',
    ],
    sources: [
      { label: 'RocksDB Wiki', ref: 'Compaction & Bloom Filters' },
    ],
    nextTopics: ['raft', 'olap', 'mysql'],
  },
  raft: {
    sourceType: 'spec',
    tier: 'deep',
    tldr: [
      'Raft 把共识拆解为领导者选举、日志复制与安全性约束，强调可理解性与单主有序提交。',
      '多数派 Quorum 提交保证任意两个多数派必有交集，网络分区下仅拥有多数派的一侧可继续写入。',
      '线性一致读（ReadIndex / Lease Read）避免退化为绕过共识读到旧主陈旧数据。',
    ],
    sources: [
      { label: 'Raft Paper', ref: 'In Search of an Understandable Consensus Algorithm' },
    ],
    nextTopics: ['distlock', 'sharding', 'lsmtree'],
  },
  sharding: {
    sourceType: 'production-pattern',
    tier: 'deep',
    tldr: [
      '先评估归档、索引与读写分离，确有单库写/容量/DDL 瓶颈再考虑水平分库分表。',
      '分片键必须贴合最高频点查与归属维度，规避跨片广播扫描、深分页与热点倾斜。',
      '平滑迁移依赖“双写 + 校验脚本 + 回滚预案”，并提前验证是否真的需要上线切换。',
    ],
    sources: [
      { label: 'Apache ShardingSphere Docs', ref: 'Data Sharding & Migration' },
    ],
    nextTopics: ['datavalidate', 'distid', 'zerodowntime'],
  },
  distid: {
    sourceType: 'model',
    tier: 'standard',
    tldr: [
      '分布式 ID 核心权衡维度：全局唯一、趋势递增、信息暴露、时钟依赖与中心节点高可用。',
      'Snowflake 无中心吞吐高但必须处理时钟回拨与 workerId 分配冲突。',
      '号段模式（Leaf-Segment）用 DB 批取缓存彻底解耦时钟依赖，适合高并发订单主链。',
    ],
    sources: [
      { label: 'RFC 9562', ref: 'Universally Unique IDentifiers (UUIDv7)' },
    ],
    nextTopics: ['sharding', 'mysql', 'datavalidate'],
  },
  redis: {
    sourceType: 'spec',
    tier: 'standard',
    tldr: [
      'Redis 主线程单线程执行命令，靠内存操作、epoll 与高效数据结构（SDS/SkipList/Listpack）实现高吞吐。',
      'RDB/AOF 持久化与主从同步时，fork 写时复制（CoW）和磁盘慢写可能带来瞬时毛刺。',
      '大 Key 删除与遍历必须使用 UNLINK / SCAN 分批执行，严禁生产直接执行 KEYS *。',
    ],
    sources: [
      { label: 'Redis Documentation', ref: 'Data Types, Persistence & Pipelining' },
    ],
    nextTopics: ['rediscache', 'distlock', 'linuxoffheap'],
  },
  rediscache: {
    sourceType: 'production-pattern',
    tier: 'deep',
    tldr: [
      '穿透靠空值缓存/布隆过滤，击穿靠互斥锁或逻辑过期，雪崩靠 TTL 随机抖动与高可用集群。',
      '更新策略优先“先更 DB 再删缓存”配合异步重试，若一致性苛刻需评估延迟双删或 binlog 订阅。',
      '多级缓存（Caffeine + Redis）能挡住热点 Key 倾斜，但必须明确容忍短时本地陈旧窗口。',
    ],
    sources: [
      { label: 'Redis Documentation', ref: 'Client-side Caching & Memory Optimization' },
    ],
    nextTopics: ['redis', 'seckill', 'resilience'],
  },
  es: {
    sourceType: 'spec',
    tier: 'standard',
    tldr: [
      'Elasticsearch 底层是 Lucene 不可变段（Segment）+ 倒排索引；refresh 控制近实时可见，flush 刷盘持久化。',
      '多维度自由检索与聚合交给 ES，但事务主数据与强一致状态必须留在关系数据库。',
      '深分页（from + size）内存爆炸，应改用 search_after 游标并严格控制分片大小与数量。',
    ],
    sources: [
      { label: 'Elastic Docs', ref: 'Shards, Segments & Deep Pagination' },
    ],
    nextTopics: ['olap', 'mysql', 'mq'],
  },
  mq: {
    sourceType: 'production-pattern',
    tier: 'deep',
    tldr: [
      '消息可靠性需三端联动：生产者确认、Broker 多副本刷盘、消费者手动 ACK + 业务幂等。',
      'Kafka 擅长高吞吐日志流与回放，RabbitMQ/RocketMQ 更擅长灵活路由、延迟与死信编排。',
      '积压处置先判瓶颈（扩并发/清毒丸/降级下游），注意分区或队列数决定并发扩容上限。',
    ],
    sources: [
      { label: 'Apache Kafka Docs', ref: 'Delivery Semantics & Replication' },
      { label: 'Apache RocketMQ Docs', ref: 'Transaction & Delay Messages' },
    ],
    nextTopics: ['rabbitmq', 'disttx', 'asyncjob'],
  },
  rabbitmq: {
    sourceType: 'production-pattern',
    tier: 'standard',
    tldr: [
      'RabbitMQ 核心优势在于灵活的 Exchange/RoutingKey 路由（direct / topic / fanout）。',
      '消费者必须配置合理的 prefetch 与手动 ACK；prefetch 过大会让单个慢实例囤积大量消息导致失衡。',
      '延迟与异常隔离常组合 TTL + 死信交换机（DLX）或延迟插件，消费端仍需幂等去重表兜底。',
    ],
    sources: [
      { label: 'RabbitMQ Documentation', ref: 'AMQP Concepts, Prefetch & Dead Letter Exchanges' },
    ],
    nextTopics: ['mq', 'asyncjob', 'disttx'],
  },
  storage: {
    sourceType: 'production-pattern',
    tier: 'standard',
    tldr: [
      '大文件优先客户端预签名直传对象存储，避免业务网关被上传流量打满且防止暴露长期密钥。',
      '业务表只存对象键（objectKey）与哈希元数据；下载使用短时预签名地址 + 权限校验防止越权。',
      '结合分片断点续传、内容魔数校验（非扩展名）与定时孤儿文件清理才能构成完整文件链路。',
    ],
    sources: [
      { label: 'AWS S3 API Docs', ref: 'Multipart Upload & Presigned URLs' },
      { label: 'MinIO Docs', ref: 'Object Lifecycle & Bucket Policies' },
    ],
    nextTopics: ['security', 'asyncjob', 'multitenant'],
  },
  olap: {
    sourceType: 'model',
    tier: 'standard',
    tldr: [
      '列式存储 + 向量化执行显著降低宽表分析扫描 IO，是 ClickHouse/Doris/StarRocks 的性能底座。',
      'Flink 处理无界流关注 Event Time、Watermark 乱序容忍与 Checkpoint 状态一致恢复。',
      '实时数仓通常按 ODS/DWD/ADS 分层，严禁将高并发点查或事务更新直接打进纯分析引擎。',
    ],
    sources: [
      { label: 'Apache Flink Docs', ref: 'Event Time, Watermarks & Checkpointing' },
    ],
    nextTopics: ['mq', 'lsmtree', 'es'],
  },

  // === Distributed (11) ===
  spring: {
    sourceType: 'spec',
    tier: 'quick',
    tldr: [
      'IoC 容器通过 BeanDefinition 解析、实例化、属性填充与初始化回调完成对象装配。',
      '三级缓存解决的是单例 setter/字段循环依赖（并提前暴露 AOP 代理），构造器循环依赖无法自动解开。',
      'AOP 动态代理分 JDK 接口代理与 CGLIB 子类代理，final 方法与内部自调用不会被代理增强。',
    ],
    sources: [
      { label: 'Spring Framework Docs', ref: 'IoC Container & AOP Proxies' },
    ],
    nextTopics: ['springpitfalls', 'security', 'ext'],
  },
  springpitfalls: {
    sourceType: 'production-pattern',
    tier: 'deep',
    tldr: [
      '@Transactional 失效常见于自调用、非 public、吞异常、以及抛出受检异常未设 rollbackFor。',
      '事务内夹带远程 HTTP/IO 会长时间占满数据库连接池，造成隐蔽的全站雪崩。',
      '使用 @Async 必须显式配置有界线程池；集成测试要慎用外层 @Transactional 掩盖真实提交与锁问题。',
    ],
    sources: [
      { label: 'Spring Framework Docs', ref: 'Transaction Management & Declarative Pitfalls' },
    ],
    nextTopics: ['testpyramid', 'spring', 'mvcc'],
  },
  security: {
    sourceType: 'spec',
    tier: 'deep',
    tldr: [
      'OAuth 2.1 强调 Authorization Code + PKCE，淘汰存在泄漏风险的 Implicit 与密码模式。',
      'JWT 无状态易扩展但难即时吊销；推荐短 Access Token + 可轮换 Refresh Token 与双 kid JWKS 平滑换钥。',
      '认证（你是谁）之外还需严格授权（你能看哪条数据），重点防范 IDOR 水平越权与缺失租户条件。',
    ],
    sources: [
      { label: 'IETF OAuth 2.1 Draft', ref: 'OAuth 2.1 Authorization Framework' },
      { label: 'OWASP API Security Top 10', ref: 'Broken Object Level Authorization (BOLA)' },
    ],
    nextTopics: ['gateway', 'multitenant', 'storage'],
  },
  gov: {
    sourceType: 'production-pattern',
    tier: 'standard',
    tldr: [
      '注册发现应区分 CP/AP 取向：AP（如 Nacos AP/Eureka）优先保可用，服务实例需配合健康摘除与本地缓存兜底。',
      '超时传播要呈漏斗递减（上游总超时 > 下游子超时之和），否则会出现上游已放弃而下游仍在空算。',
      '多环境配置与流量标签灰度应与发布体系联动，避免脏路由与跨环境误调用。',
    ],
    sources: [
      { label: 'Nacos Docs', ref: 'Service Discovery & Dynamic Configuration' },
    ],
    nextTopics: ['gateway', 'resilience', 'release'],
  },
  protobuf: {
    sourceType: 'spec',
    tier: 'standard',
    tldr: [
      'Protobuf 以 Tag-Length-Value 二进制编码与 Varint 压缩大幅降低报文体积与反序列化开销。',
      '向后兼容核心法则：永不复用或修改已有字段编号，删除字段使用 reserved 占位。',
      'gRPC 基于 HTTP/2 多路复用支持 Unary 与流式 RPC，适合高频率内部服务通信；对外仍常配 JSON 网关。',
    ],
    sources: [
      { label: 'Protocol Buffers Guide', ref: 'Encoding & Updating A Message Type' },
      { label: 'gRPC Documentation', ref: 'Core Concepts & Deadlines' },
    ],
    nextTopics: ['gateway', 'tcp', 'netty'],
  },
  distlock: {
    sourceType: 'production-pattern',
    tier: 'standard',
    tldr: [
      '分布式锁必须满足互斥、可释放（超时/WatchDog）、仅锁持有者可解锁（Lua 比对 Token）。',
      'GC 停顿或网络抖动仍可能使租约过期导致双持锁，关键资产写入必须结合数据库 fencing token / 乐观锁兜底。',
      '避免用单一全局锁包住耗时 IO，优先缩减临界区或改用分片锁、唯一约束去重。',
    ],
    sources: [
      { label: 'Martin Kleppmann', ref: 'How to do distributed locking (Fencing Tokens)' },
    ],
    nextTopics: ['raft', 'disttx', 'rediscache'],
  },
  disttx: {
    sourceType: 'production-pattern',
    tier: 'deep',
    tldr: [
      '分布式事务在性能与一致性间取舍：高频主链路优先本地消息表/异步事件 + 幂等对账，慎用全局长锁。',
      'TCC 必须处理幂等、空回滚与防悬挂三类网络乱序异常。',
      '对账（T+1 或准实时）是分布式资金与库存正确性的最后一道防线，而不是事后补丁。',
    ],
    sources: [
      { label: 'Apache Seata Docs', ref: 'AT, TCC & Saga Modes' },
    ],
    nextTopics: ['datavalidate', 'mq', 'distlock'],
  },
  ext: {
    sourceType: 'model',
    tier: 'standard',
    tldr: [
      '随着业务分支与客户差异增长，硬编码 if-else 会迅速腐蚀核心域，需引入 SPI、策略注册或插件点隔离变化。',
      '扩展点应明确输入输出契约、超时隔离与降级兜底，防止单一扩展实现拖垮主流程。',
      '不要过度设计：只有真实出现第二、第三种稳定变体时再抽取扩展机制。',
    ],
    sources: [
      { label: 'Oracle Java Docs', ref: 'java.util.ServiceLoader (SPI)' },
    ],
    nextTopics: ['ddd', 'multitenant', 'classloader'],
  },
  ddd: {
    sourceType: 'model',
    tier: 'standard',
    tldr: [
      'DDD 价值在于用限界上下文隔离语言与模型边界，而非机械套用四层包目录结构。',
      '聚合根守住业务不变量并控制事务边界；跨聚合协作优先领域事件异步解耦。',
      '防腐层（ACL）隔离外部/遗留系统模型变动，防止上游脏概念渗透核心业务。',
    ],
    sources: [
      { label: 'Eric Evans', ref: 'Domain-Driven Design: Tackling Complexity' },
    ],
    nextTopics: ['ext', 'multitenant', 'sysdesign'],
  },
  multitenant: {
    sourceType: 'production-pattern',
    tier: 'deep',
    tldr: [
      '多租户隔离有独立库、独立 Schema、共享表加 tenant_id 三档，本质是在隔离合规与运维成本之间取舍。',
      '串数据五高频坑：SQL 漏 where、缓存 Key 不含租户、异步线程丢上下文、批量导出越权与 IDOR。',
      '定制需求严禁长期拉出多条客户分支，优先用元数据扩展、SPI 扩展点与 Feature Flag 收敛主干。',
    ],
    sources: [
      { label: 'OWASP Multi-Tenant Guidance', ref: 'Tenant Isolation & Access Control' },
      { label: 'MyBatis-Plus Docs', ref: 'TenantLineInnerInterceptor' },
    ],
    nextTopics: ['security', 'sharding', 'ext'],
  },
  gateway: {
    sourceType: 'production-pattern',
    tier: 'standard',
    tldr: [
      '现代 API 网关（Spring Cloud Gateway / Envoy）基于非阻塞事件循环，相比阻塞式 Zuul 1 更抗下游慢响应。',
      '网关聚焦路由、统一鉴权/身份透传、限流熔断与观测入口，避免堆入复杂业务编排与大报文聚合。',
      '超时与重试必须单点归属：网关与下游客户端同时开启重试会成倍放大流量并制造重试风暴。',
    ],
    sources: [
      { label: 'Spring Cloud Gateway Docs', ref: 'Reactive Filters & Route Predicates' },
    ],
    nextTopics: ['security', 'resilience', 'gov'],
  },

  // === HA & Architecture (8) ===
  seckill: {
    sourceType: 'production-pattern',
    tier: 'deep',
    tldr: [
      '核心思想是逐层漏斗削峰：静态资源 CDN 化、风控防刷、网关限流、内存/Redis 原子预扣与 MQ 异步落单。',
      '热点商品必须与普通交易隔离部署，避免单点倾斜拖垮常规核心链路。',
      '最终正确性依赖原子扣减、未支付超时回收与准实时账实对账，而非只看瞬时压测峰值。',
    ],
    sources: [
      { label: 'AWS Architecture Center', ref: 'Flash Sale & Queue-Based Load Leveling' },
    ],
    nextTopics: ['rediscache', 'capacity', 'resilience'],
  },
  multiregion: {
    sourceType: 'model',
    tier: 'deep',
    tldr: [
      '异地多活核心在于按单元（Cell / User Shard）切分流量，避免跨地域强同步读写拖高全部延迟。',
      '异地数据库同步存在物理光速延迟窗口，必须明确哪些数据允许最终一致、哪些必须中心化归属。',
      '没有完整切流演练的多活方案等于纸上预案；RPO/RTO 目标需与实际预算严格匹配。',
    ],
    sources: [
      { label: 'AWS Builders’ Library', ref: 'Static Stability & Cellular Architecture' },
    ],
    nextTopics: ['raft', 'resilience', 'capacity'],
  },
  resilience: {
    sourceType: 'production-pattern',
    tier: 'deep',
    tldr: [
      '排队论决定高利用率下延迟非线性爆炸；限流保护的是“最大稳定吞吐”而非放任堆积直至 OOM。',
      '舱壁隔离（线程池/连接池）与快速失败避免单个非核心慢依赖拖垮全站。',
      '严格控制多层重试叠加，优先结合重试预算（Retry Budget）与抖动退避。',
    ],
    sources: [
      { label: 'Google SRE Book', ref: 'Handling Overload & Cascading Failures' },
      { label: 'Sentinel Docs', ref: 'Flow Control & Circuit Breaking' },
    ],
    nextTopics: ['slo', 'capacity', 'playbook'],
  },
  sysdesign: {
    sourceType: 'model',
    tier: 'standard',
    tldr: [
      '系统设计拆解顺序：明确约束与 SLA → 估算读写 QPS 与存储量 → 画出核心数据流 → 指出瓶颈与权衡。',
      '推拉结合（Fan-out on Write/Read）解决社交 Feed 读写不对称；写扩散防大 V 粉丝爆炸。',
      '好的架构设计会主动说清当前方案的代价、何时失效以及下一阶段如何演进。',
    ],
    sources: [
      { label: 'Designing Data-Intensive Applications', ref: 'Partitioning, Replication & Derived Data' },
    ],
    nextTopics: ['capacity', 'multiregion', 'longconn'],
  },
  obs: {
    sourceType: 'production-pattern',
    tier: 'deep',
    tldr: [
      '可观测三大支柱（Metrics、Logs、Traces）必须通过 traceId 与统一服务名打通关联。',
      'Prometheus 严禁注入 userId/orderId/原始路径等高基数标签，否则易引发时序爆炸与 OOM。',
      '排障顺序遵循“先看用户症状（错误率/延迟），再看依赖与饱和度，最后下钻慢日志/火焰图”。',
    ],
    sources: [
      { label: 'OpenTelemetry Docs', ref: 'Traces, Metrics & Logs Correlation' },
      { label: 'Prometheus Docs', ref: 'Metric and Label Naming Best Practices' },
    ],
    nextTopics: ['slo', 'playbook', 'k8s'],
  },
  slo: {
    sourceType: 'production-pattern',
    tier: 'standard',
    tldr: [
      'SLI 面向用户体验选取（请求成功率、P95/P99 延迟、队列时效），SLO 定义周期内可接受目标。',
      '错误预算 = 1 − SLO；预算耗尽意味着必须暂停高风险发布，优先投入稳定性修复。',
      '告警优先报“用户正在受损的症状”而非“CPU 暂时高了”，并通过分级、合并与抑制治理告警疲劳。',
    ],
    sources: [
      { label: 'Google SRE Workbook', ref: 'Implementing SLOs & Alerting on SLOs' },
    ],
    nextTopics: ['obs', 'playbook', 'release'],
  },
  playbook: {
    sourceType: 'rehearsal',
    tier: 'deep',
    tldr: [
      '线上排障第一目标是“先止血恢复用户服务，再保留现场定位根因”，而非边打挂边读代码。',
      '常见止血手段按风险从小到大：关闭异常开关/降级、回滚最近发布、限流扩缩容、摘除异常节点。',
      '高质量复盘聚焦时间线、系统性漏洞与可验证改进项，坚持无指责（Blameless）工程文化。',
    ],
    sources: [
      { label: 'Google SRE Book', ref: 'Managing Incidents & Postmortem Culture' },
    ],
    nextTopics: ['slo', 'release', 'obs'],
  },
  capacity: {
    sourceType: 'rehearsal',
    tier: 'standard',
    tldr: [
      '容量估算基于最忙窗口的峰值流量与请求放大系数，切忌只拿日均 QPS 线性外推。',
      '没有真实压测基线的估算只是假设；压测数据规模、倾斜度与监控开销必须贴近生产。',
      '通过“稳态水位预留 + 弹性扩容 + 可降级开关”在成本与稳定性之间取得可控平衡。',
    ],
    sources: [
      { label: 'Google SRE Book', ref: 'Software Engineering for Capacity Planning' },
    ],
    nextTopics: ['seckill', 'resilience', 'testpyramid'],
  },

  // === Delivery & Quality (6) ===
  docker: {
    sourceType: 'production-pattern',
    tier: 'quick',
    tldr: [
      '多阶段构建把编译工具链留在构建阶段，Spring Boot 分层镜像（layertools）使改业务代码只重建最薄应用层。',
      'Alpine 使用 musl libc，与部分 JNI/字体/压缩库不兼容；生产常在 distroless 或 slim Debian JRE 间权衡。',
      '容器内 JVM 务必开启容器感知并使用 MaxRAMPercentage 预留非堆余量；私服镜像禁用可变 latest 标签。',
    ],
    sources: [
      { label: 'Docker Docs', ref: 'Multi-stage Builds & Build Cache' },
      { label: 'Spring Boot Docs', ref: 'Layered Container Images (layertools)' },
    ],
    nextTopics: ['cicd', 'release', 'k8sadv'],
  },
  release: {
    sourceType: 'production-pattern',
    tier: 'standard',
    tldr: [
      '发布是一次带门禁与观察窗的状态迁移，关键参数包括 maxSurge、maxUnavailable、readiness 与 preStop。',
      '蓝绿切流回滚极快但需双倍资源，金丝雀按比例渐进验证但对监控与会话兼容性要求更高。',
      '核心铁律：代码通常可快速回滚，但破坏性数据变更不可直接回滚，必须依赖 Expand-Contract。',
    ],
    sources: [
      { label: 'Kubernetes Docs', ref: 'Deployments & Rolling Update Strategy' },
    ],
    nextTopics: ['cicd', 'flyway', 'k8s'],
  },
  cicd: {
    sourceType: 'production-pattern',
    tier: 'standard',
    tldr: [
      'CI/CD 黄金原则是“一次构建、多环境晋升同一不可变制品”，严禁测试/预发/生产分别重新打包。',
      '环境差异仅通过配置外置（ConfigMap / 配置中心 / 环境变量）注入，并用 Git SHA 锁定可追溯版本号。',
      '把单测、类型检查、依赖漏洞扫描、镜像大小与 License 检查变成自动阻断门禁，减少人工漏审。',
    ],
    sources: [
      { label: 'The Twelve-Factor App', ref: 'III. Config & V. Build, Release, Run' },
    ],
    nextTopics: ['docker', 'release', 'testpyramid'],
  },
  flyway: {
    sourceType: 'production-pattern',
    tier: 'quick',
    tldr: [
      '数据库结构变更必须与代码同仓库版本化管理，靠严格递增命名与 Checksum 校验防止环境漂移。',
      '已执行脚本严禁原地修改；生产回退优先采用“前向修复（New Migration）”而非不可靠的 undo 脚本。',
      '结合 CI 破坏性 SQL 门禁与线上变更预演，确保大表加索引或删列不会锁死生产业务。',
    ],
    sources: [
      { label: 'Flyway Documentation', ref: 'Versioned Migrations, Checksums & Baseline' },
    ],
    nextTopics: ['zerodowntime', 'release', 'testpyramid'],
  },
  testpyramid: {
    sourceType: 'rehearsal',
    tier: 'standard',
    tldr: [
      '测试金字塔平衡反馈速度与置信度：大量快速单测兜底逻辑，适量集成/契约测试验证真实边界，少量 E2E 走通主链。',
      '事务、隔离级别、锁与复杂 SQL 语义绝不能仅靠 Mock 验证，推荐使用 Testcontainers 拉起真实数据库与中间件。',
      '警惕外层 @Transactional 测试掩盖懒加载与真实提交异常；治理 Flaky 测试需隔离时间、端口与脏数据。',
    ],
    sources: [
      { label: 'Martin Fowler', ref: 'The Practical Test Pyramid' },
      { label: 'Testcontainers Docs', ref: 'Java Modules for Databases & Brokers' },
    ],
    nextTopics: ['datavalidate', 'cicd', 'springpitfalls'],
  },
  datavalidate: {
    sourceType: 'rehearsal',
    tier: 'deep',
    tldr: [
      '数据迁移最难的不是“写完代码”，而是证明双写后的新旧两套数据在边界条件下依然一致。',
      '双写高频五类不一致：一成一败、乱序覆盖、重试双写、同步延迟、并发更新；需行数 + 分布 + 校验和多层核对。',
      '建立清晰的停机/回滚判据；当验证通过但收益窗口不足或风险高于收益时，“暂不切换”也是理性工程决策。',
    ],
    sources: [
      { label: 'AWS Database Migration Guide', ref: 'Data Validation & Reconciliation Patterns' },
    ],
    nextTopics: ['sharding', 'zerodowntime', 'testpyramid'],
  },

  // === Cloud Native & AI (8) ===
  k8s: {
    sourceType: 'production-pattern',
    tier: 'standard',
    tldr: [
      'Pod 优雅停机依赖 kube-proxy 摘流与 JVM 收到 SIGTERM 的时序配合，关键配置是 preStop sleep 与足够长的宽限期。',
      'startupProbe 保护慢启动 Java 服务，readinessProbe 控制流量进入，livenessProbe 仅用于判定死锁重启。',
      '容器入口避免 shell 吞掉信号（优先 exec 或 JSON array CMD），否则 JVM 收不到 SIGTERM 会被直接强杀。',
    ],
    sources: [
      { label: 'Kubernetes Docs', ref: 'Pod Lifecycle & Termination Flow' },
    ],
    nextTopics: ['k8sadv', 'release', 'docker'],
  },
  k8sadv: {
    sourceType: 'production-pattern',
    tier: 'deep',
    tldr: [
      '容器内 Exit Code 137 多由 JVM 堆 + 堆外总 RSS 突破 cgroup Memory Limit 触发内核 OOMKilled 所致。',
      '金丝雀发布与 HPA 扩容均须配合预热机制，避免新启动 Pod 尚未完成 JIT 编译就被满额流量压垮。',
      '中小资源或边缘私有化场景常选用轻量 K3s（单进程控制面、SQLite/内置组件）换取低运维负担，但需知其高可用与规模边界。',
    ],
    sources: [
      { label: 'Kubernetes Docs', ref: 'Resource Management & HPA' },
      { label: 'K3s Documentation', ref: 'Lightweight Kubernetes Architecture' },
    ],
    nextTopics: ['k8sspring', 'docker', 'release'],
  },
  k8sspring: {
    sourceType: 'production-pattern',
    tier: 'deep',
    tldr: [
      'JVM / Reactor Netty 默认 DNS 缓存远超 CoreDNS 30s TTL，须显式设置 inetaddr.ttl 与连接池存活上限防止打向已销毁 Pod IP。',
      '优雅停机是严格串行预算：preStop sleep + Spring graceful + 自定义线程池 awaitTermination 必须小于 terminationGracePeriodSeconds。',
      'ConfigMap 热更新常踩 RBAC watch 缺失、subPath 挂载、普通 Properties Bean 未刷新三坑；低频配置优先走受控滚动重启。',
    ],
    sources: [
      { label: 'Kubernetes Docs', ref: 'DNS for Services, Pod Lifecycle & ConfigMaps' },
      { label: 'Spring Cloud Kubernetes Docs', ref: 'PropertySource Reload & RBAC Permissions' },
      { label: 'OpenJDK Networking Properties', ref: 'networkaddress.cache.ttl / sun.net.inetaddr.ttl' },
    ],
    nextTopics: ['k8sadv', 'release', 'obs'],
  },
  netty: {
    sourceType: 'production-pattern',
    tier: 'deep',
    tldr: [
      'Netty 以主从 Reactor 线程组配合 epoll 支撑高并发连接，ByteBuf 池化与引用计数减少 GC 压力但须严防泄漏。',
      'TCP 是字节流，必须靠定长/分隔符/LengthFieldBasedFrameDecoder 解决粘包与拆包。',
      'JDK 21 虚拟线程遇 synchronized 会 pinning 载体线程，JDK 24（JEP 491）已修复此核心痛点。',
    ],
    sources: [
      { label: 'Netty Reference', ref: 'ChannelPipeline, ByteBuf & Codecs' },
      { label: 'JEP 491', ref: 'Synchronize Virtual Threads without Pinning' },
    ],
    nextTopics: ['longconn', 'tcp', 'javamodern'],
  },
  longconn: {
    sourceType: 'production-pattern',
    tier: 'deep',
    tldr: [
      '长连接核心成本在于“维系海量连接状态”，受内存、文件句柄与线程模型三重约束。',
      '发布重启切忌全量瞬间断开，必须配合分批重启与客户端指数退避 + 随机抖动消除重连风暴。',
      '多节点推送靠“在线直推 + 分布式会话路由 + 离线落库补拉”保证至少一次送达，并靠业务幂等去重。',
    ],
    sources: [
      { label: 'AWS Builders’ Library', ref: 'Timeouts, Retries and Backoff with Jitter' },
    ],
    nextTopics: ['netty', 'tcp', 'slo'],
  },
  asyncjob: {
    sourceType: 'production-pattern',
    tier: 'standard',
    tldr: [
      '耗时任务（转码、生成、导出、批处理）应建模为可恢复状态机：PENDING → RUNNING → SUCCEEDED / FAILED / CANCELLED。',
      '通过客户端幂等键防止重复提交，利用指数退避与最大重试次数隔离下游瞬时故障，并定期回收僵尸任务。',
      '轮询需控制退避间隔与缓存；Webhook 回调必须附带签名、时间戳防重放与失败重投机制。',
    ],
    sources: [
      { label: 'Temporal / AWS Step Functions Docs', ref: 'Durable Async Task State Machines' },
    ],
    nextTopics: ['rabbitmq', 'storage', 'mq'],
  },
  ai: {
    sourceType: 'model',
    tier: 'standard',
    tldr: [
      '生产 RAG 不能只靠单一向量召回，通常结合语义切块 + BM25/向量双路混合（RRF 融合）+ Cross-Encoder 精排。',
      '强制引用来源片段、控制上下文窗口与拒答阈值是降低幻觉的工程抓手。',
      '检索质量应先于生成 Prompt 调优：拿不到正确文档，再强的模型也只能编造。',
    ],
    sources: [
      { label: 'Spring AI Docs', ref: 'ETL Pipeline, VectorStore & Advisors' },
    ],
    nextTopics: ['aigateway', 'mcp', 'postgres'],
  },
  mcp: {
    sourceType: 'spec',
    tier: 'standard',
    tldr: [
      'MCP 标准化了宿主应用与外部工具/数据源/提示模板的通信边界，解耦 N×M 定制集成。',
      'Tool Calling 需对参数 Schema、超时、权限边界与危险操作二次确认做严格白名单控制。',
      '多步 Agent 工作流必须约束最大步数、Token 预算与 SSE 流式背压，防止死循环烧光配额。',
    ],
    sources: [
      { label: 'Model Context Protocol Spec', ref: 'Architecture, Tools & Transports' },
    ],
    nextTopics: ['aigateway', 'ai', 'gateway'],
  },
  aigateway: {
    sourceType: 'model',
    tier: 'deep',
    tldr: [
      'AI 网关承担多模型路由、Token 限流、429 降级回退、敏感词审计与租户级语义缓存隔离。',
      '语义缓存务必绑定租户/权限命名空间与高相似度阈值，避免跨用户泄漏私有上下文。',
      '上线前需建立离线评测集跟踪 Recall@K、Faithfulness 与延迟/单次请求成本，而非仅凭肉眼试聊。',
    ],
    sources: [
      { label: 'RAGAS Framework Docs', ref: 'Faithfulness, Context Recall & Evaluation Metrics' },
    ],
    nextTopics: ['ai', 'mcp', 'slo'],
  },
};
