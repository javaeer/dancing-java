# Dancing Java · Java 后端核心原理、中间件与架构交互图解

[![CI](https://github.com/javaeer/dancing-java/actions/workflows/ci.yml/badge.svg)](https://github.com/javaeer/dancing-java/actions/workflows/ci.yml)
[![Deploy GitHub Pages](https://github.com/javaeer/dancing-java/actions/workflows/deploy-pages.yml/badge.svg)](https://github.com/javaeer/dancing-java/actions/workflows/deploy-pages.yml)
[![License: Apache-2.0](https://img.shields.io/badge/License-Apache--2.0-blue.svg)](./LICENSE)

面向 **JDK 8 / JDK 17 / JDK 21–25** 现代 Java 后端生态的交互式动画与可视化学习平台，兼容**桌面端、移动端与 PWA 离线安装**。在线地址：[https://javaeer.github.io/dancing-java/](https://javaeer.github.io/dancing-java/)。现已上线 **51 大全旗舰交互专题 + 全站总览首页 + 路线图 + 诚实 JD 审计页 + 50 题模拟面试自测错题本**（合计 55 个页面）：

- **v6–v8 全面升级亮点**：
  - **v6 全站旗舰化**：将早期全部 11 个标准实验（MQ Rebalance/CommitLog、ES 内存压迫、分代 ZGC STW、熔断三态机、TCC 三大异常防护、Netty ByteBuf/Pinning、RAG RRF 融合、K8s 并行竞态轴、MySQL 覆盖/回表成本、ClassLoader 唯一性、红黑树 vs AVL）统一补齐至旗舰深度；
  - **v7 五大真实生产专题**：MySQL `EXPLAIN` 慢 SQL 调优、`gh-ost` Online DDL & Expand-Contract、字节级 Protobuf/gRPC 编码器、Leaf 双 Buffer & UUIDv7、AI Gateway 语义缓存与 RAG 离线评测；
  - **v8 事故演练与工程闭环**：3 场多阶段线上 P1/P2 事故排障剧本、50 题口述自测题库、**Vitest 单元测试**（已接入 CI 门禁）与 **PWA 离线缓存/桌面安装**（`vite-plugin-pwa`）。
- **既有工程基座（v5）**：路由级 `React.lazy` + `Suspense` 按需加载、`CodeSnippet` 安全高亮一键复制、顶部阅读进度条与悬浮目录、`localStorage` 本地进度/错题持久化。

> 仓库地址：[javaeer/dancing-java](https://github.com/javaeer/dancing-java)

---

## 6 大能力域完整索引（51 大全旗舰专题）

### 01. Java 内功与网络（14 专题）
- `HashMap`（结构、扰动、扩容、2 的幂、`==/equals/hashCode` 契约、JDK 8 源码对照）
- `ConcurrentHashMap`（并发事故、锁粒度演进、协同扩容）
- `LinkedHashMap & LRU`、`TreeMap` 红黑树
- `ThreadPoolExecutor`、`AQS & ReentrantLock`、`synchronized` 锁升级、`volatile & JMM`、`ThreadLocal`
- 双亲委派模型、JVM 三色标记
- **`TCP / HTTP/2 / TLS 1.3`**（SVG 垂直时序梯图、可调 `cwnd` 拥塞曲线、HTTP/1.1–3 队头阻塞对比）
- **NEW `Linux 与堆外内存排查`**（`epoll` LT/ET、PageCache 零拷贝、`RSS` vs `DirectBuffer`/Metaspace 解剖）
- **NEW `Java 21–25 现代并发与启动`**（`StructuredTaskScope` 结构化并发取消树、`ScopedValue`、CDS / AOT 启动加速）

### 02. 数据库与中间件（15 专题）
- MySQL B+ 树（含回表/覆盖成本估算）、**`MySQL EXPLAIN 慢 SQL 调优`**（v7）、**`Online DDL (gh-ost) & Expand-Contract`**（v7）
- MySQL MVCC & 间隙锁、MySQL 2PC 崩溃恢复 & Buffer Pool 冷热 LRU
- `PostgreSQL & pgvector`（`ctid`/VACUUM 膨胀 vs MySQL Undo、HNSW 多层向量检索）
- `LSM-Tree vs B+ 树`、`Raft 共识算法`
- ShardingSphere 分片、**`分布式 ID & UUIDv7`**（Leaf 双 Buffer & NTP 回拨，v7）
- Redis 跳表 & Rehash、Redis 缓存三大灾难与双写一致性
- Elasticsearch 倒排/NRT/协调内存压迫、Kafka/RocketMQ Rebalance 与 `CommitLog`、实时数据 CDC/Flink/ClickHouse

### 03. Spring 与分布式（9 专题）
- Spring IoC 三级缓存 & Boot 3 自动装配、`Spring 事务与连接池坑`、`Spring Security & OAuth 2.1`
- Nacos CP/AP & Sentinel 滑动窗口/熔断三态机、**`Protobuf & gRPC/Triple`**（实时字节编码器与兼容红线，v7）
- Redisson & ZK/Etcd 分布式锁、分布式事务（Seata AT / TCC 三大异常防护 / 半消息）、可扩展架构 & Dubbo、`DDD 领域驱动建模`

### 04. 高并发与架构（7 专题）
- 百万秒杀全链路、异地多活单元化、舱壁与 BBR 保护、经典业务系统设计（IM/Feed/时间轮）
- 可观测性排障沙盘、**`线上事故排障剧本`**（3 场多阶段 P1/P2 事故演练与复盘打分，v8）、容量评估计算器

### 05. 云原生 & AI（6 专题）
- K8s 探针与并行竞态优雅停机、`K8s 进阶与 cgroup 调优`
- Netty ByteBuf 零拷贝与 Java 21/24 虚拟线程 Pinning
- Spring AI & RAG（BM25+向量 RRF 融合）、`MCP & Agent 工作流`、**`AI Gateway & 离线评测`**（语义缓存隔离与 Recall@5/Faithfulness，v7）

### 06. 交互学习闭环
- **全站总览首页 (`HomeHub`)**（含快捷筛选与 7 天冲刺推荐路径）
- **完整八代路线图 (`InterviewRoadmap`)**
- **诚实 JD 审计页 (`JdInsightsLab`)**
- **模拟面试自测 & 口述自检 (`MockInterviewLab`，50 题 + 持久化错题本)**

---

## 本地运行、测试与构建

```bash
npm install
npm run dev      # http://localhost:3000
npm test         # 运行 Vitest 单元测试
npm run lint     # TypeScript 类型检查（tsc --noEmit）
npm run build    # 生产构建（自动按路由切分懒加载 Chunk + 生成 PWA Service Worker）
npm run preview  # 本地预览
```

## CI 与 GitHub Pages 自动部署

- **CI (`.github/workflows/ci.yml`)**：每次 `push` / `pull_request` 至 `main` 分支自动执行 `npm test`（Vitest）、`npm run lint`（TypeScript 类型检查）以及根路径与 GitHub Pages 子路径双构建校验。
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
