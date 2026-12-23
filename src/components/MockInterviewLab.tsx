import { useMemo, useState } from 'react';
import { ArrowRight, CheckCircle2, Eye, RotateCcw, XCircle } from 'lucide-react';
import { DOMAINS, type DomainId, type TopicId } from '../data/topics';
import { LabHero } from './lab/LabKit';

interface QuizQuestion {
  id: string;
  domain: DomainId;
  question: string;
  options: string[];
  correctIdx: number;
  explanation: string;
  targetTopic: TopicId;
}

const QUIZ_BANK: QuizQuestion[] = [
  // Core & Network (11)
  {
    id: 'q-hm-1', domain: 'core',
    question: 'JDK 8 HashMap 链表长度达到 8 时，若当前桶数组容量为 32，会发生什么？',
    options: ['立刻树化为红黑树', '先触发 resize() 扩容至 64，暂不树化', '直接抛 IllegalStateException', '退化为头插法'],
    correctIdx: 1,
    explanation: '必须同时满足 TREEIFY_THRESHOLD >= 8 且 capacity >= MIN_TREEIFY_CAPACITY (64) 才会树化；容量 32 时优先扩容分散节点。',
    targetTopic: 'hashmap',
  },
  {
    id: 'q-chm-1', domain: 'core',
    question: 'JDK 8 ConcurrentHashMap 为什么禁止插入 null 键和 null 值？',
    options: ['数组不能存 null', '并发场景下 get(k)==null 会无法区分“键不存在”与“值为 null”（containsKey 存在竞态二义性）', '会破坏红黑树旋转', '性能开销太大'],
    correctIdx: 1,
    explanation: '多线程下先 containsKey 再 get 无法保持原子性，Doug Lea 明确禁止 null 消除语义歧义。',
    targetTopic: 'concurrent',
  },
  {
    id: 'q-tp-1', domain: 'core',
    question: 'ThreadPoolExecutor 执行新任务的真实顺序是？',
    options: ['core → max → queue → reject', 'core → queue → max → reject', 'queue → core → max → reject', 'max → core → queue → reject'],
    correctIdx: 1,
    explanation: '只有核心线程满了才入队，队列满了才会创建非核心线程直至 maximumPoolSize，最后触发拒绝策略。',
    targetTopic: 'threadpool',
  },
  {
    id: 'q-aqs-1', domain: 'core',
    question: 'ReentrantLock 非公平锁相比公平锁吞吐量更高的核心原因是？',
    options: ['直接绕过 volatile 变量', '新线程允许 CAS 插队抢锁，省去挂起唤醒 OS 线程的昂贵上下文切换', '不维护 CLH 队列', '支持多把锁同时持有'],
    correctIdx: 1,
    explanation: '刚释放锁时当前唤醒线程往往还在内核调度路上，新到达线程顺手 CAS 拿锁极大提升了 CPU 缓存与吞吐利用率。',
    targetTopic: 'aqs',
  },
  {
    id: 'q-sync-1', domain: 'core',
    question: 'synchronized 偏向锁对象一旦调用了未重写的 `System.identityHashCode()`，会发生什么？',
    options: ['直接抛出异常', '偏向锁立刻撤销并升级（因 64 位 Mark Word 装不下线程 ID 和 identityHashCode）', '自动转为公平锁', '没有任何影响'],
    correctIdx: 1,
    explanation: 'Mark Word 在偏向锁态存放 ThreadId，而无锁态存 identityHashCode，两者比特位复用冲突。',
    targetTopic: 'sync',
  },
  {
    id: 'q-vol-1', domain: 'core',
    question: '为什么 volatile 无法保证 `count++` 的线程安全？',
    options: ['volatile 不保证可见性', 'count++ 由“读-改-写”三条字节码组成，线程交错仍会丢失更新', 'volatile 只能修饰 boolean', '编译器会删除 volatile'],
    correctIdx: 1,
    explanation: 'volatile 只保证可见性与禁止重排序，复合操作必须使用 AtomicInteger (CAS) 或 synchronized。',
    targetTopic: 'volatile',
  },
  {
    id: 'q-juc-1', domain: 'core',
    question: 'ThreadLocalMap 的 Entry 为什么把 Key 设计成弱引用，但 Value 依然是强引用？',
    options: ['为了防止 Value 被提前回收导致空指针；仍需手动 remove()', '完全杜绝所有内存泄漏', '让 GC 跳过整个 ThreadLocalMap', '提升 hash 计算速度'],
    correctIdx: 0,
    explanation: '线程池复用导致 Thread 长期存活，Value 仍被 Entry 强引用挂着，必须在 finally 块显式 remove()。',
    targetTopic: 'threadlocal',
  },
  {
    id: 'q-cl-1', domain: 'core',
    question: 'Tomcat 为什么要打破双亲委派模型？',
    options: ['提高字符串拼接速度', '同一容器下部署多个 WebApp 时，需要隔离各自依赖的不同版本第三方库（如 Spring 5 vs 6）', '禁止加载 JDK 核心类', '避免类文件校验'],
    correctIdx: 1,
    explanation: '每个 WebApp 有独立的 WebAppClassLoader，先自行尝试加载业务类，共享基础类再向上委派。',
    targetTopic: 'classloader',
  },
  {
    id: 'q-jvm-1', domain: 'core',
    question: '并发三色标记中，漏标（存活对象被误回收）必须同时满足哪两个条件？',
    options: ['老年代满 + Young GC', '赋值器插入了黑色→白色新引用，且删除了灰色→该白色对象的所有引用', '只开启 SerialGC', '存在循环引用'],
    correctIdx: 1,
    explanation: 'CMS 用增量更新破坏第一条，G1 用 SATB 原始快照破坏第二条。',
    targetTopic: 'jvm',
  },
  {
    id: 'q-tcp-1', domain: 'core',
    question: '线上 `netstat` 发现大量 CLOSE_WAIT 连接，最可能的根因是？',
    options: ['短连接太多需要调大 port range', '应用收到对方 FIN 后未及时调用 close() 归还连接', 'TCP 半连接队列溢出', 'DNS 解析超时'],
    correctIdx: 1,
    explanation: 'CLOSE_WAIT 出现在被动关闭方，通常是 HttpClient 响应体或 Socket 未正确关闭造成泄漏。',
    targetTopic: 'tcp',
  },
  {
    id: 'q-linux-1', domain: 'core',
    question: '容器内 Java 服务触发 Linux OOMKilled，但监控显示 JVM 堆内存只用了 55%，最可能原因？',
    options: ['HashMap 扩容了', '堆外内存（DirectByteBuffer / Metaspace / 线程栈）加上堆总和突破了容器 cgroup 上限', '垃圾回收器太慢', 'CPU 使用率太低'],
    correctIdx: 1,
    explanation: '容器进程真实物理内存 RSS = Heap + Metaspace + DirectMemory + 线程栈 + Native SO，常被忽略。',
    targetTopic: 'linuxoffheap',
  },
  {
    id: 'q-java21-1', domain: 'core',
    question: 'Java 21/25 中，为什么官方推荐用 `ScopedValue` 在虚拟线程中替代 `ThreadLocal`？',
    options: ['ScopedValue 支持无限修改', '不可变、作用域自动绑定释放，避免数百万虚拟线程造成海量 Map 复制与泄漏', '只支持 int 类型', '兼容 JDK 8'],
    correctIdx: 1,
    explanation: '虚拟线程数量可达百万级，ThreadLocal 的可变存储与父子复制开销过高且容易忘记 remove()。',
    targetTopic: 'javamodern',
  },

  // Middleware & Storage (11)
  {
    id: 'q-mysql-bplus', domain: 'middleware',
    question: 'InnoDB 为什么选择 B+ 树而不是 B 树作为主键索引？',
    options: ['B+ 树不支持范围查询', 'B+ 树非叶子节点不存数据行，单 16KB 页扇出更大树更矮，且叶子双向链表极利范围扫描', 'B 树不能存自增 ID', 'B+ 树写入无磁盘 IO'],
    correctIdx: 1,
    explanation: '千万级数据通常只需 3–4 层树高，极大减少了磁盘随机页读取次数。',
    targetTopic: 'mysql',
  },
  {
    id: 'q-mvcc-1', domain: 'middleware',
    question: 'MySQL RR 隔离级别下，普通快照读靠 MVCC 防不可重复读，而当前读（SELECT ... FOR UPDATE）靠什么防幻读？',
    options: ['Undo Log', 'Next-Key Lock（记录锁 + 间隙锁）', 'Redo Log', '表级乐观锁'],
    correctIdx: 1,
    explanation: '间隙锁锁住索引区间，防止其他事务在范围内插入新记录破坏当前读一致性。',
    targetTopic: 'mvcc',
  },
  {
    id: 'q-mysql-1', domain: 'middleware',
    question: 'MySQL 2PC 崩溃恢复时，若发现 Redo 处于 PREPARE 且 Binlog 已完整存在该 XID，会怎么处理？',
    options: ['直接回滚丢弃事务', '主动补提交该事务，保证主从一致', '进入只读锁死等待人工介入', '清空 Binlog 重启'],
    correctIdx: 1,
    explanation: 'Binlog 已落盘意味着从库可能已拉取并应用该事务，因此重启恢复会以 Binlog 为准补提交 Redo。',
    targetTopic: 'mysqlengine',
  },
  {
    id: 'q-pg-1', domain: 'middleware',
    question: '相比 MySQL InnoDB，PostgreSQL 频繁 UPDATE 同一行更容易出现表膨胀的根本原因是？',
    options: ['PG 不支持主键索引', 'PG 采用追加写，旧版本死元组留在主堆表中依赖 VACUUM 清理', 'PG 默认开启全表锁', 'PG 不支持 MVCC'],
    correctIdx: 1,
    explanation: 'InnoDB 原地改行并把旧版本写进 Undo Log；PG 在主堆表追加新物理行（新 ctid），旧行标记 xmax 成为 dead tuple。',
    targetTopic: 'postgres',
  },
  {
    id: 'q-lsm-1', domain: 'middleware',
    question: 'RocksDB / TiKV / Cassandra 等 LSM-Tree 引擎为什么写吞吐远超 B+ 树？',
    options: ['不落盘只存内存', '把随机写转为内存 MemTable + WAL 顺序追加写，后台异步合并不可变 SSTable', '没有锁', '不校验数据类型'],
    correctIdx: 1,
    explanation: '代价是读放大（可能查多层 SSTable，需靠布隆过滤器剪枝）与后台 Compaction 带来的 CPU/IO 抖动。',
    targetTopic: 'lsmtree',
  },
  {
    id: 'q-raft-1', domain: 'middleware',
    question: 'Raft 集群 5 个节点中如果网络分区成 {2 节点} 和 {3 节点}，哪一侧可以正常选举并接受新写入？',
    options: ['{2 节点} 一侧', '{3 节点} 多数派一侧（Quorum = 3）', '两侧都能正常写', '两侧全部永久停机'],
    correctIdx: 1,
    explanation: 'Raft 要求多数派（N/2 + 1 = 3）确认，天然防止少数派脑裂双写。',
    targetTopic: 'raft',
  },
  {
    id: 'q-sharding-1', domain: 'middleware',
    question: '基因法分库分表最核心解决什么问题？',
    options: ['彻底替代分布式事务', '让按 user_id 和按 order_id 两个维度查询都能精准命中同一分片', '防止 Snowflake 时钟回拨', '提升单个 SQL 聚合速度'],
    correctIdx: 1,
    explanation: '将分片键 user_id 的低位基因比特嵌入 order_id 末尾，使两类查询无需全库广播扫描。',
    targetTopic: 'sharding',
  },
  {
    id: 'q-redis-1', domain: 'middleware',
    question: 'Redis 缓存「先更新 DB，再删除缓存」极端并发下仍可能出现脏数据的原因是？',
    options: ['Redis 不支持 DEL 命令', '读请求缓存未命中查到旧值后被暂停，写请求改 DB 并删缓存完成后，旧读请求才把旧值回写缓存', 'TCP 乱序', '布隆过滤器误判'],
    correctIdx: 1,
    explanation: '虽然概率极低（读操作比写慢得多），但严谨场景仍需短 TTL、延迟双删或订阅 Binlog 异步删缓存。',
    targetTopic: 'rediscache',
  },
  {
    id: 'q-es-1', domain: 'middleware',
    question: 'Elasticsearch 中为什么应禁止线上使用 `from=50000, size=20` 做深分页？',
    options: ['ES 不支持排序', '每个分片都要先查出前 50,020 条再汇聚到协调节点排序丢弃前 5 万条，极易打爆内存和 CPU', '只允许查 10 条', '会导致索引损坏'],
    correctIdx: 1,
    explanation: '深度翻页必须使用 `search_after`（配合唯一排序字段 / PIT 快照）。',
    targetTopic: 'es',
  },
  {
    id: 'q-mq-1', domain: 'middleware',
    question: 'Kafka 实现高吞吐传输时使用的 `sendfile` 零拷贝优化到底消除了什么？',
    options: ['彻底去掉网卡', '消除了数据在内核页缓存与用户态进程缓冲之间的冗余 CPU 拷贝与上下文切换', '省去了磁盘存储', '取代了消费组'],
    correctIdx: 1,
    explanation: 'PageCache 数据直接经 DMA 通道发送到网卡 Socket 缓冲，极大节省 CPU。',
    targetTopic: 'mq',
  },
  {
    id: 'q-olap-1', domain: 'middleware',
    question: '为什么不推荐往 ClickHouse MergeTree 高频单条实时 INSERT / UPDATE？',
    options: ['不支持 SQL 语法', '数据 Part 不可变，单条写入和 Mutation 会引发海量碎片合并与重写 I/O', '最大只支持 100 万行', '不支持数字类型'],
    correctIdx: 1,
    explanation: 'ClickHouse 为批量攒批列存 OLAP 设计，推荐在 Flink/Kafka 侧攒批写入。',
    targetTopic: 'olap',
  },

  // Distributed & Spring (8)
  {
    id: 'q-spring-ioc', domain: 'distributed',
    question: 'Spring 三级缓存解循环依赖时，为什么不能只用二级缓存？',
    options: ['性能不够', '只有真正发生循环依赖时才需通过 ObjectFactory 提前暴露 AOP 代理对象，避免破坏 Bean 生命周期规范', 'JDK 8 不支持', '二级缓存线程不安全'],
    correctIdx: 1,
    explanation: '三级缓存 `singletonFactories` 存 lambda 回调，确保无循环依赖的 Bean 仍按正常时机在初始化后创建代理。',
    targetTopic: 'spring',
  },
  {
    id: 'q-spring-1', domain: 'distributed',
    question: '以下哪种情况会导致 @Transactional 静默失效（完全不回滚）？',
    options: ['方法抛出了 NullPointerException', '同类中 outer() 直接调用 this.inner()', '使用 TransactionTemplate 包裹', '方法为 public 且抛 RuntimeException'],
    correctIdx: 1,
    explanation: 'this.inner() 绕过了 Spring 动态代理对象，切面根本不会被触发。',
    targetTopic: 'springpitfalls',
  },
  {
    id: 'q-hikari-1', domain: 'distributed',
    question: '为什么将 HikariCP 最大连接数从 20 盲目调成 200 往往让数据库更慢？',
    options: ['JDBC 限制最多 50 个连接', '数据库高效并发受限于自身 CPU/磁盘，过多连接造成剧烈上下文切换与锁争抢', '连接多了会走 HTTP', 'GC 会直接崩溃'],
    correctIdx: 1,
    explanation: '参考官方经验公式 `(CPU_core * 2) + spindle_count`，按实例平摊总连接数。',
    targetTopic: 'springpitfalls',
  },
  {
    id: 'q-sec-1', domain: 'distributed',
    question: 'OAuth 2.1 强制要求授权码模式搭配 PKCE 的核心目的是？',
    options: ['加密数据库密码', '即使一次性 Authorization Code 被截获，攻击者也因缺少明文 code_verifier 无法换取 Token', '省去 HTTPS 证书', '让 JWT 永不过期'],
    correctIdx: 1,
    explanation: '兑换 Token 时服务端重新计算 SHA256(code_verifier) 校验与最初的 code_challenge 是否一致。',
    targetTopic: 'security',
  },
  {
    id: 'q-nacos-1', domain: 'distributed',
    question: 'Nacos 2.x 的配置推送与服务实例同步相比 1.x HTTP 短连接长轮询的核心升级是？',
    options: ['改成文件共享', '切换到 gRPC 双向长连接主动推送，显著降低 CPU 与连接数开销', '去掉了命名空间', '仅支持 AP 模式'],
    correctIdx: 1,
    explanation: '临时实例默认走 AP Distro，持久化配置/实例走 CP Raft。',
    targetTopic: 'gov',
  },
  {
    id: 'q-lock-1', domain: 'distributed',
    question: '使用 Redisson `lock.tryLock(3, 30, TimeUnit.SECONDS)` 会带来什么隐藏风险？',
    options: ['看门狗自动续期不会启动，业务执行超过 30 秒锁会被提前释放', '会直接抛死锁异常', '会改成公平锁', '无法释放锁'],
    correctIdx: 0,
    explanation: '只有不显式传入 leaseTime（默认 -1）时，Redisson Watchdog 才会每 10s 自动续期。',
    targetTopic: 'distlock',
  },
  {
    id: 'q-tx-1', domain: 'distributed',
    question: 'RocketMQ 事务半消息的核心自愈机制是什么？',
    options: ['永久阻塞等待', '当本地事务执行后 Broker 未收到 Commit/Rollback 二次确认时，主动发起事务状态回查', '自动跳过消息', '回滚所有下游队列'],
    correctIdx: 1,
    explanation: '生产端实现回查接口，查询本地 DB 事务真实是否已提交，确保消息与本地写最终一致。',
    targetTopic: 'disttx',
  },
  {
    id: 'q-ddd-1', domain: 'distributed',
    question: 'DDD 中「防腐层（ACL, Anti-Corruption Layer）」的主要作用是？',
    options: ['加密数据库表', '在当前限界上下文调用外部遗留系统/第三方接口时做模型转换隔离，防止外部脏语义污染核心领域模型', '替代网关限流', '做消息压缩'],
    correctIdx: 1,
    explanation: '通过适配器/翻译器解耦上下文间的数据结构与术语差异。',
    targetTopic: 'ddd',
  },

  // HA & Architecture (6)
  {
    id: 'q-seckill-1', domain: 'ha',
    question: '高并发秒杀中，把 100 件单行库存拆成 5 个分段桶后，如果某桶扣空但不回探其他余量桶，会出现？',
    options: ['超卖', '少卖（还有货却提示售罄）', '死锁', '缓存穿透'],
    correctIdx: 1,
    explanation: '哈希偏斜会让部分桶提前归零，必须支持顺序回探其余有余量桶。',
    targetTopic: 'seckill',
  },
  {
    id: 'q-ha-1', domain: 'ha',
    question: '异地多活机房光纤中断后，切换前最关键的防脑裂步骤是？',
    options: ['立刻重启所有上海 Pod', '通过独立仲裁中心吊销旧单元写权限（Fencing 围栏），确认无双写再开放接管', '清空旧机房所有表', '把跨城 DB 改成直连同步写'],
    correctIdx: 1,
    explanation: '光纤中断可能是网络分区而非机器宕机，必须用写围栏防止新旧两主同时写入。',
    targetTopic: 'multiregion',
  },
  {
    id: 'q-res-1', domain: 'ha',
    question: '自适应 BBR 过载保护的核心判据是什么？',
    options: ['只看静态 QPS 阈值', '当 CPU 过高且 inflight > maxPass × minRt 时动态拒绝超额请求，稳住核心 P99', '随机丢掉 50% 请求', '全部走重试'],
    correctIdx: 1,
    explanation: '静态 QPS 阈值无法随接口耗时波动自动调整，BBR 依据历史最大吞吐与最小 RT 实时估算最佳并发。',
    targetTopic: 'resilience',
  },
  {
    id: 'q-obs-1', domain: 'ha',
    question: '线上 Pod 告警“CPU 只有 22%，但接口 RT 950ms 且活跃线程打满”，第一优先排查？',
    options: ['正则死循环', 'Arthas `thread -b` 抓锁阻塞或检查慢 SQL/下游同步 I/O', '调大 JVM Xmx', '增加 CDN 节点'],
    correctIdx: 1,
    explanation: 'CPU 低 + RT 高 + 线程满是典型的阻塞等待特征。',
    targetTopic: 'obs',
  },
  {
    id: 'q-cap-1', domain: 'ha',
    question: '峰值 QPS = 2,000，平均响应时间 RT = 50ms，根据 Little 法则（L = λ × W）瞬时在途并发数 L 约为？',
    options: ['10', '100', '1,000', '10,000'],
    correctIdx: 1,
    explanation: 'L = 2000 req/s × 0.05 s = 100 并发。',
    targetTopic: 'capacity',
  },
  {
    id: 'q-sd-1', domain: 'ha',
    question: '对于 10,000 人活跃大群的 IM 消息存储，最合理的默认架构是？',
    options: ['每次发消息往 1 万个收件箱同步写 1 万行', '读扩散：只写一份群消息表，成员按 seqId 增量拉取', '全部存单机内存 HashMap', '定时全表轮询'],
    correctIdx: 1,
    explanation: '万人大群用写扩散会产生灾难性写放大；读扩散只写 1 份，配合在线推送 + 增量拉取最优。',
    targetTopic: 'sysdesign',
  },

  // Cloud & AI (5)
  {
    id: 'q-k8s-1', domain: 'cloud',
    question: 'K8s 滚动发布期间出现少量 502 错误，最典型的根因与修复是？',
    options: ['镜像太大', 'SIGTERM 瞬间停了服务但 kube-proxy/Ingress 尚未摘除 Endpoint；需在 preStop 中 sleep 摘流缓冲', '没开 Liveness 探针', 'Pod CPU 太多'],
    correctIdx: 1,
    explanation: 'Endpoint 摘流与 SIGTERM 是异步并行的，加 preStop sleep 10–15s 可平滑排空在途流量。',
    targetTopic: 'k8s',
  },
  {
    id: 'q-k8s-2', domain: 'cloud',
    question: '在 K8s 4Gi 内存容器内跑 JDK 17 应用，为什么推荐使用 `-XX:MaxRAMPercentage=70.0` 而非写死 `-Xmx3800m`？',
    options: ['让 GC 完全不运行', '为 Metaspace、DirectBuffer、线程栈与 OS 页留出 ~30% 余量，避免 cgroup OOMKilled', '强制开启 ZGC', '缩小容器镜像'],
    correctIdx: 1,
    explanation: '写死 -Xmx3800m 在 4Gi 容器里极易因堆外内存超限直接被内核 SIGKILL (exit 137)。',
    targetTopic: 'k8sadv',
  },
  {
    id: 'q-netty-1', domain: 'cloud',
    question: 'Netty 主从 Reactor 线程模型中，为什么绝不能在 EventLoop IO 线程里执行慢 SQL 或同步 RPC？',
    options: ['会报语法错误', '少量 EventLoop 线程服务成千上万条连接，阻塞一个 IO 线程会让挂在其上的所有连接同时假死', '无法序列化 JSON', '会绕过 SSL'],
    correctIdx: 1,
    explanation: '耗时业务必须提交给独立的业务线程池（或 Java 21 虚拟线程）。',
    targetTopic: 'netty',
  },
  {
    id: 'q-rag-1', domain: 'cloud',
    question: 'RAG 系统中在向量粗排 Top-50 后加上 Cross-Encoder Rerank 精排的核心价值是？',
    options: ['省去向量库', '大幅提升最终塞入 Prompt 的 Top-5 片段相关性，显著降低大模型幻觉', '加快网络传输', '无限扩大上下文窗口'],
    correctIdx: 1,
    explanation: '向量双塔编码丢失了 Query 与文档间的逐词交叉注意力，精排重打分效果远优于纯余弦相似度。',
    targetTopic: 'ai',
  },
  {
    id: 'q-ai-1', domain: 'cloud',
    question: '在 Spring AI MCP Server 实现订单查询工具时，最致命的安全反模式是？',
    options: ['返回精简 JSON 字段', '让 LLM 直接从模型入参传入 userId 查数据库而不从服务端安全上下文读取', '设置工具超时', '限制最大调用轮次'],
    correctIdx: 1,
    explanation: 'Prompt 注入可能诱导模型传入他人 userId，必须由服务端鉴权上下文强制约束租户/用户归属。',
    targetTopic: 'mcp',
  },
  // v6 - v8 New Production & Flagship Questions (8)
  {
    id: 'q-mq-rebalance', domain: 'distributed',
    question: 'Kafka 新消费者加入时，为什么推荐使用 CooperativeStickyAssignor 而不是默认的 Eager 模式？',
    options: ['可以绕过分区数量限制', 'Eager 会触发全组 Stop-the-World 撤销所有分区导致毛刺，Cooperative 仅渐进收回需迁移的少量分区', '消息不再需要 ACK', '自动开启跨机房复制'],
    correctIdx: 1,
    explanation: '配合静态成员 group.instance.id 可彻底消除发布重启期引发的消费组重平衡风暴。',
    targetTopic: 'mq',
  },
  {
    id: 'q-zgc-gen', domain: 'core',
    question: 'JDK 21 分代 ZGC（Generational ZGC）在大堆（64GB+）场景下，STW 停顿时间目标大约是多少？',
    options: ['50~200 ms', '通常控制在亚毫秒级（< 1 ms），且不随堆大小线性增长', '与堆大小成正比', '每次 Full GC 停顿 2 秒'],
    correctIdx: 1,
    explanation: 'ZGC 基于染色指针与读屏障并发转移对象，分代后大幅降低分配速率高时的 CPU 开销并保持亚毫秒停顿。',
    targetTopic: 'jvm',
  },
  {
    id: 'q-tcc-anomaly', domain: 'distributed',
    question: '分布式事务 TCC 模式下，「Try 请求因网络超时未达，而 Cancel 请求先到达」属于哪种经典异常？',
    options: ['脏读', '空回滚（需记录分支事务日志表防止后续 Try 到达时引发悬挂！）', '幻读', '脑裂'],
    correctIdx: 1,
    explanation: 'Cancel 发现没有 Try 记录时插入「已回滚标记」并直接返回成功；迟到的 Try 看到该标记即拒绝执行（防悬挂）。',
    targetTopic: 'disttx',
  },
  {
    id: 'q-sql-explain', domain: 'middleware',
    question: 'MySQL 中 user_phone 字段是 VARCHAR(20) 且有索引，执行 `WHERE user_phone = 13800138000` 会导致？',
    options: ['走最优 const 索引', '触发字符串→数字隐式类型转换，等价于给索引列套函数，退化为全表扫描（type=ALL）', '自动开启索引下推', '报错语法不合法'],
    correctIdx: 1,
    explanation: 'MySQL 会把每一行的字符串转成浮点数比较，无法复用 B+ 树字符串有序性，务必给数字加单引号。',
    targetTopic: 'sqlplan',
  },
  {
    id: 'q-ghost-ddl', domain: 'middleware',
    question: '相比 pt-osc，GitHub 开源的 gh-ost 在亿级大表 Online DDL 时最大的架构优势是？',
    options: ['直接锁定原表加速拷贝', '无需在原表创建任何 Trigger 触发器，而是伪装成从库解析 ROW Binlog 同步增量并支持动态暂停', '不需要额外磁盘空间', '自动跳过 MDL 元数据锁'],
    correctIdx: 1,
    explanation: '去掉触发器彻底消除了高并发写入放大，但 Cut-over 切表瞬间仍需短时获取 MDL 锁（务必监控长事务）。',
    targetTopic: 'zerodowntime',
  },
  {
    id: 'q-pb-zigzag', domain: 'distributed',
    question: 'Protobuf 中如果要高频传输大量小负数（如 -1、-2），应该选用哪种类型以节省字节？',
    options: ['int32（直接补码 Varint）', 'sint32（先做 ZigZag 映射再 Varint 编码，仅占 1 字节）', 'fixed64', 'string'],
    correctIdx: 1,
    explanation: '普通 int32 编码负数时会把 64 位补码前导 1 全部编进 Varint，哪怕 -1 也要占满 10 字节！',
    targetTopic: 'protobuf',
  },
  {
    id: 'q-uuid-v7', domain: 'middleware',
    question: '相比传统随机 UUIDv4，RFC 9562 新标准 UUIDv7 作为 MySQL/PostgreSQL 主键的核心优势是？',
    options: ['长度只有 16 位', '高 48 位是毫秒级单调时间戳，回归 B+ 树顺序追加写，大幅减少页分裂与缓冲池碎片', '完全不需要磁盘索引', '前端 Number 类型可直接无损存储'],
    correctIdx: 1,
    explanation: 'UUIDv7 兼顾分布式免协调生成与数据库存储局部性，是现代系统替代 UUIDv4 的首选。',
    targetTopic: 'distid',
  },
  {
    id: 'q-ai-eval', domain: 'cloud',
    question: '多租户 AI 网关上线「语义缓存（Redis Vector Cache）」时，最必须防范的安全事故是？',
    options: ['缓存命中太快', '未按 tenantId + userRole 做硬隔离过滤，导致不同租户相似提问串答泄密', 'Embedding 维度过高', 'JSON 无法序列化'],
    correctIdx: 1,
    explanation: '跨租户共享语义缓存会导致严重的隐私与账单数据泄露，必须把租户与权限标签作为前置硬过滤条件。',
    targetTopic: 'aigateway',
  },
];

