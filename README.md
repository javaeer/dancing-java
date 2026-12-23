# Dancing Java · Java 后端核心原理、中间件与架构交互图解

[![CI](https://github.com/javaeer/dancing-java/actions/workflows/ci.yml/badge.svg)](https://github.com/javaeer/dancing-java/actions/workflows/ci.yml)
[![Deploy GitHub Pages](https://github.com/javaeer/dancing-java/actions/workflows/deploy-pages.yml/badge.svg)](https://github.com/javaeer/dancing-java/actions/workflows/deploy-pages.yml)
[![License: Apache-2.0](https://img.shields.io/badge/License-Apache--2.0-blue.svg)](./LICENSE)

面向 **JDK 8 / JDK 17 / JDK 21–25** 现代 Java 后端生态的交互式动画与可视化学习平台，兼容**桌面端与移动端**。在线地址：[https://javaeer.github.io/dancing-java/](https://javaeer.github.io/dancing-java/)。现已上线 **45 大交互专题 + 全站总览首页 + 路线图 + 诚实 JD 审计页 + 42 题模拟面试自测错题本**（合计 49 个页面）：

- **站点工程与体验升级（v5）**：
  - **路由级按需懒加载**（`React.lazy` + `Suspense`），显著降低首屏与移动端包体积；
  - **`CodeSnippet` 一键复制 + 安全词法高亮**（零原始 HTML 注入）；
  - **顶部阅读进度条 (`ReadingProgressBar`) + 宽屏悬浮目录 (`FloatingTopicToc`)**；
  - **首页目录快捷筛选**（全部 / 待学习 / 已收藏 / 旗舰深挖）；
  - **模拟面试扩充至 42 题**并新增**口述自检模式**（`localStorage` 本地持久化进度与错题本）。
- **v5 深化 5 大实验室 SVG 仿真引擎**：TCP 垂直时序梯图与拥塞窗口 `cwnd` 曲线、Spring Security 过滤链与 PKCE 截获攻防切换、MCP Agent 异常重试/取消环路、分布式锁 GC STW 拖动滑块与 Fencing Token、Flink Watermark 实时事件流注入器。
- **诚实市场审计**：区分「覆盖了名词」与「真正有深度」，明确标注纯前端教学边界，撤回失实的“零盲区”宣称。

> 仓库地址：[javaeer/dancing-java](https://github.com/javaeer/dancing-java)

---

## 6 大能力域完整索引（45 大交互专题）

### 01. Java 内功与网络（14 专题）
- `HashMap`（结构、扰动、扩容、2 的幂、`==/equals/hashCode` 契约、JDK 8 源码对照）
- `ConcurrentHashMap`（并发事故、锁粒度演进、协同扩容）
- `LinkedHashMap & LRU`、`TreeMap` 红黑树
- `ThreadPoolExecutor`、`AQS & ReentrantLock`、`synchronized` 锁升级、`volatile & JMM`、`ThreadLocal`
- 双亲委派模型、JVM 三色标记
- **`TCP / HTTP/2 / TLS 1.3`**（SVG 垂直时序梯图、可调 `cwnd` 拥塞曲线、HTTP/1.1–3 队头阻塞对比）
- **NEW `Linux 与堆外内存排查`**（`epoll` LT/ET、PageCache 零拷贝、`RSS` vs `DirectBuffer`/Metaspace 解剖）
- **NEW `Java 21–25 现代并发与启动`**（`StructuredTaskScope` 结构化并发取消树、`ScopedValue`、CDS / AOT 启动加速）

### 02. 数据库与中间件（12 专题）
- MySQL B+ 树、MySQL MVCC & 间隙锁、**MySQL 2PC 崩溃恢复 & Buffer Pool 冷热 LRU**（旗舰）
- **`PostgreSQL & pgvector`**（`ctid`/VACUUM 膨胀 vs MySQL Undo、HNSW 多层向量检索）
- **NEW `LSM-Tree vs B+ 树`**（MemTable、WAL、SSTable Compaction 与读/写/空间三类放大权衡）
- **NEW `Raft 共识算法`**（5 节点 Term 选主、日志复制安全约束与网络分区防脑裂恢复）
- **ShardingSphere 分片**（基因法位对齐、Snowflake 64 位与时钟回拨、4 阶段双写迁移，旗舰）
- Redis 跳表 & Rehash、Redis 缓存三大灾难与双写一致性
- Elasticsearch 倒排与 NRT、Kafka / RocketMQ 可靠性与零拷贝
- **`实时数据 CDC / Kafka KRaft / Flink / ClickHouse`**（实时事件流 Watermark 注入器与行存/列存对比）

### 03. Spring 与分布式（8 专题）
- Spring IoC 三级缓存 & Boot 3 自动装配
- **`Spring 事务与连接池坑`**（`@Transactional` 7 大失效代理反例、HikariCP 官方连接数估算）
- **`Spring Security & OAuth 2.1`**（`SecurityFilterChain` SVG 流水线、PKCE 截获攻防开关、Refresh Token 轮换）
- Nacos CP/AP & Sentinel 滑动窗口
- **Redisson & ZK/Etcd 分布式锁**（GC STW 暂停滑块 + Fencing Token、看门狗续期时间轴与主从丢锁反例）
- 分布式事务（Seata AT / TCC / 半消息回查）
- **可扩展架构 & Dubbo**（SPI 扩展点、订单状态机、一致性哈希虚拟节点，旗舰）
- **NEW `DDD 领域驱动建模`**（电商限界上下文映射、聚合根不变量、ACL 防腐层与领域事件边界）

### 04. 高并发与架构（6 专题）
- **百万秒杀全链路**（对数刻度 6 层防洪漏斗、超卖/少卖反例与 Lua 脚本，旗舰）
- **异地多活单元化**（SVG 跨城拓扑与 6 步光纤中断防脑裂切流状态机，旗舰）
- **舱壁与 BBR 保护**（舱壁隔离仿真、熔断器三态机、SVG BBR 过载曲线，旗舰）
- **`经典业务系统设计`**（IM 群聊读/写扩散、Feed 推拉结合、Netty `HashedWheelTimer` 时间轮）
- **可观测性排障沙盘**（4 大 P99 事故、Prometheus 告警 → OTel Trace 瀑布图 → Arthas 命令，旗舰）
- **容量评估计算器**（Little 法则 `L = λ × W` 与排队论 `M/M/1` 拐点曲线，旗舰）

### 05. 云原生 & AI（5 专题）
- K8s 探针与 `preStop` 优雅停机防 502
- **NEW `K8s 进阶与 cgroup 调优`**（`MaxRAMPercentage` 防 OOMKilled、HPA 弹性冷启动与金丝雀切流）
- Netty 主从 Reactor 与 Java 21 虚拟线程（Loom）
- Spring AI & RAG 检索重排流水线
- **`MCP & Agent 工作流`**（Plan/Guard/Tool/Retry/Cancel 执行环路 SVG、Token 预算与 SSE 背压）

### 06. 交互学习闭环
- **全站总览首页 (`HomeHub`)**（含快捷筛选与 7 天冲刺推荐路径）
- **完整五代路线图 (`InterviewRoadmap`)**
- **诚实 JD 审计页 (`JdInsightsLab`)**
- **模拟面试自测 & 口述自检 (`MockInterviewLab`，42 题 + 持久化错题本)**

---

## 本地运行与构建

```bash
npm install
npm run dev      # http://localhost:3000
npm run lint     # TypeScript 类型检查（tsc --noEmit）
npm run build    # 生产构建（自动按路由切分懒加载 Chunk）
npm run preview  # 本地预览
```

## CI 与 GitHub Pages 自动部署

- **CI (`.github/workflows/ci.yml`)**：每次 `push` / `pull_request` 至 `main` 分支自动执行 `npm run lint`（TypeScript 类型检查）以及根路径与 GitHub Pages 子路径双构建校验。
- **自动部署 (`.github/workflows/deploy-pages.yml`)**：推送到 `main` 分支后自动构建（按 `VITE_BASE_PATH` 自适应项目子路径或自定义域名）并部署至 GitHub Pages。
- **首次启用步骤**：同步仓库到 GitHub 后，打开仓库 **Settings → Pages → Build and deployment → Source**，选择 **GitHub Actions**，之后推送 `main` 即会自动发布。

## 开源规范与社区

- [贡献指南（CONTRIBUTING.md）](./CONTRIBUTING.md)
- [行为准则（CODE_OF_CONDUCT.md）](./CODE_OF_CONDUCT.md)
- [安全政策（SECURITY.md）](./SECURITY.md)
- [更新日志（CHANGELOG.md）](./CHANGELOG.md)
- [许可证（LICENSE · Apache-2.0）](./LICENSE)

## 说明
- 纯前端交互式教学可视化，无需后端服务或 API Key；学习进度、收藏与错题本存储在浏览器本地 `localStorage`。
- Copyright 2026 Dancing Java Contributors · Licensed under the Apache License, Version 2.0.
