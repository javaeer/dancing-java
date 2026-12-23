export type DomainId =
  | 'overview'
  | 'core'
  | 'middleware'
  | 'distributed'
  | 'ha'
  | 'delivery'
  | 'cloud';

export type TopicId =
  | 'home'
  | 'roadmap'
  | 'jd'
  | 'quiz'
  // core (12)
  | 'hashmap'
  | 'concurrent'
  | 'linked'
  | 'treemap'
  | 'threadpool'
  | 'aqs'
  | 'sync'
  | 'volatile'
  | 'threadlocal'
  | 'classloader'
  | 'jvm'
  | 'tcp'
  | 'linuxoffheap'
  | 'javamodern'
  // middleware (15)
  | 'mysql'
  | 'sqlplan'
  | 'zerodowntime'
  | 'mvcc'
  | 'mysqlengine'
  | 'postgres'
  | 'lsmtree'
  | 'raft'
  | 'sharding'
  | 'distid'
  | 'redis'
  | 'rediscache'
  | 'es'
  | 'mq'
  | 'rabbitmq'
  | 'storage'
  | 'olap'
  // distributed (11)
  | 'spring'
  | 'springpitfalls'
  | 'security'
  | 'gov'
  | 'protobuf'
  | 'distlock'
  | 'disttx'
  | 'ext'
  | 'ddd'
  | 'multitenant'
  | 'gateway'
  // ha (8)
  | 'seckill'
  | 'multiregion'
  | 'resilience'
  | 'sysdesign'
  | 'obs'
  | 'slo'
  | 'playbook'
  | 'capacity'
  // delivery (6)
  | 'docker'
  | 'release'
  | 'cicd'
  | 'flyway'
  | 'testpyramid'
  | 'datavalidate'
  // cloud (9)
  | 'k8s'
  | 'k8sadv'
  | 'k8sspring'
  | 'netty'
  | 'longconn'
  | 'asyncjob'
  | 'ai'
  | 'mcp'
  | 'aigateway';

export type DepthTier = 'flagship' | 'standard' | 'meta';

export type CareerTrack = 'mid' | 'senior' | 'architect' | 'ai';

export interface NavAnchor {
  href: string;
  label: string;
}

export interface TopicMeta {
  id: TopicId;
  domain: DomainId;
  label: string;
  shortLabel?: string;
  subtitle: string;
  keywords: string[];
  depth: DepthTier;
  readMinutes: number;
  version: 'v1' | 'v2' | 'v3' | 'v4' | 'v5' | 'v6' | 'v7' | 'v8' | 'v9';
  tracks: CareerTrack[];
  anchors: NavAnchor[];
}

export type ContentTier = 'core-lab' | 'reference' | 'meta';

export const CORE_LAB_IDS: ReadonlySet<TopicId> = new Set<TopicId>([
  'hashmap',
  'concurrent',
  'treemap',
  'threadpool',
  'jvm',
  'mvcc',
  'lsmtree',
  'raft',
  'sharding',
  'protobuf',
  'seckill',
  'capacity',
  'playbook',
  'k8sspring',
]);

export const DOMAINS: Array<{ id: DomainId; label: string; shortLabel: string; desc: string }> = [
  { id: 'overview', label: '总览 & 路线', shortLabel: '总览', desc: '配置体检工作台、学习路径、JD 缺口审计与模拟面试自测' },
  { id: 'core', label: 'Java 内功与网络', shortLabel: '内功', desc: '集合框架、JUC 并发、JVM 底层与 TCP/HTTP/TLS 网络地基' },
  { id: 'middleware', label: '数据库与中间件', shortLabel: '中间件', desc: 'MySQL/PostgreSQL、分库分表、Redis、ES、MQ、对象存储与实时 OLAP' },
  { id: 'distributed', label: 'Spring 与分布式', shortLabel: '分布式', desc: 'Spring 内核、OAuth 2.1、API 网关、多租户隔离、治理、锁与事务' },
  { id: 'ha', label: '高并发与稳定性', shortLabel: '架构', desc: '百万秒杀、异地多活、过载保护、SLO 错误预算、可观测与容量评估' },
  { id: 'delivery', label: '交付与质量工程', shortLabel: '交付&测试', desc: 'Docker 分层镜像、发布灰度、CI/CD、Flyway、测试金字塔与迁移对账' },
  { id: 'cloud', label: '云原生 & AI', shortLabel: '云原生&AI', desc: 'K8s 优雅停机、Netty 长连接集群、异步任务状态机与 RAG/MCP' },
];