interface MockInterviewLabProps {
  onNavigateTopic: (topicId: TopicId) => void;
  wrongQuestions: string[];
  solvedQuestions: string[];
  onRecordAnswer: (questionId: string, correct: boolean) => void;
  onClearMistakes: () => void;
}

export function MockInterviewLab({
  onNavigateTopic,
  wrongQuestions,
  solvedQuestions,
  onRecordAnswer,
  onClearMistakes,
}: MockInterviewLabProps) {
  const [domainFilter, setDomainFilter] = useState<'all' | 'mistakes' | DomainId>('all');
  const [mode, setMode] = useState<'choice' | 'oral'>('choice');
  const [picks, setPicks] = useState<Record<string, number>>({});
  const [revealed, setRevealed] = useState<Record<string, boolean>>({});

  const visible = useMemo(() => {
    if (domainFilter === 'mistakes') {
      return QUIZ_BANK.filter((q) => wrongQuestions.includes(q.id));
    }
    if (domainFilter === 'all') return QUIZ_BANK;
    return QUIZ_BANK.filter((q) => q.domain === domainFilter);
  }, [domainFilter, wrongQuestions]);

  return (
    <div id="quiz-top" className="max-w-[1160px] mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-8">
      <LabHero
        eyebrow={`v8 闭环升级 · ${QUIZ_BANK.length} 道高频题库 + 口述自检模式`}
        title="高频面试连环自测与持久化错题本"
        description={
          <>
            覆盖全站 6 大能力域共 <strong className="text-[#0F172A]">{QUIZ_BANK.length} 道精选真实坑点题</strong>，支持「单选快测」与「口述遮挡自检（记住 / 模糊 / 不会）」。答错或标“不会”的题目自动存入本地错题本。
          </>
        }
      />

      {/* Mode & Filter Bar */}
      <section className="bg-white border border-[#E2E6EC] rounded-xl p-4 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex gap-1 p-1 bg-[#E2E6EC]/60 rounded-md self-start">
            <button
              type="button"
              onClick={() => setMode('choice')}
              className={`px-3 py-1.5 rounded text-xs font-semibold cursor-pointer ${
                mode === 'choice' ? 'bg-white text-[#1D4ED8] shadow-xs' : 'text-[#475569]'
              }`}
            >
              单选速刷模式
            </button>
            <button
              type="button"
              onClick={() => setMode('oral')}
              className={`px-3 py-1.5 rounded text-xs font-semibold cursor-pointer ${
                mode === 'oral' ? 'bg-white text-[#1D4ED8] shadow-xs' : 'text-[#475569]'
              }`}
            >
              口述自检模式
            </button>
          </div>

          <div className="flex items-center gap-3 text-xs font-mono">
            <span className="text-[#0F766E] font-semibold">
              已掌握 {solvedQuestions.length}/{QUIZ_BANK.length}
            </span>
            {wrongQuestions.length > 0 && (
              <button
                type="button"
                onClick={onClearMistakes}
                className="inline-flex items-center gap-1 text-[#64748B] hover:text-[#B91C1C] cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                清空错题
              </button>
            )}
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5 pt-2 border-t border-[#F1F5F9]">
          {[
            { id: 'all', label: `全部 (${QUIZ_BANK.length})` },
            { id: 'mistakes', label: `错题本 (${wrongQuestions.length})` },
            ...DOMAINS.filter((d) => d.id !== 'overview').map((d) => ({ id: d.id, label: d.shortLabel })),
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setDomainFilter(tab.id as typeof domainFilter)}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer transition-colors ${
                domainFilter === tab.id
                  ? 'bg-[#0F172A] text-white'
                  : 'bg-[#F8FAFC] text-[#475569] hover:bg-[#E2E6EC]/70'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </section>

      {/* Questions */}
      <div id="quiz-mistakes" className="space-y-4">
        {visible.length === 0 ? (
          <div className="bg-white border border-[#E2E6EC] rounded-xl p-10 text-center text-sm text-[#64748B]">
            错题本目前为空，去「全部」做几道实战题检验一下吧。
          </div>
        ) : (
          visible.map((q, i) => {
            const domLabel = DOMAINS.find((d) => d.id === q.domain)?.shortLabel ?? '';
            const picked = picks[q.id];
            const answered = picked !== undefined;
            const isCorrect = picked === q.correctIdx;
            const isRevealed = Boolean(revealed[q.id]);

            return (
              <article key={q.id} className="bg-white border border-[#E2E6EC] rounded-xl p-4 sm:p-6 space-y-4">
                <div className="space-y-1">
                  <div className="text-[11px] font-mono text-[#64748B] flex items-center gap-2">
                    <span>#{i + 1} · {domLabel}</span>
                    {solvedQuestions.includes(q.id) && <span className="text-[#0F766E] font-semibold">已掌握</span>}
                    {wrongQuestions.includes(q.id) && <span className="text-[#B91C1C] font-semibold">待复盘</span>}
                  </div>
                  <h2 className="text-sm sm:text-[15px] font-bold text-[#0F172A] leading-snug">
                    {q.question}
                  </h2>
                </div>

                {mode === 'choice' ? (
                  <>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {q.options.map((opt, idx) => {
                        let cls = 'border-[#E2E6EC] bg-[#F8FAFC] hover:border-[#1D4ED8]/60 text-[#334155]';
                        if (answered) {
                          if (idx === q.correctIdx) cls = 'border-[#0F766E] bg-[#F0FDFA] text-[#0F766E] font-semibold';
                          else if (idx === picked) cls = 'border-[#B91C1C] bg-[#FEF2F2] text-[#B91C1C]';
                          else cls = 'border-[#E2E6EC] bg-white text-[#94A3B8]';
                        }
                        return (
                          <button
                            key={opt}
                            type="button"
                            onClick={() => {
                              if (answered) return;
                              setPicks((prev) => ({ ...prev, [q.id]: idx }));
                              onRecordAnswer(q.id, idx === q.correctIdx);
                            }}
                            className={`text-left p-3 rounded-lg border text-xs sm:text-[13px] leading-relaxed cursor-pointer transition-colors ${cls}`}
                          >
                            <span className="font-mono font-bold mr-2">{String.fromCharCode(65 + idx)}.</span>
                            {opt}
                          </button>
                        );
                      })}
                    </div>

                    {answered && (
                      <div className={`p-4 rounded-lg border text-xs leading-relaxed flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${isCorrect ? 'bg-[#F0FDFA] border-[#99F6E4] text-[#115E59]' : 'bg-[#FEF2F2] border-[#FECACA] text-[#7F1D1D]'}`}>
                        <div className="flex items-start gap-2">
                          {isCorrect ? <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-[#0F766E]" /> : <XCircle className="w-4 h-4 shrink-0 mt-0.5 text-[#B91C1C]" />}
                          <span><strong>{isCorrect ? '回答正确：' : '解析：'}</strong>{q.explanation}</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => onNavigateTopic(q.targetTopic)}
                          className="shrink-0 inline-flex items-center gap-1 font-semibold text-[#1D4ED8] hover:text-[#1E40AF] cursor-pointer whitespace-nowrap"
                        >
                          对应实验 <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </>
                ) : (
                  <div className="space-y-3">
                    {!isRevealed ? (
                      <button
                        type="button"
                        onClick={() => setRevealed((prev) => ({ ...prev, [q.id]: true }))}
                        className="px-4 py-2 rounded-md border border-[#1D4ED8] text-[#1D4ED8] hover:bg-[#EFF6FF] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        先口述一遍，再点击核对核心要点
                      </button>
                    ) : (
                      <div className="p-4 rounded-lg bg-[#F8FAFC] border border-[#E2E6EC] space-y-3 text-xs leading-relaxed">
                        <div className="text-[#0F172A]">
                          <strong>参考要点：</strong>{q.options[q.correctIdx]} —— {q.explanation}
                        </div>
                        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                          <div className="flex gap-2">
                            <button
                              type="button"
                              onClick={() => onRecordAnswer(q.id, true)}
                              className="px-3 py-1.5 rounded border border-[#99F6E4] bg-[#F0FDFA] text-[#0F766E] font-semibold cursor-pointer"
                            >
                              记住了
                            </button>
                            <button
                              type="button"
                              onClick={() => onRecordAnswer(q.id, false)}
                              className="px-3 py-1.5 rounded border border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C] font-semibold cursor-pointer"
                            >
                              模糊 / 加入错题
                            </button>
                          </div>
                          <button
                            type="button"
                            onClick={() => onNavigateTopic(q.targetTopic)}
                            className="inline-flex items-center gap-1 font-semibold text-[#1D4ED8] cursor-pointer"
                          >
                            回看可视化 <ArrowRight className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </article>
            );
          })
        )}
      </div>
    </div>
  );
}
