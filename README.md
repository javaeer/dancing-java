# Dancing Java · Java 后端核心原理、中间件与架构交互图解

面向 **JDK 8 / JDK 17 / JDK 21** 现代 Java 后端生态的交互式动画与可视化学习平台，兼容**桌面端与移动端**。现已上线 **40 大交互专题 + 全站总览首页 + 路线图 + 诚实 JD 审计页 + 模拟面试自测错题本**（合计 44 个页面）：

- **站点架构升级（v4）**：
  - 全新 **HomeHub 总览首页**（按 1–3 年 / 3–5 年+ / 架构师 / AI 复合岗推荐路径）；
  - **吸顶主导航 + 移动端全屏抽屉菜单 + `⌘K` 全局检索**；
  - **URL Hash 深链接路由**（如 `#postgres/pg-hnsw`）、**`localStorage` 学习进度与收藏持久化**、**上一专题 / 下一专题**连续导览与 **6 大域分组页脚**。
- **诚实市场审计**：区分「覆盖了名词」与「真正有深度」，明确标注纯前端教学边界，撤回失实的“零盲区”宣称。

> 仓库地址：[javaeer/dancing-java](https://github.com/javaeer/dancing-java)

---

## 6 大能力域完整索引（40 大交互专题）

### 01. Java 内功与网络（12 专题）
- `HashMap`（结构、扰动、扩容、2 的幂、`==/equals/hashCode` 契约、JDK 8 源码对照）
- `ConcurrentHashMap`（并发事故、锁粒度演进、协同扩容）
- `LinkedHashMap & LRU`、`TreeMap` 红黑树
- `ThreadPoolExecutor`、`AQS & ReentrantLock`、`synchronized` 锁升级、`volatile & JMM`、`ThreadLocal`
- 双亲委派模型、JVM 三色标记
- **NEW `TCP / HTTP/2 / TLS 1.3`**（握手挥手、`TIME_WAIT` / `CLOSE_WAIT`、多路复用与 QUIC）

### 02. 数据库与中间件（10 专题）
- MySQL B+ 树、MySQL MVCC & 间隙锁、**MySQL 2PC 崩溃恢复 & Buffer Pool 冷热 LRU**（旗舰重做）
- **NEW `PostgreSQL & pgvector`**（`ctid`/VACUUM 膨胀 vs MySQL Undo、HNSW 多层向量检索）
- **ShardingSphere 分片**（基因法位对齐、Snowflake 64 位与时钟回拨、4 阶段双写迁移，旗舰重做）
- Redis 跳表 & Rehash、Redis 缓存三大灾难与双写一致性
- Elasticsearch 倒排与 NRT、Kafka / RocketMQ 可靠性与零拷贝
- **NEW `实时数据 CDC / Kafka KRaft / Flink / ClickHouse`**（Watermark 乱序窗口与行存/列存对比）

### 03. Spring 与分布式（7 专题）
- Spring IoC 三级缓存 & Boot 3 自动装配
- **NEW `Spring 事务与连接池坑`**（`@Transactional` 7 大失效代理反例、HikariCP 官方连接数估算）
- **NEW `Spring Security & OAuth 2.1`**（PKCE 时序、Refresh Token 轮换与重放攻击检测）
- Nacos CP/AP & Sentinel 滑动窗口
- **Redisson & ZK/Etcd 分布式锁**（看门狗续期时间轴、主从丢锁反例与 Fencing Token，旗舰重做）
- 分布式事务（Seata AT / TCC / 半消息回查）
- **可扩展架构 & Dubbo**（SPI 扩展点、订单状态机、一致性哈希虚拟节点，旗舰重做）

### 04. 高并发与架构（6 专题）
- **百万秒杀全链路**（对数刻度 6 层防洪漏斗、超卖/少卖反例与 Lua 脚本，旗舰重做）
- **异地多活单元化**（SVG 跨城拓扑与 6 步光纤中断防脑裂切流状态机，旗舰重做）
- **舱壁与 BBR 保护**（舱壁隔离仿真、熔断器三态机、SVG BBR 过载曲线，旗舰重做）
- **NEW `经典业务系统设计`**（IM 群聊读/写扩散、Feed 推拉结合、Netty `HashedWheelTimer` 时间轮）
- **可观测性排障沙盘**（4 大 P99 事故、Prometheus 告警 → OTel Trace 瀑布图 → Arthas 命令，旗舰重做）
- **容量评估计算器**（Little 法则 `L = λ × W` 与排队论 `M/M/1` 拐点曲线，旗舰重做）

### 05. 云原生 & AI（4 专题）
- K8s 探针与 `preStop` 优雅停机防 502
- Netty 主从 Reactor 与 Java 21 虚拟线程（Loom）
- Spring AI & RAG 检索重排流水线
- **NEW `MCP & Agent 工作流`**（JSON-RPC 工具调用闭环、Token 预算监控与 SSE 背压/越权护栏）

### 06. 交互学习闭环
- **全站总览首页 (`HomeHub`)**
- **完整路线图 (`InterviewRoadmap`)**
- **诚实 JD 审计页 (`JdInsightsLab`)**
- **NEW 模拟面试自测 & 持久化错题本 (`MockInterviewLab`)**

---

## 本地运行与构建

```bash
npm install
npm run dev      # http://localhost:3000
npm run lint     # TypeScript 类型检查（tsc --noEmit）
npm run build    # 生产构建
npm run preview  # 本地预览
```

## 说明
- 纯前端交互式教学可视化，无需后端服务或 API Key；学习进度、收藏与错题本存储在浏览器本地 `localStorage`。
- Apache-2.0 License