export const TOPICS: TopicMeta[] = [
  // Overview
  {
    id: 'home',
    domain: 'overview',
    label: '全站总览',
    shortLabel: '总览',
    subtitle: '51 个旗舰交互专题 · 6 大能力域 · 支持离线 PWA 安装',
    keywords: ['首页', '地图', '总览', '导航', 'home', 'pwa'],
    depth: 'meta',
    readMinutes: 3,
    version: 'v8',
    tracks: ['mid', 'senior', 'architect', 'ai'],
    anchors: [
      { href: '#hub-hero', label: '全站概览' },
      { href: '#hub-tracks', label: '学习路径' },
      { href: '#hub-domains', label: '能力域地图' },
    ],
  },
  {
    id: 'roadmap',
    domain: 'overview',
    label: '面试路线图',
    subtitle: 'v1–v8 全代演进 · 51 大旗舰专题 + 事故排障剧本',
    keywords: ['路线图', '面试', '清单', 'roadmap'],
    depth: 'meta',
    readMinutes: 5,
    version: 'v8',
    tracks: ['mid', 'senior', 'architect', 'ai'],
    anchors: [
      { href: '#roadmap', label: 'v1 经典路线' },
      { href: '#roadmap-v2', label: 'v2 JD 工程' },
      { href: '#roadmap-v3', label: 'v3 专家内核' },
      { href: '#roadmap-v4', label: 'v4 市场缺口' },
      { href: '#roadmap-v5', label: 'v5 底层与进阶' },
      { href: '#roadmap-v7', label: 'v7 真实生产' },
      { href: '#roadmap-v8', label: 'v8 综合实战' },
    ],
  },
  {
    id: 'jd',
    domain: 'overview',
    label: 'JD 缺口审计',
    subtitle: '诚实区分覆盖度与深度 · 2025–2026 市场基准',
    keywords: ['jd', '招聘', '市场', '缺口', '调研', '大厂'],
    depth: 'meta',
    readMinutes: 6,
    version: 'v4',
    tracks: ['mid', 'senior', 'architect', 'ai'],
    anchors: [
      { href: '#jd-overview', label: '审计结论' },
      { href: '#jd-gap', label: '覆盖 vs 深度矩阵' },
      { href: '#jd-benchmarks', label: '调研基准' },
      { href: '#jd-companies', label: '大厂画像' },
    ],
  },
  {
    id: 'quiz',
    domain: 'overview',
    label: '模拟面试自测',
    subtitle: '高频追问速刷 · 错题本持久化 · 覆盖全站 6 大域',
    keywords: ['刷题', '模拟面试', '自测', '错题本', 'quiz'],
    depth: 'flagship',
    readMinutes: 15,
    version: 'v4',
    tracks: ['mid', 'senior', 'architect', 'ai'],
    anchors: [
      { href: '#quiz-top', label: '自测题库' },
      { href: '#quiz-mistakes', label: '错题复盘' },
    ],
  },

  // Core (12)
  {
    id: 'hashmap',
    domain: 'core',
    label: 'HashMap',
    subtitle: '结构 · 扰动 · 扩容 · 2 的幂 · 判等契约',
    keywords: ['hashmap', '哈希', '红黑树', '扩容', 'equals', 'hashcode', '扰动'],
    depth: 'flagship',
    readMinutes: 25,
    version: 'v1',
    tracks: ['mid', 'senior'],
    anchors: [
      { href: '#structure', label: '底层结构' },
      { href: '#perturbation', label: '扰动函数' },
      { href: '#resize', label: '扩容机制' },
      { href: '#power-of-two', label: '幂次论证' },
      { href: '#equality', label: '判等契约' },
    ],
  },
  {
    id: 'concurrent',
    domain: 'core',
    label: 'ConcurrentHashMap',
    subtitle: '并发事故 · CAS + sync · 协同扩容',
    keywords: ['concurrenthashmap', 'chm', '并发', 'cas', '分段锁'],
    depth: 'flagship',
    readMinutes: 18,
    version: 'v1',
    tracks: ['mid', 'senior'],
    anchors: [
      { href: '#chm-race', label: '并发事故' },
      { href: '#chm-locks', label: '锁粒度演进' },
      { href: '#chm-transfer', label: '协同扩容' },
    ],
  },
  {
    id: 'linked',
    domain: 'core',
    label: 'LinkedHashMap & LRU',
    subtitle: '双层链表 · 访问顺序 · 缓存淘汰',
    keywords: ['linkedhashmap', 'lru', '双向链表', 'fifo'],
    depth: 'flagship',
    readMinutes: 12,
    version: 'v1',
    tracks: ['mid', 'senior'],
    anchors: [
      { href: '#lhm-structure', label: '双重结构' },
      { href: '#lhm-compare', label: '选型对比' },
    ],
  },
  {
    id: 'treemap',
    domain: 'core',
    label: 'TreeMap 红黑树',
    subtitle: '变色 · 左旋 · 右旋 · 5 条不变量',
    keywords: ['treemap', '红黑树', '左旋', '右旋', '平衡'],
    depth: 'flagship',
    readMinutes: 14,
    version: 'v1',
    tracks: ['mid'],
    anchors: [{ href: '#treemap-rbtree', label: '旋转与变色' }],
  },
  {
    id: 'threadpool',
    domain: 'core',
    label: 'ThreadPoolExecutor',
    subtitle: '调度顺序 · 拒绝策略 · 32 位 ctl 状态机',
    keywords: ['threadpool', '线程池', 'ctl', '拒绝策略', 'oom'],
    depth: 'flagship',
    readMinutes: 18,
    version: 'v1',
    tracks: ['mid', 'senior', 'architect'],
    anchors: [
      { href: '#tp-flow', label: '调度流水线' },
      { href: '#tp-states', label: 'ctl 状态机' },
    ],
  },
  {
    id: 'aqs',
    domain: 'core',
    label: 'AQS & ReentrantLock',
    subtitle: 'CLH 同步队列 · 公平插队 · 可重入',
    keywords: ['aqs', 'reentrantlock', 'clh', '公平锁', '非公平锁'],
    depth: 'flagship',
    readMinutes: 15,
    version: 'v1',
    tracks: ['mid', 'senior'],
    anchors: [{ href: '#aqs-queue', label: 'CLH 同步队列' }],
  },
  {
    id: 'sync',
    domain: 'core',
    label: 'synchronized 锁升级',
    subtitle: '64 位 Mark Word · 偏向/轻量/重量级锁',
    keywords: ['synchronized', 'mark word', '锁升级', '偏向锁', 'monitor'],
    depth: 'flagship',
    readMinutes: 14,
    version: 'v1',
    tracks: ['mid', 'senior'],
    anchors: [{ href: '#sync-upgrade', label: 'Mark Word 升级' }],
  },
  {
    id: 'volatile',
    domain: 'core',
    label: 'volatile & JMM',
    subtitle: '可见性 · 非原子性 · DCL 指令重排',
    keywords: ['volatile', 'jmm', 'mesi', 'dcl', '指令重排'],
    depth: 'flagship',
    readMinutes: 14,
    version: 'v1',
    tracks: ['mid', 'senior'],
    anchors: [
      { href: '#volatile-vis', label: 'JMM 可见性' },
      { href: '#volatile-atomic', label: '非原子性' },
    ],
  },
  {
    id: 'threadlocal',
    domain: 'core',
    label: 'ThreadLocal',
    subtitle: '弱引用 Key · 内存泄漏 · remove 范式',
    keywords: ['threadlocal', '弱引用', '内存泄漏'],
    depth: 'flagship',
    readMinutes: 12,
    version: 'v1',
    tracks: ['mid', 'senior'],
    anchors: [{ href: '#tl-leak', label: '引用链与泄漏' }],
  },
  {
    id: 'classloader',
    domain: 'core',
    label: '双亲委派模型',
    subtitle: '防篡改 · JDBC TCCL · Tomcat 隔离',
    keywords: ['classloader', '双亲委派', 'tomcat', 'jdbc', '类加载'],
    depth: 'flagship',
    readMinutes: 13,
    version: 'v1',
    tracks: ['mid', 'senior'],
    anchors: [{ href: '#jvm-classloader', label: '双亲委派' }],
  },
  {
    id: 'jvm',
    domain: 'core',
    label: 'JVM 三色标记 & ZGC',
    subtitle: '漏标两条件 · G1 SATB · 分代 ZGC 大堆停顿对比',
    keywords: ['jvm', 'gc', 'g1', 'zgc', '三色标记', 'satb', 'stw'],
    depth: 'flagship',
    readMinutes: 16,
    version: 'v1',
    tracks: ['mid', 'senior', 'architect'],
    anchors: [{ href: '#gc-tricolor', label: '三色标记与漏标' }],
  },
  {
    id: 'tcp',
    domain: 'core',
    label: 'TCP / HTTP/2 / TLS 1.3',
    subtitle: '握手挥手 · TIME_WAIT · 拥塞控制 · 多路复用',
    keywords: ['tcp', 'http2', 'tls', 'https', 'time_wait', '三次握手', '四次挥手', '拥塞控制'],
    depth: 'flagship',
    readMinutes: 18,
    version: 'v4',
    tracks: ['mid', 'senior', 'architect'],
    anchors: [
      { href: '#tcp-handshake', label: '握手与挥手状态机' },
      { href: '#tcp-cwnd', label: '拥塞窗口 cwnd 曲线' },
      { href: '#tcp-tls-http2', label: 'TLS 1.3 与 HTTP/2' },
    ],
  },
  {
    id: 'linuxoffheap',
    domain: 'core',
    label: 'Linux 与堆外内存排查',
    subtitle: 'epoll LT/ET · PageCache · RSS vs DirectBuffer',
    keywords: ['linux', 'epoll', 'pagecache', '堆外内存', 'directbuffer', 'metaspace', 'rss', 'oomkilled'],
    depth: 'flagship',
    readMinutes: 18,
    version: 'v5',
    tracks: ['senior', 'architect'],
    anchors: [
      { href: '#linux-epoll', label: 'epoll 与零拷贝' },
      { href: '#jvm-offheap', label: 'RSS 与堆外内存解剖' },
    ],
  },
  {
    id: 'javamodern',
    domain: 'core',
    label: 'Java 21–25 现代并发与启动',
    subtitle: 'StructuredTaskScope · ScopedValue · CDS / AOT',
    keywords: ['java21', 'java25', 'structuredtaskscope', 'scopedvalue', 'graalvm', 'aot', 'cds', '虚拟线程'],
    depth: 'flagship',
    readMinutes: 16,
    version: 'v5',
    tracks: ['senior', 'architect', 'ai'],
    anchors: [
      { href: '#j21-scope', label: '结构化并发取消树' },
      { href: '#j21-aot', label: 'ScopedValue 与 AOT 启动' },
    ],
  },

  // Middleware (10)
  {
    id: 'mysql',
    domain: 'middleware',
    label: 'MySQL B+ 树',
    subtitle: '磁盘页 I/O · 叶子链表 · 聚簇回表',
    keywords: ['mysql', 'b+树', '索引', '回表', '聚簇索引'],
    depth: 'flagship',
    readMinutes: 15,
    version: 'v1',
    tracks: ['mid', 'senior'],
    anchors: [
      { href: '#mysql-io', label: '磁盘 I/O 对比' },
      { href: '#mysql-bplus', label: '查询与回表' },
    ],
  },
  {
    id: 'sqlplan',
    domain: 'middleware',
    label: 'MySQL EXPLAIN 调优',
    subtitle: '慢 SQL 重写 · 隐式转换 · 索引下推 ICP · 深分页',
    keywords: ['explain', '慢sql', 'icp', 'filesort', '深分页', '隐式转换', '索引失效'],
    depth: 'flagship',
    readMinutes: 18,
    version: 'v7',
    tracks: ['mid', 'senior', 'architect'],
    anchors: [
      { href: '#explain-sandbox', label: '慢 SQL 沙盘' },
      { href: '#explain-icp', label: 'ICP 与 type 天梯' },
    ],
  },
  {
    id: 'zerodowntime',
    domain: 'middleware',
    label: 'Online DDL & 无损发布',
    subtitle: 'gh-ost / pt-osc 影子表 · MDL 锁 · Expand-Contract',
    keywords: ['gh-ost', 'pt-osc', 'online ddl', 'mdl', 'expand-contract', '无损发布', '改字段'],
    depth: 'flagship',
    readMinutes: 18,
    version: 'v7',
    tracks: ['senior', 'architect'],
    anchors: [
      { href: '#ddl-ghost', label: 'gh-ost 影子表' },
      { href: '#ddl-expand', label: 'Expand-Contract 边界' },
    ],
  },
  {
    id: 'mvcc',
    domain: 'middleware',
    label: 'MySQL MVCC & 锁',
    subtitle: 'ReadView 版本链 · 间隙锁/临键锁防幻读',
    keywords: ['mvcc', 'readview', '间隙锁', 'next-key', '幻读', 'undo'],
    depth: 'flagship',
    readMinutes: 18,
    version: 'v2',
    tracks: ['mid', 'senior', 'architect'],
    anchors: [
      { href: '#mvcc-readview', label: 'ReadView 版本链' },
      { href: '#mysql-gaplock', label: '间隙锁防幻读' },
    ],
  },
  {
    id: 'mysqlengine',
    domain: 'middleware',
    label: 'MySQL 2PC & 缓冲池',
    subtitle: '崩溃恢复 2PC 状态机 · Buffer Pool 冷热 LRU',
    keywords: ['redo', 'binlog', '2pc', '两阶段提交', 'buffer pool', 'lru', 'crash recovery'],
    depth: 'flagship',
    readMinutes: 16,
    version: 'v3',
    tracks: ['senior', 'architect'],
    anchors: [
      { href: '#mysql-2pc', label: 'Redo/Binlog 崩溃恢复' },
      { href: '#mysql-bufferpool', label: 'Buffer Pool 冷热 LRU' },
    ],
  },
  {
    id: 'postgres',
    domain: 'middleware',
    label: 'PostgreSQL & pgvector',
    subtitle: 'ctid/VACUUM vs MySQL Undo · GIN · HNSW 向量',
    keywords: ['postgresql', 'postgres', 'pgvector', 'vacuum', 'ctid', 'gin', 'hnsw', '向量'],
    depth: 'flagship',
    readMinutes: 18,
    version: 'v4',
    tracks: ['senior', 'architect', 'ai'],
    anchors: [
      { href: '#pg-mvcc', label: 'MVCC & VACUUM 对比' },
      { href: '#pg-hnsw', label: 'pgvector HNSW 索引' },
    ],
  },
  {
    id: 'lsmtree',
    domain: 'middleware',
    label: 'LSM-Tree vs B+ 树',
    subtitle: 'MemTable · WAL · SSTable Compaction · 布隆剪枝',
    keywords: ['lsm', 'rocksdb', 'sstable', 'memtable', 'compaction', '写入放大', 'cassandra', 'tikv'],
    depth: 'flagship',
    readMinutes: 18,
    version: 'v5',
    tracks: ['senior', 'architect'],
    anchors: [
      { href: '#lsm-engine', label: '写入与合并仿真' },
      { href: '#lsm-compare', label: '三类放大权衡对比' },
    ],
  },
  {
    id: 'raft',
    domain: 'middleware',
    label: 'Raft 共识算法',
    subtitle: 'Term 选主 · 日志复制 · 多数派防脑裂分区恢复',
    keywords: ['raft', '共识', '选主', 'etcd', 'kraft', 'tikv', '脑裂', 'quorum'],
    depth: 'flagship',
    readMinutes: 20,
    version: 'v5',
    tracks: ['senior', 'architect'],
    anchors: [
      { href: '#raft-sim', label: '5 节点选主与分区' },
      { href: '#raft-log', label: '日志复制与安全约束' },
    ],
  },
  {
    id: 'sharding',
    domain: 'middleware',
    label: 'ShardingSphere 分片',
    subtitle: '基因法位对齐 · Snowflake 64 位 · 双写平滑迁移',
    keywords: ['sharding', '分库分表', '基因法', 'snowflake', '雪花算法', '时钟回拨', '双写迁移'],
    depth: 'flagship',
    readMinutes: 18,
    version: 'v3',
    tracks: ['senior', 'architect'],
    anchors: [
      { href: '#sharding-gene', label: '基因法路由' },
      { href: '#sharding-snowflake', label: 'Snowflake 64 位' },
      { href: '#sharding-migrate', label: '平滑双写迁移' },
    ],
  },
  {
    id: 'distid',
    domain: 'middleware',
    label: '分布式 ID & UUIDv7',
    subtitle: 'Leaf 双 Buffer · NTP 时钟回拨 · UUIDv4 vs v7 页分裂',
    keywords: ['分布式id', 'leaf', 'uuidv7', 'uuidv4', 'snowflake', '时钟回拨', '页分裂'],
    depth: 'flagship',
    readMinutes: 16,
    version: 'v7',
    tracks: ['senior', 'architect'],
    anchors: [
      { href: '#id-leaf', label: 'Leaf 双 Buffer' },
      { href: '#id-uuidv7', label: 'UUIDv7 vs v4' },
    ],
  },
  {
    id: 'redis',
    domain: 'middleware',
    label: 'Redis 跳表 & Rehash',
    subtitle: 'ZSet 多层跳表 · ht[0]/ht[1] 渐进迁移',
    keywords: ['redis', '跳表', 'skiplist', 'zset', 'rehash'],
    depth: 'flagship',
    readMinutes: 14,
    version: 'v1',
    tracks: ['mid', 'senior'],
    anchors: [
      { href: '#redis-skiplist', label: '跳表搜索' },
      { href: '#redis-rehash', label: '渐进式 rehash' },
    ],
  },
  {
    id: 'rediscache',
    domain: 'middleware',
    label: 'Redis 缓存与一致性',
    subtitle: '穿透/击穿/雪崩 · Cache Aside 双写竞态',
    keywords: ['redis', '缓存穿透', '缓存击穿', '缓存雪崩', '双写一致性', '布隆过滤器'],
    depth: 'flagship',
    readMinutes: 16,
    version: 'v2',
    tracks: ['mid', 'senior', 'architect'],
    anchors: [
      { href: '#redis-cache', label: '三大灾难仿真' },
      { href: '#redis-consistency', label: '双写一致性' },
    ],
  },
  {
    id: 'es',
    domain: 'middleware',
    label: 'Elasticsearch 内核',
    subtitle: '倒排索引 · NRT Refresh/Flush · 深分页',
    keywords: ['elasticsearch', 'es', '倒排索引', 'nrt', 'refresh', 'search_after', '深分页'],
    depth: 'flagship',
    readMinutes: 16,
    version: 'v3',
    tracks: ['mid', 'senior'],
    anchors: [
      { href: '#es-inverted', label: '倒排索引' },
      { href: '#es-nrt', label: '准实时 NRT' },
    ],
  },
  {
    id: 'mq',
    domain: 'middleware',
    label: 'Kafka / RocketMQ',
    subtitle: '防丢/幂等 · Rebalance 演进 · CommitLog · 零拷贝',
    keywords: ['kafka', 'rocketmq', 'mq', '零拷贝', 'sendfile', 'rebalance', 'commitlog'],
    depth: 'flagship',
    readMinutes: 18,
    version: 'v2',
    tracks: ['mid', 'senior', 'architect'],
    anchors: [
      { href: '#mq-reliability', label: '防丢幂等积压' },
      { href: '#mq-zerocopy', label: 'sendfile 零拷贝' },
    ],
  },
  {
    id: 'olap',
    domain: 'middleware',
    label: '实时数据 CDC / Flink / CK',
    subtitle: 'Binlog → Kafka → Flink Watermark → ClickHouse',
    keywords: ['cdc', 'flink', 'clickhouse', 'olap', 'watermark', 'checkpoint', 'mergetree', '实时数仓'],
    depth: 'flagship',
    readMinutes: 18,
    version: 'v4',
    tracks: ['senior', 'architect'],
    anchors: [
      { href: '#olap-pipeline', label: '实时链路拓扑' },
      { href: '#olap-watermark', label: 'Flink 水位线窗口' },
      { href: '#olap-ck', label: 'ClickHouse 列式存储' },
    ],
  },
  {
    id: 'rabbitmq',
    domain: 'middleware',
    label: 'RabbitMQ 路由与积压',
    subtitle: 'Exchange 路由 · Prefetch 预取 · TTL+DLX 死信与积压治理',
    keywords: ['rabbitmq', 'amqp', 'exchange', 'prefetch', 'dlx', '死信队列', '延迟队列', '积压'],
    depth: 'flagship',
    readMinutes: 16,
    version: 'v9',
    tracks: ['mid', 'senior'],
    anchors: [
      { href: '#rmq-routing', label: '路由与死信' },
      { href: '#rmq-backlog', label: 'Prefetch 与积压' },
    ],
  },
  {
    id: 'storage',
    domain: 'middleware',
    label: '对象存储与文件链路',
    subtitle: '预签名直传 vs 中转 · 分片断点续传 · 私有读与孤儿清理',
    keywords: ['对象存储', 'oss', 'minio', 's3', '预签名', '直传', '分片上传', '防盗链'],
    depth: 'flagship',
    readMinutes: 15,
    version: 'v9',
    tracks: ['mid', 'senior', 'architect'],
    anchors: [
      { href: '#obj-path', label: '直传与中转对比' },
      { href: '#obj-lifecycle', label: '分片与生命周期' },
    ],
  },

  // Distributed (7)
  {
    id: 'spring',
    domain: 'distributed',
    label: 'Spring IoC & Boot 3',
    subtitle: '三级缓存解循环依赖 · 自动装配条件过滤',
    keywords: ['spring', 'ioc', '循环依赖', '三级缓存', 'springboot', '自动装配'],
    depth: 'flagship',
    readMinutes: 16,
    version: 'v2',
    tracks: ['mid', 'senior'],
    anchors: [
      { href: '#spring-cache', label: '三级缓存解环' },
      { href: '#spring-boot3', label: 'Boot 3 自动装配' },
    ],
  },
  {
    id: 'springpitfalls',
    domain: 'distributed',
    label: 'Spring 事务与连接池坑',
    subtitle: '@Transactional 7 大失效 · HikariCP 泄漏仿真',
    keywords: ['transactional', '事务失效', 'hikaricp', '连接池', 'aop', '自调用', 'spring坑'],
    depth: 'flagship',
    readMinutes: 16,
    version: 'v4',
    tracks: ['mid', 'senior'],
    anchors: [
      { href: '#tx-pitfalls', label: '@Transactional 失效沙盘' },
      { href: '#hikari-pool', label: 'HikariCP 连接池参数' },
    ],
  },
  {
    id: 'security',
    domain: 'distributed',
    label: 'Security & OAuth 2.1',
    subtitle: 'FilterChain · PKCE · JWT 轮换 · 防重放/越权',
    keywords: ['security', 'oauth', 'oauth2.1', 'pkce', 'jwt', 'rbac', 'owasp', '鉴权', '越权'],
    depth: 'flagship',
    readMinutes: 18,
    version: 'v4',
    tracks: ['mid', 'senior', 'architect'],
    anchors: [
      { href: '#sec-pkce', label: 'OAuth 2.1 + PKCE 时序' },
      { href: '#sec-jwt', label: 'JWT 轮换与防重放' },
    ],
  },
  {
    id: 'gov',
    domain: 'distributed',
    label: 'Nacos & Sentinel',
    subtitle: 'CP/AP 长轮询 · LeapArray 滑动窗口限流',
    keywords: ['nacos', 'sentinel', '注册中心', '限流', '熔断器', '滑动窗口', '微服务'],
    depth: 'flagship',
    readMinutes: 16,
    version: 'v2',
    tracks: ['mid', 'senior'],
    anchors: [
      { href: '#gov-nacos', label: 'Nacos CP/AP' },
      { href: '#gov-sentinel', label: 'Sentinel 滑动窗口' },
    ],
  },
  {
    id: 'protobuf',
    domain: 'distributed',
    label: 'Protobuf & gRPC/Triple',
    subtitle: '实时字节编码 · Varint/ZigZag · Schema 演进红线',
    keywords: ['protobuf', 'varint', 'zigzag', 'grpc', 'dubbo', 'triple', 'rpc', '序列化'],
    depth: 'flagship',
    readMinutes: 16,
    version: 'v7',
    tracks: ['senior', 'architect'],
    anchors: [
      { href: '#pb-varint', label: '字节编码器' },
      { href: '#pb-compat', label: '兼容演化矩阵' },
    ],
  },
  {
    id: 'distlock',
    domain: 'distributed',
    label: 'Redisson & ZK/Etcd',
    subtitle: '看门狗续期时间轴 · 主从切换丢锁 · Fencing Token',
    keywords: ['redisson', '分布式锁', 'watchdog', '看门狗', 'redlock', 'zookeeper', 'etcd', 'fencing'],
    depth: 'flagship',
    readMinutes: 16,
    version: 'v3',
    tracks: ['senior', 'architect'],
    anchors: [
      { href: '#dist-lock-timeline', label: '看门狗与丢锁反例' },
      { href: '#dist-lock-compare', label: 'AP vs CP 对比' },
    ],
  },
  {
    id: 'disttx',
    domain: 'distributed',
    label: '分布式事务',
    subtitle: 'Seata AT · TCC 三大异常防护 · RocketMQ 半消息',
    keywords: ['seata', 'at', 'tcc', '空回滚', '悬挂', '分布式事务', '半消息', 'saga'],
    depth: 'flagship',
    readMinutes: 16,
    version: 'v2',
    tracks: ['senior', 'architect'],
    anchors: [{ href: '#dist-tx', label: 'AT / TCC / 半消息' }],
  },
  {
    id: 'ext',
    domain: 'distributed',
    label: '可扩展架构 & Dubbo',
    subtitle: 'SPI 扩展点 · 订单状态机 · 一致性哈希虚拟节点',
    keywords: ['dubbo', 'spi', '状态机', '一致性哈希', '虚拟节点', '可扩展', '策略模式'],
    depth: 'flagship',
    readMinutes: 16,
    version: 'v3',
    tracks: ['senior', 'architect'],
    anchors: [
      { href: '#ext-spi', label: 'SPI 与状态机' },
      { href: '#ext-hash', label: '一致性哈希环' },
    ],
  },
  {
    id: 'ddd',
    domain: 'distributed',
    label: 'DDD 领域驱动建模',
    subtitle: '限界上下文 · 聚合根不变量 · ACL 防腐层 · 领域事件',
    keywords: ['ddd', '限界上下文', '聚合根', '防腐层', 'acl', '领域事件', '清结算', '建模'],
    depth: 'flagship',
    readMinutes: 18,
    version: 'v5',
    tracks: ['architect', 'senior'],
    anchors: [
      { href: '#ddd-map', label: '电商上下文映射图' },
      { href: '#ddd-agg', label: '聚合根与事件边界' },
    ],
  },
  {
    id: 'multitenant',
    domain: 'distributed',
    label: '多租户隔离与防串数据',
    subtitle: '独立库/Schema/共享表 · 上下文透传 · 串数据五坑与定制收敛',
    keywords: ['多租户', 'tenant_id', 'saas', '隔离', '串数据', '越权', 'idor', 'feature flag'],
    depth: 'flagship',
    readMinutes: 17,
    version: 'v9',
    tracks: ['senior', 'architect'],
    anchors: [
      { href: '#mt-matrix', label: '三档隔离矩阵' },
      { href: '#mt-leak', label: '串数据演示' },
    ],
  },
  {
    id: 'gateway',
    domain: 'distributed',
    label: 'API 网关与流量边界',
    subtitle: '阻塞 vs 非阻塞 · 过滤器时序 · 鉴权限流与防重试风暴',
    keywords: ['api网关', 'gateway', 'zuul', '过滤器', '鉴权', '限流', '重试风暴', 'x-forwarded'],
    depth: 'flagship',
    readMinutes: 15,
    version: 'v9',
    tracks: ['mid', 'senior', 'architect'],
    anchors: [
      { href: '#gw-pipeline', label: '请求过滤链路' },
      { href: '#gw-retry', label: '超时与重试归属' },
    ],
  },

  // HA (6)
  {
    id: 'seckill',
    domain: 'ha',
    label: '百万秒杀全链路',
    subtitle: '6 层漏斗实时流 · 超卖/少卖反例 · 分段库存',
    keywords: ['秒杀', '高并发', '漏斗', 'lua', '超卖', '少卖', '分段库存'],
    depth: 'flagship',
    readMinutes: 18,
    version: 'v3',
    tracks: ['senior', 'architect'],
    anchors: [
      { href: '#seckill-funnel', label: '6 层漏斗动画' },
      { href: '#seckill-stock', label: '分段库存与 Lua' },
    ],
  },
  {
    id: 'multiregion',
    domain: 'ha',
    label: '异地多活单元化',
    subtitle: 'Cell 拓扑 SVG · 断网防脑裂状态机 · 切流演练',
    keywords: ['异地多活', '单元化', 'cell', 'rto', 'rpo', '防脑裂', '容灾'],
    depth: 'flagship',
    readMinutes: 16,
    version: 'v3',
    tracks: ['architect'],
    anchors: [
      { href: '#ha-multi-region', label: '多活拓扑与切流' },
      { href: '#ha-failover-steps', label: '断网演练时序' },
    ],
  },
  {
    id: 'resilience',
    domain: 'ha',
    label: '舱壁与 BBR 保护',
    subtitle: '雪崩隔离 · BBR 准入曲线 · 熔断器三态机',
    keywords: ['舱壁', 'bulkhead', 'bbr', '过载保护', '熔断', '雪崩', '降级'],
    depth: 'flagship',
    readMinutes: 15,
    version: 'v3',
    tracks: ['senior', 'architect'],
    anchors: [
      { href: '#ha-bulkhead', label: '舱壁隔舱仿真' },
      { href: '#ha-bbr', label: 'BBR 自适应准入' },
    ],
  },
  {
    id: 'sysdesign',
    domain: 'ha',
    label: '经典业务系统设计',
    subtitle: 'IM 读/写扩散 · Feed 推拉结合 · 时间轮延迟队列',
    keywords: ['系统设计', 'im', 'feed', '推拉结合', '时间轮', 'hashedwheeltimer', '短链'],
    depth: 'flagship',
    readMinutes: 20,
    version: 'v4',
    tracks: ['senior', 'architect'],
    anchors: [
      { href: '#sd-im', label: 'IM 读/写扩散' },
      { href: '#sd-feed', label: 'Feed 推拉结合' },
      { href: '#sd-wheel', label: '时间轮延迟队列' },
    ],
  },
  {
    id: 'obs',
    domain: 'ha',
    label: '可观测性排障沙盘',
    subtitle: '告警 → Trace 瀑布图 → 火焰图 / Arthas 定位',
    keywords: ['opentelemetry', 'trace', '可观测', 'arthas', '火焰图', 'full gc', 'cpu 100', 'p99'],
    depth: 'flagship',
    readMinutes: 18,
    version: 'v3',
    tracks: ['senior', 'architect'],
    anchors: [
      { href: '#obs-trace', label: 'Trace 瀑布图' },
      { href: '#obs-arthas', label: 'Arthas 与火焰图' },
    ],
  },
  {
    id: 'slo',
    domain: 'ha',
    label: 'SLI/SLO 与错误预算',
    subtitle: '症状告警 vs 原因告警 · 燃烧率与发布冻结 · 复盘模板',
    keywords: ['slo', 'sli', 'sla', '错误预算', '告警分级', '燃烧率', 'sre', '复盘'],
    depth: 'flagship',
    readMinutes: 15,
    version: 'v9',
    tracks: ['senior', 'architect'],
    anchors: [
      { href: '#slo-budget', label: '错误预算模拟器' },
      { href: '#slo-alerts', label: '告警分级与治理' },
    ],
  },
  {
    id: 'playbook',
    domain: 'ha',
    label: '线上事故排障剧本',
    subtitle: '3 场多阶段 P1/P2 事故演练 · 线索决策与复盘打分',
    keywords: ['事故', '排障', 'playbook', 'sre', 'p99', 'oomkilled', 'rebalance', '复盘'],
    depth: 'flagship',
    readMinutes: 20,
    version: 'v8',
    tracks: ['senior', 'architect', 'ai'],
    anchors: [
      { href: '#pb-scenarios', label: '事故演练台' },
      { href: '#pb-postmortem', label: '复盘评分' },
    ],
  },
  {
    id: 'capacity',
    domain: 'ha',
    label: '容量评估计算器',
    subtitle: 'Little 法则 · 压测拐点曲线 · 成本与冗余估算',
    keywords: ['容量', 'little', '利特尔法则', 'qps', 'pod', '线程池', '压测'],
    depth: 'flagship',
    readMinutes: 12,
    version: 'v3',
    tracks: ['senior', 'architect'],
    anchors: [
      { href: '#capacity-calc', label: '互动计算器' },
      { href: '#capacity-curve', label: '延迟拐点曲线' },
    ],
  },

  // Delivery & Quality (6)
  {
    id: 'docker',
    domain: 'delivery',
    label: 'Docker 镜像与容器交付',
    subtitle: '多阶段分层缓存 · glibc/musl 取舍 · 容器 JVM 与 Harbor',
    keywords: ['docker', '容器', '镜像分层', 'layertools', 'alpine', 'distroless', 'harbor', 'buildx'],
    depth: 'flagship',
    readMinutes: 16,
    version: 'v9',
    tracks: ['mid', 'senior'],
    anchors: [
      { href: '#docker-layers', label: '分层缓存命中' },
      { href: '#docker-base', label: '基础镜像与交付' },
    ],
  },
  {
    id: 'release',
    domain: 'delivery',
    label: '发布策略与灰度回滚',
    subtitle: '状态机门禁 · 蓝绿 vs 金丝雀 · 代码回滚与数据不可逆',
    keywords: ['发布', '灰度', '金丝雀', '蓝绿', '滚动更新', '回滚', 'maxsurge', 'readiness'],
    depth: 'flagship',
    readMinutes: 16,
    version: 'v9',
    tracks: ['mid', 'senior', 'architect'],
    anchors: [
      { href: '#rel-rollout', label: '滚动门禁仿真' },
      { href: '#rel-rollback', label: '回滚决策矩阵' },
    ],
  },
  {
    id: 'cicd',
    domain: 'delivery',
    label: 'CI/CD 流水线与制品',
    subtitle: 'DAG 门禁 · 同一制品多环境晋升 · 配置外置与可追溯',
    keywords: ['cicd', 'ci', 'cd', '流水线', '制品', 'configmap', 'semver', '门禁'],
    depth: 'flagship',
    readMinutes: 14,
    version: 'v9',
    tracks: ['mid', 'senior'],
    anchors: [
      { href: '#cicd-dag', label: '流水线门禁 DAG' },
      { href: '#cicd-artifact', label: '制品晋升原则' },
    ],
  },
  {
    id: 'flyway',
    domain: 'delivery',
    label: 'Flyway 数据库版本迁移',
    subtitle: 'Checksum 校验 · 前向修复替代 undo · CI 破坏性 SQL 门禁',
    keywords: ['flyway', '数据库迁移', 'migration', 'checksum', 'baseline', 'schema', 'ddl'],
    depth: 'flagship',
    readMinutes: 13,
    version: 'v9',
    tracks: ['mid', 'senior'],
    anchors: [
      { href: '#flyway-sim', label: '迁移校验冲突' },
      { href: '#flyway-rules', label: '前向修复规范' },
    ],
  },
  {
    id: 'testpyramid',
    domain: 'delivery',
    label: '测试金字塔与 Testcontainers',
    subtitle: '反馈速度×置信度 · 契约测试 · 禁 Mock 边界与 Flaky 治理',
    keywords: ['测试', 'junit', 'testcontainers', 'mockmvc', '契约测试', '集成测试', 'flaky', '覆盖率'],
    depth: 'flagship',
    readMinutes: 17,
    version: 'v9',
    tracks: ['mid', 'senior', 'architect'],
    anchors: [
      { href: '#test-pyr', label: '金字塔成本曲线' },
      { href: '#test-mock', label: '何时禁止 Mock' },
    ],
  },
  {
    id: 'datavalidate',
    domain: 'delivery',
    label: '双写校验与迁移对账',
    subtitle: '双写五类不一致 · 行数/校验和比对 · 止损与暂不切换决策',
    keywords: ['双写', '对账', '数据迁移', '校验和', '一致性', '补偿', '回滚判据', '验证'],
    depth: 'flagship',
    readMinutes: 17,
    version: 'v9',
    tracks: ['senior', 'architect'],
    anchors: [
      { href: '#dv-dual', label: '双写故障注入' },
      { href: '#dv-reconcile', label: '校验与决策矩阵' },
    ],
  },

  // Cloud & AI (4)
  {
    id: 'k8s',
    domain: 'cloud',
    label: 'K8s 探针 & 优雅停机',
    subtitle: 'preStop 摘流 · 防发布期 502 · 探针分工',
    keywords: ['k8s', 'kubernetes', '探针', 'prestop', '优雅停机', '502', 'docker'],
    depth: 'flagship',
    readMinutes: 16,
    version: 'v2',
    tracks: ['mid', 'senior', 'architect'],
    anchors: [
      { href: '#k8s-graceful', label: '优雅停机与 502' },
      { href: '#k8s-probes', label: '健康探针分工' },
    ],
  },
  {
    id: 'k8sadv',
    domain: 'cloud',
    label: 'K8s 进阶与 cgroup 调优',
    subtitle: 'HPA 弹性冷启动 · 金丝雀切流 · MaxRAMPercentage',
    keywords: ['k8s', 'hpa', 'cgroup', 'oomkilled', 'maxrampercentage', '金丝雀', '蓝绿', 'mesh'],
    depth: 'flagship',
    readMinutes: 18,
    version: 'v5',
    tracks: ['senior', 'architect', 'ai'],
    anchors: [
      { href: '#k8s-cgroup', label: 'cgroup 与 JVM 内存' },
      { href: '#k8s-canary', label: '金丝雀与 HPA 扩缩' },
    ],
  },
  {
    id: 'k8sspring',
    domain: 'cloud',
    label: 'Spring Cloud 上 K8s 语义对齐',
    shortLabel: 'SC×K8s',
    subtitle: 'DNS TTL 错位 · 三层串行停机 · ConfigMap 陷阱与安全基线',
    keywords: ['spring cloud', 'kubernetes', 'k8s', 'dns ttl', 'inetaddr', 'configmap', 'subpath', 'refreshscope', 'pdb', 'cilium', 'argo rollouts'],
    depth: 'flagship',
    readMinutes: 19,
    version: 'v9',
    tracks: ['senior', 'architect'],
    anchors: [
      { href: '#k8sspring-dns', label: 'DNS TTL 错位' },
      { href: '#k8sspring-shutdown', label: '三层串行停机' },
      { href: '#k8sspring-config', label: 'ConfigMap 陷阱' },
      { href: '#k8sspring-align', label: '语义分工与基线' },
    ],
  },
  {
    id: 'netty',
    domain: 'cloud',
    label: 'Netty & 虚拟线程',
    subtitle: 'Reactor 粘包 · ByteBuf 零拷贝 · JDK 21/24 Pinning',
    keywords: ['netty', 'reactor', 'bytebuf', 'pinning', 'jep491', '虚拟线程', 'loom'],
    depth: 'flagship',
    readMinutes: 17,
    version: 'v2',
    tracks: ['senior', 'architect'],
    anchors: [
      { href: '#netty-reactor', label: 'Reactor 与粘包拆包' },
      { href: '#java21-loom', label: 'Java 21 虚拟线程' },
    ],
  },
  {
    id: 'longconn',
    domain: 'cloud',
    label: '长连接集群与重连风暴',
    subtitle: '容量三约束 · 心跳退避抖动 · 跨节点会话路由与分批发布',
    keywords: ['长连接', '心跳', '重连风暴', 'jitter', '会话路由', '离线补拉', 'im', '推送'],
    depth: 'flagship',
    readMinutes: 16,
    version: 'v9',
    tracks: ['senior', 'architect'],
    anchors: [
      { href: '#lc-storm', label: '重连风暴仿真' },
      { href: '#lc-route', label: '会话路由与补拉' },
    ],
  },
  {
    id: 'asyncjob',
    domain: 'cloud',
    label: '异步长任务状态机',
    subtitle: '状态流转 · 幂等去重 · 轮询 vs 签名回调与僵尸任务回收',
    keywords: ['异步任务', '状态机', '幂等键', 'webhook', '轮询', '退避重试', '长任务'],
    depth: 'flagship',
    readMinutes: 15,
    version: 'v9',
    tracks: ['mid', 'senior', 'architect'],
    anchors: [
      { href: '#aj-fsm', label: '状态机与退避' },
      { href: '#aj-cb', label: '轮询与回调安全' },
    ],
  },
  {
    id: 'ai',
    domain: 'cloud',
    label: 'Spring AI & RAG',
    subtitle: 'Chunking · BM25+向量 RRF · Rerank · 引用约束',
    keywords: ['spring ai', 'rag', 'rrf', 'bm25', '向量', 'rerank', 'langchain4j'],
    depth: 'flagship',
    readMinutes: 16,
    version: 'v2',
    tracks: ['ai', 'senior'],
    anchors: [{ href: '#spring-ai-rag', label: 'RAG 检索与 Rerank' }],
  },
  {
    id: 'mcp',
    domain: 'cloud',
    label: 'MCP & Agent 工作流',
    subtitle: '协议交互时序 · Tool Calling · Token 预算与背压',
    keywords: ['mcp', 'agent', 'tool calling', 'function calling', 'sse', 'token', 'llm', 'ai'],
    depth: 'flagship',
    readMinutes: 18,
    version: 'v4',
    tracks: ['ai', 'senior', 'architect'],
    anchors: [
      { href: '#mcp-flow', label: 'MCP 协议时序' },
      { href: '#mcp-budget', label: 'Token 预算与 SSE' },
    ],
  },
  {
    id: 'aigateway',
    domain: 'cloud',
    label: 'AI Gateway & 离线评测',
    subtitle: '语义缓存隔离 · 429 降级路由 · Recall@K & Faithfulness',
    keywords: ['ai gateway', '语义缓存', 'eval', 'faithfulness', 'recall', '限流', '降级路由'],
    depth: 'flagship',
    readMinutes: 18,
    version: 'v7',
    tracks: ['ai', 'senior', 'architect'],
    anchors: [
      { href: '#aigw-router', label: 'AI 网关与缓存阈值' },
      { href: '#aigw-eval', label: 'RAG 离线评测' },
    ],
  },
];

