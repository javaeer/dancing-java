# 更新日志（Changelog）

本文件记录 **Dancing Java** 的重要版本演进。格式参考 [Keep a Changelog](https://keepachangelog.com/zh-CN/1.1.0/)。

## [5.0.0] - 2026-12-23

### 新增
- **开源规范化**：补齐 Apache-2.0 `LICENSE`、`CONTRIBUTING.md`、`CODE_OF_CONDUCT.md`、`SECURITY.md`、`CHANGELOG.md`、`.editorconfig` 与 GitHub Issue / PR / Dependabot 模板。
- **CI/CD 自动化**：新增 GitHub Actions CI（类型检查 + 生产构建）与自动部署至 GitHub Pages 工作流，支持子路径 `VITE_BASE_PATH` 自适应。
- **6 个 v5 旗舰专题**：K8s 进阶与 cgroup 调优、Linux 与堆外内存排查、Raft 共识算法、LSM-Tree vs B+ 树、DDD 领域驱动建模、Java 21–25 现代并发与启动（全站共 **45 个交互专题 / 49 个页面**）。
- **学习体验增强**：`CodeSnippet` 安全词法高亮与一键复制、顶部阅读进度条、宽屏悬浮目录、首页快捷筛选。
- **模拟面试扩充**：题库扩展至 **42 题**，新增口述自检模式与 `localStorage` 持久化进度。

### 优化
- **5 大实验室 SVG 仿真引擎升级**：TCP 垂直时序梯图与拥塞窗口曲线、Spring Security 过滤链与 PKCE 截获攻防切换、MCP Agent 异常重试/取消环路、分布式锁 GC STW 暂停滑块与 Fencing Token、Flink Watermark 实时事件流注入。
- **路由级按需懒加载**：使用 `React.lazy` + `Suspense` 拆分为 70 个独立 Chunk，显著降低首屏与移动端加载体积。

## [4.0.0]
- 新增 `HomeHub` 总览首页、吸顶导航 + 移动端抽屉菜单、`⌘K` 全局检索、URL Hash 深链接与 `localStorage` 学习进度持久化。
- 补齐 2025–2026 市场硬缺口：PostgreSQL & pgvector、TCP/HTTP/2/TLS 1.3、Spring 事务与连接池坑、Security/OAuth 2.1、实时 OLAP（CDC/Flink/ClickHouse）、经典业务系统设计、MCP Agent 与模拟面试自测。
- 诚实重构 `JdInsightsLab` 市场审计，区分「覆盖度」与「实际深度」。

## [3.0.0]
- 新增并深化专家级架构模块：ES、分布式锁看门狗与丢锁反例、MySQL 2PC/Buffer Pool、分库分表、百万秒杀、异地多活、舱壁 BBR、Dubbo SPI、可观测性排障沙盘与容量拐点计算器。

## [2.0.0]
- 新增工程与微服务模块：MySQL MVCC & 间隙锁、Redis 灾难与双写一致性、Spring IoC/Boot 3、Nacos/Sentinel、MQ 可靠性与零拷贝、分布式事务、K8s 优雅停机、Netty/Loom 虚拟线程、Spring AI & RAG。

## [1.0.0]
- 首发 Java 集合、JUC 并发、类加载、JVM 三色标记、MySQL B+ 树与 Redis 跳表/rehash 交互图解。
