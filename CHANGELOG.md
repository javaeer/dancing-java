# 更新日志（Changelog）

本文件记录 **Dancing Java** 的重要版本演进。格式参考 [Keep a Changelog](https://keepachangelog.com/zh-CN/1.1.0/)。

## [9.0.0] - 2026-12-24

### 新增
- **第 12 节点：Java 源码静态体检（`?tool=java`）**：纯前端剥离注释与字符串字面量，启发式扫描 8 类高频生产隐患（`@Transactional` private/final/自调用、`new RestTemplate()` 无超时、`Executors` 无界池/无界队列、`static SimpleDateFormat`、空 `catch`、`@Async` + `@Transactional`、`System.out/printStackTrace` 与 `parallelStream()` 混用 I/O）；同步新增 2 条跨层冲突规则（无超时 HTTP 客户端绕过超时预算、无界线程池叠加 K8s 紧张内存余量）。
- **本地项目目录直扫（`webkitdirectory`）**：在「发布总览」一键选择本地 Java 项目目录（自动跳过 `node_modules/.git/target/build/dist`），批量分流至 12 个节点并聚合最多 25 个 `.java` 文件（全程零上传）。
- **多版本风险趋势追踪**：`SanitizedSnapshot` 新增可选 `serviceName` / `appVersion` 标签（上限升至 30 条），内置原生 SVG 趋势折线图与趋势 Markdown 导出。
- **`dj-check 2.0` 独立构建与 `bundle` 格式**：新增 `java` 子命令、目录自动扫描（含 `.java`）、`.dj-check.json` / `.dj-check-ignore.json`（过期豁免自动失效）、`--format=sarif` 与 `--format=bundle`（可直接导入 Web 趋势图）；新增 `npm run build:cli`（`esbuild` 打包 `dist-cli/dj-check.mjs`）及 `.github/workflows/release.yml`。
- **误报 / 漏报（FP / FN）反馈闭环**：新增 `.github/ISSUE_TEMPLATE/rule_feedback.yml`，每条诊断命中项展开后提供预填脱敏 `ruleId` 的反馈入口。
- **13 张发布体检独立静态 SEO 页**：`scripts/generate-seo.ts` 新增 `/preflight/` 与 `/preflight/<node>/` 静态落地页并写入 `sitemap.xml`，同时为全站 69 条专题的 `<noscript>` 补充核心章节与关键词。

### 说明
- `package.json` 暂保留 `"private": true`，待维护者完成 npm Trusted Publishing / Token 配置并触发首个 `v9.0.0` tag 后再正式发布 npm 包；**B1–B9** 规则实证工作流仍处于待首次 GitHub Actions 实跑归档状态。

## [8.0.0] - 2026-12-23

### 新增
- **v8 线上事故排障剧本 (`IncidentPlaybookLab`)**：3 场多阶段 P1/P2 事故演练（大促 P99 飙升、K8s OOMKilled 137、Kafka Rebalance 积压），含监控线索、止血决策后果与复盘评分。
- **v7 五大真实生产专题**：MySQL `EXPLAIN` 慢 SQL 重写与 ICP、`gh-ost` Online DDL & Expand-Contract 无损发布、Protobuf 字节级 Varint/ZigZag 编码器与 Schema 兼容矩阵、Leaf 双 Buffer 与 UUIDv7、AI Gateway 语义缓存隔离与 RAG 离线评测（全站共 **51 个全旗舰专题 / 55 个页面**）。
- **Vitest 单元测试与 CI 门禁**：新增 `tests/simulators.test.ts`，覆盖 Protobuf Varint/ZigZag、M/M/1 排队模型、HashMap 模拟器与全站目录完整性，并接入 `.github/workflows/ci.yml`。
- **PWA 离线安装支持**：集成 `vite-plugin-pwa`、自定义 PNG/SVG 图标、离线提示条 `OfflineIndicator` 与桌面/iOS 安装引导 `PWAInstallButton`（兼容 GitHub Pages 子路径 `VITE_BASE_PATH`）。
- **模拟面试扩充**：题库由 42 题扩展至 **50 题**。

### 优化
- **v6 全站旗舰化**：将早期全部 11 个标准实验（MQ、ES、JVM GC、微服务治理、分布式事务、Netty/虚拟线程、Spring AI RAG、K8s 优雅停机、MySQL B+ 树、双亲委派、TreeMap 红黑树）统一升级至旗舰深度并补齐 `FollowUpPanel`。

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
