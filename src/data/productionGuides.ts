/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type { TopicId } from './topics';

export interface ProductionFailure {
  symptom: string;
  check: string;
}

export interface ProductionTradeoff {
  option: string;
  cost: string;
}

export interface ProductionGuide {
  capacity: string;
  baselineNote: string;
  failures: ProductionFailure[];
  tradeoffs: ProductionTradeoff[];
  verify: string[];
  cost: string;
}

/**
 * 通用生产层「生产五问」指南（L2）。
 * 严格保持公开通用工程教材口径，不引用任何私有系统或未压测的虚构数值。
 */
export const PRODUCTION_GUIDES: Partial<Record<TopicId, ProductionGuide>> = {
  netty: {
    capacity:
      '单机长连接上限 ≈ min(可用堆外+堆内存 / 每连接上下文开销, ulimit -n 句柄上限, 业务线程池消化速率)。Boss 通常 1~2 线程，Worker 按 CPU 核数 × 2 起步，实际拐点取决于协议解析与 TLS 握手耗时。',
    baselineNote: '参数区间依赖报文大小、TLS 策略与业务耗时，上线前需按真实包体压测标定。',
    failures: [
      {
        symptom: '发布重启瞬间 CPU 打满、握手超时激增',
        check: '先看 TCP ESTABLISHED 飙升速率与 TLS 握手耗时，再查客户端是否缺少随机抖动（jitter）退避导致重连风暴。',
      },
      {
        symptom: '弱网或移动网络下大量连接无故离线重连',
        check: '先查 IdleStateHandler 读空闲阈值是否紧于 NAT 超时与 RTT 抖动，再核对服务端是否因 GC 停顿误判心跳超时。',
      },
      {
        symptom: '堆外内存持续上涨并触发 OOMKilled',
        check: '先查 ChannelOutboundBuffer 高水位（writeAndFlush 未配合 isWritable 背压），再查 ByteBuf 是否存在未 release 泄漏。',
      },
    ],
    tradeoffs: [
      {
        option: '自建 Netty TCP 长连接',
        cost: '掌控协议与私有化部署能力，代价是需自行维护心跳治理、会话路由、重连风暴与版本升级成本。',
      },
      {
        option: 'WebSocket / SSE 或托管推送服务',
        cost: '浏览器友好或免运维，代价是协议开销略高、内网离线环境受限或按连接数/消息量持续计费。',
      },
    ],
    verify: [
      '分批滚动重启演练，观察连接成功率、重连耗时 P99 与握手 CPU 峰值',
      '打开 ResourceLeakDetector（测试环境 PARANOID）确认零 ByteBuf 泄漏',
      '设定回滚阈值：建连成功率跌破 99% 或堆外 RSS 连续 5 分钟无回落即止损',
    ],
    cost: '总节点成本 ≈ (峰值在线连接 / 单机安全承载) × 冗余系数(≥1.5)；通常宁可多扩两台轻量节点也不将单机堆满，以缩小单机宕机重连半径。',
  },

  k8s: {
    capacity:
      'Pod 排空容量窗口需满足：terminationGracePeriodSeconds ≥ preStop sleep + 在途请求最大超时 + Spring 线程池等待收尾时间。单节点可承载 Pod 数还受 Service CIDR / conntrack 表项限制。',
    baselineNote: '无固定通用秒数；preStop 等待时长应基于 kube-proxy/Ingress 端点同步延迟实测值设定。',
    failures: [
      {
        symptom: '滚动发布期间网关出现间歇性 502 / Connection Refused',
        check: '先查 Pod 是否缺少 preStop sleep 直接响应 SIGTERM，再核对 Ingress Controller 摘流与 EndpointSlice 传播顺序。',
      },
      {
        symptom: 'Pod 在退出时被强杀，定时任务或事务半途中断',
        check: '先查 terminationGracePeriodSeconds 是否短于业务最长执行时间，再查容器启动脚本是否用 shell 包裹吞掉了 SIGTERM。',
      },
      {
        symptom: '新版本启动即被探针反复重启（CrashLoopBackOff）',
        check: '先查 readiness/liveness 是否误共用同一接口或缺少 startupProbe，导致依赖慢启动被提前判定死锁重启。',
      },
    ],
    tradeoffs: [
      {
        option: 'Kubernetes 声明式编排 + 探针',
        cost: '获得自愈、滚动更新与弹性扩缩能力，代价是学习曲线、网络排障复杂度与控制面资源开销。',
      },
      {
        option: 'Docker Compose / 传统进程托管',
        cost: '小团队与单机场景运维直观，代价是缺少跨节点漂移自愈、标准滚动门禁与原生 Ingress 摘流。',
      },
    ],
    verify: [
      '压测工具持续打流同时执行 rollout restart，验证滚动全程 5xx 占比接近 0',
      '查看 kubectl describe pod Events 确认无异常 Unhealthy 或 SIGKILL (Exit 137)',
      '设定回滚判据：发布观察窗内 5xx 错误率或 P99 延迟突破 SLO 告警线立即 undo',
    ],
    cost: '零停机发布需保留 maxSurge 冗余算力；对内存型 Java 服务，滚动窗口通常需预留至少 1~2 个 Pod 的临时余量。',
  },

  k8sadv: {
    capacity:
      '容器内存安全公式：Limit ≥ Heap(MaxRAMPercentage) + Metaspace + Direct + ThreadStack×线程数 + CodeCache + Native 预留；常规 Java 容器建议 Heap 占比控制在 60%~75%。',
    baselineNote: 'HPA 扩缩容阈值与预热时间需结合 JVM 启动耗时与 C2 JIT 热点预热曲线压测确定。',
    failures: [
      {
        symptom: '容器无 Java OOM 日志却突然重启，退出码为 137',
        check: '先查 dmesg / Pod lastState.terminated.reason 是否为 OOMKilled，再拆解堆外内存（Netty Direct、Metaspace、线程栈）总和。',
      },
      {
        symptom: 'HPA 触发扩容后，新 Pod 一接流量立即 RT 飙升并连锁超时',
        check: '先查 readinessProbe 是否在 JIT 预热完成前即放行满量流量，再看数据库连接池是否随 Pod 线性放大打满 DB。',
      },
      {
        symptom: '金丝雀 5% 流量看似正常，放量到 50% 突然雪崩',
        check: '先查共享下游（DB/Redis/锁）是否成为瓶颈，再排查低比例下未覆盖的长尾租户或异步批任务。',
      },
    ],
    tradeoffs: [
      {
        option: '基于 CPU/内存自动 HPA',
        cost: '响应波峰无需人工值守，代价是存在采集→拉起→预热延迟，对秒级尖峰无法单独兜底。',
      },
      {
        option: '标准 K8s vs 轻量 K3s 集群',
        cost: 'K3s 单进程控制面与 SQLite/内置组件大幅降低小资源集群门槛，但大规模多租户与高可用扩展性弱于完整 K8s。',
      },
    ],
    verify: [
      '在预发环境模拟 2 倍流量阶梯压测，记录 RSS 稳态曲线与新 Pod 从启动到 P99 回落耗时',
      '验证 limit/request 比值合理，避免 BestEffort/Burstable Pod 在节点吃紧时被优先驱逐',
      '观察窗内若出现 Exit 137 或金丝雀错误率高于基线 2 倍即回滚切流',
    ],
    cost: '给每个 Pod 额外预留 25%~30% 非堆安全余量虽提高内存账单，但远低于 OOMKilled 重启风暴导致的可用性损失。',
  },

  obs: {
    capacity:
      '监控存储成本主要由时间序列基数（Series = 指标数 × 标签组合数）和日志吞吐（GB/天 × 保留天数）决定。严禁把 userId、orderId、完整 URL 等高基数字段放进 Prometheus Label。',
    baselineNote: '采样率与日志保留策略应按业务分级与合规要求测算，避免默认全量采样打爆磁盘。',
    failures: [
      {
        symptom: '大促或异常时 Prometheus 内存暴涨甚至 OOM，大盘打不开',
        check: '先查 /tsdb-status 中最高基数指标与标签（通常为未归一化的 URI 或异常栈 tag），再查 scrape timeout 与规则评估耗时。',
      },
      {
        symptom: '收到告警但无法在日志与链路间关联到同一笔请求',
        check: '先查 MDC / OTel Context 是否在线程池提交、MQ 消费与异步回调中丢失 traceId，再查采样策略是否误丢了错误请求。',
      },
      {
        symptom: 'ELK / Loki 磁盘迅速打满导致业务日志丢失',
        check: '先查是否存在循环打印大 JSON、SQL 全文或高频异常栈，再确认 ILM/生命周期冷热分层与滚动删除是否生效。',
      },
    ],
    tradeoffs: [
      {
        option: '全量链路追踪（100% 采样）',
        cost: '排障零死角，代价是网络带宽、采集端 CPU 与后端存储成本极高。',
      },
      {
        option: '头部低采样 + 错误/慢请求尾部保留',
        cost: '显著压低存储账单，代价是 collector 需额外缓冲内存且配置复杂度上升。',
      },
    ],
    verify: [
      '故障演练时计时：从告警触发到定位出根因模块与 traceId 的 MTTR 是否达标',
      '定期巡检 Prometheus head_series 与单条日志平均字节数，设定增长异常告警',
      '确保所有核心服务暴露 RED（Rate/Errors/Duration）与依赖池饱和度指标',
    ],
    cost: '日志与指标往往占中小系统云账单的 10%~25%；通过 URI 模板归一化、结构化精简日志与冷热分层通常可削减一半以上存储支出。',
  },

  sharding: {
    capacity:
      '单表何时考虑分表没有绝对阈值，核心看 B+ 树高度、热点页 Buffer Pool 命中率、备份恢复窗口与 DDL 锁时长；当单表数据增长导致查询扫描与维护成本不可接受时再启动评估。',
    baselineNote: '分片键与分片数需结合未来 3~5 年增量与冷热归档策略测算，避免过早分表引入无谓复杂度。',
    failures: [
      {
        symptom: '分表后列表查询 RT 暴涨、数据库连接池瞬间耗尽',
        check: '先查是否执行了未带分片键的跨库扫表/深分页（内存归并放大），再查广播表与跨分片 JOIN 是否触发全路由。',
      },
      {
        symptom: '部分分片磁盘与 CPU 长期远高于其他分片（热点倾斜）',
        check: '先查分片键是否存在大商户/大租户或按时间递增写入，再核对路由算法是否均匀。',
      },
      {
        symptom: '双写迁移期出现新老表记录数或字段值不一致',
        check: '先查异步双写失败是否静默丢弃、并发更新是否乱序覆盖，再按校验脚本归因漏写与延迟差。',
      },
    ],
    tradeoffs: [
      {
        option: '水平分库分表（中间件路由）',
        cost: '突破单机存储与写入瓶颈，代价是丧失跨分片本地事务、强 JOIN 与简单分页能力。',
      },
      {
        option: '冷热归档 + 读写分离 + 垂直拆库',
        cost: '保持单库 SQL 简洁与运维低成本，代价是无法解决单热库超高写 QPS 瓶颈。',
      },
    ],
    verify: [
      '切流前必须经历测试服演练、双写比对与全量/抽样校验和核对',
      '保留一键切回老库的只读/双写开关与回滚窗口演练记录',
      '若校验差异率超过既定阈值或跨片慢查询骤增，立即暂停切流并回退',
    ],
    cost: '分片会成倍增加研发排障、分布式 ID、对账与 DDL 变更成本；能靠归档/索引/分区表解决的业务不要提前分库分表。',
  },

  disttx: {
    capacity:
      '吞吐瓶颈在于协调器（TC）交互往返、全局锁竞争与本地 undo_log/消息表写入放大；对高频热点行（如爆款库存），全局锁会迅速成为串行化瓶颈。',
    baselineNote: '强一致协议吞吐与锁等待时间强相关，具体 QPS 上限需在真实并发冲突比例下压测。',
    failures: [
      {
        symptom: 'AT 模式下大量事务报 GlobalLockWaitTimeout',
        check: '先查热点行是否同时被多个分支事务更新，再检查是否存在绕过 TC 的本地 SQL 直接改写同一行造成脏回滚。',
      },
      {
        symptom: 'TCC 二阶段出现空回滚或悬挂（Cancel 先于 Try 到达）',
        check: '先查事务控制表是否记录了 Try/Confirm/Cancel 状态机并带唯一约束，确保乱序请求可幂等拦截。',
      },
      {
        symptom: '最终一致消息已发送，但上游状态未同步或重复入账',
        check: '先查本地消息表与业务写入是否同一事务提交，再检查消费端幂等键与定时对账任务是否正常跑批。',
      },
    ],
    tradeoffs: [
      {
        option: 'Seata AT / 强约束两阶段',
        cost: '业务代码侵入较小，代价是引入全局锁、额外 IO 往返以及对热点行不友好。',
      },
      {
        option: '本地消息表 / 事件驱动 + 幂等对账',
        cost: '高吞吐且无跨库长锁，代价是业务必须容忍短时最终一致并投入对账补偿开发。',
      },
    ],
    verify: [
      '注入分支服务超时、重复回调与网络分区，确认重试后终态一致且无资金/库存双扣',
      '上线 T+1 或准实时异步对账任务，对账差异必须自动告警并阻断扩大',
      '若异常回滚堆积或全局锁等待超时飙升，立即降级非核心支线或切换异步队列',
    ],
    cost: '全局协调会增加延迟与存储（undo_log / 事务表），核心链路应优先缩减跨服务事务边界。',
  },

  mq: {
    capacity:
      '消息系统吞吐公式：消费者吞吐 ≈ 分区/队列并发度 × 单实例每秒处理条数；消费延迟 = 积压条数 / 净消化速率（消费速率 − 生产速率）。',
    baselineNote: '磁盘 IO、复制因子与批次大小决定理论吞吐，实际数值应通过目标集群压测确认。',
    failures: [
      {
        symptom: '消费积压持续攀升，业务通知或同步延迟几十分钟',
        check: '先查消费端是 CPU 满、下游 DB 慢还是出现毒丸消息反复重试阻塞队列，再评估分区/队列数是否已限制扩实例收益。',
      },
      {
        symptom: '下游出现重复订单或重复扣减（消费重投）',
        check: '先查处理耗时是否超过 ACK/Poll 超时引发 Rebalance，再核对业务表是否用唯一幂等键兜底。',
      },
      {
        symptom: 'Kafka / MQ 节点重启后部分消息丢失',
        check: '先查生产者 acks / confirm 机制是否开启同步等待、刷盘与副本 min.insync.replicas 配置是否满足耐久目标。',
      },
    ],
    tradeoffs: [
      {
        option: 'Kafka 高吞吐日志流',
        cost: '顺序写与多副本回放能力极强，代价是按分区有序、routing 灵活性弱且重平衡有停顿成本。',
      },
      {
        option: 'RabbitMQ / RocketMQ 灵活路由与事务消息',
        cost: '延迟队列、死信与复杂路由开箱即用，代价是超大规模海量日志回放成本高于 Kafka。',
      },
    ],
    verify: [
      '演练注入 10 分钟消费端故障，验证积压告警触发与恢复后的追平速率',
      '验证毒丸消息在最大重试次数后自动进入死信队列（DLQ），不阻塞正常流量',
      '回滚条件：积压持续上涨且追平 ETA 超过业务容忍窗口时启用限流降级',
    ],
    cost: '消息保留天数 × 日均写入量 × 副本数直接决定存储账单；高价值业务消息与低价值日志应物理隔离主题或集群。',
  },

  security: {
    capacity:
      '鉴权网关或认证中心容量主要受密码哈希成本（BCrypt/Argon2 故意耗 CPU）、JWT 非对称验签速率及 Redis 会话查询往返约束。',
    baselineNote: 'JWKS 本地缓存周期与吊销实时性之间需根据安全等级设定平衡点。',
    failures: [
      {
        symptom: '登录接口在促销或突发重登时 CPU 打满拖垮全站',
        check: '先查 BCrypt/Argon2 cost 因子是否过高且与核心接口共用线程池，再检查是否缺少IP/账号维度限流。',
      },
      {
        symptom: '轮换签名密钥后，大量在线用户瞬间 401 掉线',
        check: '先查 JWKS 是否支持新旧双 kid 并行过渡，再核对下游资源服务器本地缓存刷新策略。',
      },
      {
        symptom: '用户已注销或权限变更，但旧令牌仍可继续访问接口',
        check: '先查是否使用纯无状态长 TTL JWT 而缺少短过期 + Refresh Token / 黑名单机制。',
      },
    ],
    tradeoffs: [
      {
        option: '纯无状态 JWT（短 TTL）',
        cost: '免查会话存储、水平扩展轻松，代价是难以即时吊销单个泄漏令牌且 payload 不可过大。',
      },
      {
        option: 'Opaque Token / 中心会话（Redis）',
        cost: '支持秒级踢人与细粒度会话审计，代价是引入强依赖缓存与每次请求网络往返。',
      },
    ],
    verify: [
      '运行自动化越权测试（IDOR、缺失 scope、过期/篡改签名、重放攻击）',
      '演练密钥平滑轮换（添加新 kid → 切换签发 → 等待旧 TTL 过期 → 下线旧 kid）',
      '观察异常 401/403 飙升率与登录失败爆破告警阈值',
    ],
    cost: '安全加固主要增加密码计算 CPU、会话缓存及审计日志成本，远低于一次越权数据泄漏的合规与声誉损失。',
  },

  sqlplan: {
    capacity:
      '查询吞吐取决于缓冲池命中率、单次扫描行数（rows）与随机回表次数；当非聚簇索引过滤后需回表比例过高时，优化器可能主动退化为全表扫描。',
    baselineNote: 'EXPLAIN 预估行数依赖统计信息，需配合 EXPLAIN ANALYZE 实测真实耗时与循环次数。',
    failures: [
      {
        symptom: '昨晚还毫秒级的 SQL，今天突然扫全表把 DB CPU 打满',
        check: '先查 EXPLAIN ANALYZE 中 actual rows 与 estimate rows 是否严重偏离，再查字段隐式类型转换、函数包裹或统计信息过期。',
      },
      {
        symptom: '加了联合索引但仍出现 Using filesort / Using temporary',
        check: '先查是否违反最左前缀、中间列用了范围查询，或 ORDER BY 与索引排序方向不一致。',
      },
      {
        symptom: '深分页（LIMIT 100000, 20）耗时随页码线性飙升',
        check: '先查是否触发大量无效回表丢弃，优先改写为游标分页或延迟关联（覆盖索引先拿主键）。',
      },
    ],
    tradeoffs: [
      {
        option: '增加覆盖索引 / 复合索引',
        cost: '大幅减少回表与排序开销，代价是占用内存/磁盘并拖慢每次 INSERT/UPDATE/DELETE。',
      },
      {
        option: '同步宽表 / ES 检索',
        cost: '解耦多维度自由组合查询，代价是引入同步延迟与双写一致性维护成本。',
      },
    ],
    verify: [
      '对比改写前后 Buffer Pool 逻辑读次数与 P95/P99 执行耗时',
      '大表新增索引前必须核对 DDL ALGORITHM/LOCK 支持情况（避免阻塞读写）',
      '设置慢查询阈值告警与巡检任务，杜绝隐式转换 SQL 上线',
    ],
    cost: '索引维护占写入与内存开销，单表二级索引数量应克制并定期清理零命中冗余索引。',
  },

  zerodowntime: {
    capacity:
      '在线 DDL 变更速度受 binlog 写入能力、磁盘剩余空间（通常至少需留足 1.5~2 倍目标表体积）与主从复制延迟约束。',
    baselineNote: '不同 MySQL 版本对 INSTANT/INPLACE 支持差异较大，执行前必须在同版本备库或影子表验证。',
    failures: [
      {
        symptom: '执行 ALTER TABLE 后，整张表及上游请求全部卡住等待元数据锁',
        check: '先查 information_schema.metadata_locks / processlist 中是否有未提交长事务阻塞了 MDL 排他锁，并立刻 kill 阻塞 DDL 保业务。',
      },
      {
        symptom: 'gh-ost / pt-osc 迁移期间从库延迟骤升导致读写分离读到旧数据',
        check: '先查限速参数（max-lag-millis / critical-load）是否开启，并观察 binlog/IOPS 占用率。',
      },
      {
        symptom: '删列或改名上线后，滚动发布中的老版本实例批量报错',
        check: '先查是否跳过了 Expand-Contract 两阶段步骤，未等所有老实例下线就移除了旧列。',
      },
    ],
    tradeoffs: [
      {
        option: '原生 Online DDL（INSTANT / INPLACE）',
        cost: '操作简便无外部工具依赖，代价是部分操作仍需重建表并申请瞬时 MDL 锁。',
      },
      {
        option: 'gh-ost / pt-osc 影子表工具',
        cost: '可随时暂停/限速且无长期表锁，代价是需额外磁盘空间与更长的总执行周期。',
      },
    ],
    verify: [
      '变更前在同版本环境预演并确认执行计划与磁盘余量',
      '设置会话级 lock_wait_timeout，避免 DDL 等待 MDL 形成雪崩队列',
      '设定主从延迟熔断线：超过阈值自动暂停拷贝并保留回滚方案',
    ],
    cost: '影子表迁移产生双份临时存储与额外 binlog 同步流量，但能把业务中断风险降至最低。',
  },

  rediscache: {
    capacity:
      '单分片 Redis 为核心命令单线程模型，实际容量受内存（预留 30% 给 fork CoW 与碎片）、网络带宽与大 key/热 key 倾斜限制。',
    baselineNote: '带宽与大 key 序列化的延迟拐点远早于理论纯内存上限，需用真实 value 尺寸压测。',
    failures: [
      {
        symptom: '个别热门商品引发单分片 CPU 100%，同节点其他 Key 全部超时',
        check: '先用 hotkeys / monitor（采样限流）确认是否热 Key 倾斜，再查本地多级缓存是否未开启或已失效。',
      },
      {
        symptom: '大量缓存同一秒失效，数据库瞬间被打穿',
        check: '先查 TTL 是否采用固定整点无随机抖动，再排查定时预热任务或逻辑过期异步刷新是否异常。',
      },
      {
        symptom: '主从切换或故障恢复后，Redis 与 DB 数据长期不一致',
        check: '先查并发读写时序是否误用“先删缓存再更新 DB”，再检查延迟双删/binlog 异步失效补偿链路。',
      },
    ],
    tradeoffs: [
      {
        option: '多级缓存（Caffeine + Redis）',
        cost: '显著抵御热 Key 与网络抖动，代价是增加了短时进程间缓存不一致窗口与内存占用。',
      },
      {
        option: 'Cache-Aside + 空值/布隆过滤',
        cost: '实现简单易控，代价是布隆过滤器不支持直接删除（需重建或使用 Counting BF）。',
      },
    ],
    verify: [
      '监控缓存命中率、evicted_keys、慢日志（slowlog）与 DB 回源 QPS 比率',
      '演练清空单个热门 Key 观察互斥锁/逻辑过期保护是否挡住击穿风暴',
      '回源 DB QPS 超过安全阈值时触发限流降级并返回兜底快照',
    ],
    cost: '内存单价远高于 SSD，应严控无 TTL 的野生 Key 并定期扫描清理大 Key / 僵尸 Key。',
  },

  resilience: {
    capacity:
      '系统有效吞吐遵循排队论拐点：当利用率逼近 80% 以上时排队延迟呈非线性飙升；过载保护目标是在雪崩发生前将并发限制在“最大稳定吞吐”附近。',
    baselineNote: '限流与熔断阈值不能拍脑袋写死，应结合单机稳态压测拐点与依赖超时预算推导。',
    failures: [
      {
        symptom: '下游偶发抖动，上游重试放大 3~9 倍流量把下游彻底打死',
        check: '先查调用链（网关→BFF→服务→SDK）是否多层叠加了重试，再核对是否缺少重试预算（Retry Budget）。',
      },
      {
        symptom: '熔断器触发后，业务直接白屏或返回生硬 500 报错',
        check: '先查降级 fallback 是否覆盖核心路径，再核对熔断半开（Half-Open）探测频率与恢复条件。',
      },
      {
        symptom: '单机限流保护了当前实例，但网关持续重路由把其他实例逐一拖垮',
        check: '先查被限流请求是否返回可区分状态码，确保上游不盲目换节点重试限流请求。',
      },
    ],
    tradeoffs: [
      {
        option: '令牌桶 / 固定并发限流',
        cost: '规则清晰易排障，代价是集群扩缩容或机器性能异构时静态阈值难以及时同步。',
      },
      {
        option: '自适应过载保护（并发度/延迟梯度）',
        cost: '无需频繁手调阈值，代价是参数理解门槛高且异常抖动初期可能出现误杀。',
      },
    ],
    verify: [
      '混沌注入下游延迟翻倍与 20% 丢包，观察非核心依赖是否快速失败且核心链路存活',
      '验证限流触发后延迟是否稳定收敛在 SLA 内，而非无界堆积直至 OOM',
      '变更保护规则时灰度下发，预留秒级开关快速关闭误拦规则',
    ],
    cost: '限流与降级会带来少量正常请求损失（假阳性），但在极端尖峰下能保住全站主体可用性。',
  },

  capacity: {
    capacity:
      '容量估算通用链条：日活/活动人数 → 峰值并发（按集中系数折算）→ 单请求放大系数（扇出 RPC/DB/缓存）→ 单机稳态压测吞吐 → 目标冗余系数（N+1 / 70% 水位线）。',
    baselineNote: '无固定压测基线时所有容量数字均为待验证假设；上线重大活动前必须执行全链路压测标定。',
    failures: [
      {
        symptom: '按“平均 QPS × 2”备容，实际开场 1 分钟内依然打挂',
        check: '先查流量模型是否忽略了秒级脉冲尖峰（如整点弹窗/抢购），应以最忙 10 秒峰值而非均值估算。',
      },
      {
        symptom: '应用节点扩容一倍，总吞吐却几乎没有增长',
        check: '先查上游或下游共享瓶颈（DB 连接池、锁竞争、NAT 出口带宽、三方配额）是否已被提前打满。',
      },
      {
        symptom: '压测环境达标，但生产上线后 CPU 飙升更快',
        check: '先查压测数据规模/倾斜度是否过小（全命中缓存），以及是否漏掉了监控探针、TLS、日志与真实网络延迟。',
      },
    ],
    tradeoffs: [
      {
        option: '长期常态高冗余预留',
        cost: '随时应对突发流量，代价是闲时资源利用率低、云成本显著偏高。',
      },
      {
        option: '稳态基准 + 弹性扩容 + 限流兜底',
        cost: '兼顾日常成本效率，代价是需要完善压测基线、预热机制与应急开关。',
      },
    ],
    verify: [
      '重大变更或活动前输出压测报告：记录单机拐点、瓶颈资源与依赖水位',
      '压测时强制核对数据量级接近生产（避免小表全缓存失真）',
      '活动/高峰期间设定阶梯限流预案与人工降级 Checklist',
    ],
    cost: '通过“常态水位 30%~45% + 活动按需预留 + 非核心可降级”比盲目全链路堆机器更省钱且更可控。',
  },

  seckill: {
    capacity:
      '漏斗模型估算：入口流量 → 静态 CDN/客户端防重削峰 → 网关限流 → Redis Lua 原子扣减 → MQ 异步建单 → DB 最终落库。每一层目标都是把并发量压缩一个数量级。',
    baselineNote: '无固定压测基线；活动前必须按真实商品倾斜度验证热点 Key 与 Lua 脚本吞吐上限。',
    failures: [
      {
        symptom: '活动结束后库存出现超卖或少卖（库存冻结未释放）',
        check: '先查库存扣减与下单是否严格原子化，再核对超时未支付回滚消息的幂等性与对账补偿任务。',
      },
      {
        symptom: '热点爆款单个 Redis 分片打满，拖累同集群普通商品请求',
        check: '先查是否做了热点活动独立集群隔离，或把单一库存 Key 拆分为多段子库存分片。',
      },
      {
        symptom: '前端秒杀按钮被脚本瞬间刷爆，正常用户抢不到且网关 CPU 满',
        check: '先查接口是否暴露了固定地址且缺乏限频/动态令牌/验证码/设备指纹多层拦截。',
      },
    ],
    tradeoffs: [
      {
        option: 'Redis 预扣 + MQ 异步建单',
        cost: '轻松扛住高并发脉冲，代价是架构链路变长，需处理 Redis 宕机恢复与对账兜底。',
      },
      {
        option: 'DB 条件乐观锁直接扣减',
        cost: '一致性最简单直观，代价是单行锁冲突剧烈，只适用于中小规模并发活动。',
      },
    ],
    verify: [
      '全链路压测覆盖正常、售罄、超时取消与重复提交四种路径，校验“扣减数 = 订单数 + 取消数”',
      '确保秒杀集群与常规交易集群物理/逻辑隔离，防止故障相互传染',
      '实时监控 Redis/MQ/DB 水位与超卖告警，一旦发现账实不符立即熔断止售',
    ],
    cost: '高隔离架构会增加临时资源与对账开发成本，建议活动结束后缩容并保留核心开关模板复用。',
  },

  springpitfalls: {
    capacity:
      'Spring 代理与事务本身 CPU 开销极小，真正拖垮容量的是隐蔽的长事务持有数据库连接（例如事务内发 HTTP RPC 或文件上传）。',
    baselineNote: '数据库连接池通常只有几十个连接，单笔事务耗时每增加 10 倍，并发承载能力几乎下降一个数量级。',
    failures: [
      {
        symptom: '并发不高但系统频繁报 HikariPool Connection is not available',
        check: '先查 @Transactional 方法内是否混入了远程 HTTP 调用、Redis 慢操作、发送邮件或大批量循环 SQL，导致连接长期占用不归还。',
      },
      {
        symptom: '异常发生后数据竟然没有回滚',
        check: '先查是否触发了同类自调用绕过代理、方法非 public、try-catch 吞掉了异常，或抛出了未声明 rollbackFor 的受检异常。',
      },
      {
        symptom: '@Async 异步任务无限制创建线程最终引发 OOM',
        check: '先查是否使用了默认 SimpleAsyncTaskExecutor（每任务新建线程），必须显式声明有界线程池与拒绝策略。',
      },
    ],
    tradeoffs: [
      {
        option: '声明式 @Transactional 注解',
        cost: '代码整洁开发高效，代价是代理边界隐蔽，容易在不知不觉中扩大事务覆盖范围。',
      },
      {
        option: '编程式 TransactionTemplate',
        cost: '精准把控事务边界与锁时长，代价是代码略显繁琐，适合复杂核心写链路。',
      },
    ],
    verify: [
      '集成测试禁用外层 @Transactional 自动回滚，以免掩盖真实提交与懒加载异常',
      '在 CI 中启用架构规则/静态检查拦截 @Transactional 内调用 RPC 客户端与裸 @Async',
      '监控 HikariCP active/pending 连接数与事务平均持续时间（超过 500ms 重点审计）',
    ],
    cost: '无额外基础设施费用，但治理不当会导致 DB 连接池成为全站最低隐形瓶颈。',
  },

  k8sspring: {
    capacity:
      '控制面与连接池预算：terminationGracePeriodSeconds ≥ preStop sleep + Spring graceful 窗口 + 业务线程池 awaitTermination + 10s 退出缓冲；DNS 缓存 TTL 与 CoreDNS（通常 30s）保持一致，避免缩容期间幽灵连接堆积。',
    baselineNote: '无固定通用秒数；preStop 时长与连接池 maxLifeTime 应根据真实集群端点同步延迟与请求 P99 耗时实测标定。',
    failures: [
      {
        symptom: '滚动发布或 HPA 缩容后出现持续 ConnectTimeout / 502，重启调用方 Pod 才恢复',
        check: '先查 JVM 参数是否未限制 -Dsun.net.inetaddr.ttl=30（或 Netty 连接池未设 maxIdleTime），导致调用方继续缓存已销毁 Pod IP。',
      },
      {
        symptom: 'Pod 退出日志中断、在途请求或定时任务未执行完即出现 Exit Code 137',
        check: '先算清 preStop + Spring graceful + 自定义线程池收尾时间总和是否超过 terminationGracePeriodSeconds，并确认容器入口未用 shell 吞掉 SIGTERM。',
      },
      {
        symptom: '更新 ConfigMap 后容器内配置文件未变或业务参数未生效',
        check: '依次排查：ServiceAccount 是否缺 configmaps watch 权限、卷挂载是否误用了 subPath、配置类是否未标注 @RefreshScope 或未启用重绑策略。',
      },
    ],
    tradeoffs: [
      {
        option: '纯 K8s 原生服务发现（Service DNS + ConfigMap）',
        cost: '组件精简、故障面小且与 GitOps 契合，代价是跨集群互调与细粒度权重灰度需额外配合 Gateway API 或网格能力。',
      },
      {
        option: 'K8s 编排 + Nacos 注册/配置双栈并行',
        cost: '平滑兼容虚拟机与存量 Spring Cloud 体系，代价是维护三套隔离命名空间与双重健康探测口径，排障成本升高。',
      },
    ],
    verify: [
      '持续压测下执行 rollout restart，确认全程无幽灵 IP 超时与 Exit 137 强杀事件',
      '核验 Pod 安全基线：runAsNonRoot: true、topologySpreadConstraints 打散副本与可用 PDB',
      '将 ConfigMap 变更演练纳入预发门禁，确认低频配置能通过受控滚动重启稳定生效且支持一键回滚',
    ],
    cost: '多可用区反亲和与 PDB 要求无状态服务至少保留 2~3 个副本冗余，但能换取节点维护与单 AZ 抖动下的业务零中断。',
  },
};