export const TOPIC_MAP: Record<TopicId, TopicMeta> = TOPICS.reduce(
  (acc, item) => {
    const normalizedDepth: DepthTier =
      item.domain === 'overview'
        ? item.id === 'quiz'
          ? 'flagship'
          : 'meta'
        : CORE_LAB_IDS.has(item.id)
          ? 'flagship'
          : 'standard';
    acc[item.id] = { ...item, depth: normalizedDepth };
    return acc;
  },
  {} as Record<TopicId, TopicMeta>
);

export const STUDY_TOPICS = TOPICS.filter((t) => t.domain !== 'overview').map((t) => TOPIC_MAP[t.id]);
export const CORE_LAB_TOPICS = STUDY_TOPICS.filter((t) => CORE_LAB_IDS.has(t.id));
export const REFERENCE_TOPICS = STUDY_TOPICS.filter((t) => !CORE_LAB_IDS.has(t.id));

export function getContentTier(topicId: TopicId): ContentTier {
  const meta = TOPIC_MAP[topicId];
  if (!meta || meta.domain === 'overview') return 'meta';
  return CORE_LAB_IDS.has(topicId) ? 'core-lab' : 'reference';
}

export function getPrevNextTopic(topicId: TopicId): {
  prev: TopicMeta | null;
  next: TopicMeta | null;
} {
  const idx = STUDY_TOPICS.findIndex((t) => t.id === topicId);
  if (idx === -1) {
    return { prev: null, next: STUDY_TOPICS[0] ?? null };
  }
  return {
    prev: idx > 0 ? STUDY_TOPICS[idx - 1] : null,
    next: idx < STUDY_TOPICS.length - 1 ? STUDY_TOPICS[idx + 1] : null,
  };
}

export function isValidTopicId(value: string): value is TopicId {
  return value in TOPIC_MAP;
}
