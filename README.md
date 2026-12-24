# Dancing Java · 纯前端后端工程诊断工具箱与核心实验

[![CI](https://github.com/javaeer/dancing-java/actions/workflows/ci.yml/badge.svg)](https://github.com/javaeer/dancing-java/actions/workflows/ci.yml)
[![Deploy GitHub Pages](https://github.com/javaeer/dancing-java/actions/workflows/deploy-pages.yml/badge.svg)](https://github.com/javaeer/dancing-java/actions/workflows/deploy-pages.yml)
[![License: Apache-2.0](https://img.shields.io/badge/License-Apache--2.0-blue.svg)](./LICENSE)

面向 **Java / 云原生 / 数据库** 后端工程师的纯前端工程诊断工具箱与交互式原理实验室，所有输入均在浏览器本地解析，**不上传服务器、不写入 `localStorage`、无需任何 API Key**。在线地址：[https://javaeer.github.io/dancing-java/](https://javaeer.github.io/dancing-java/)。

## 三大纯前端诊断工作台（按需分包懒加载）

1. **K8s + JVM + Spring 配置体检器**（`?tool=k8s`）
   - 14 条确定性规则（优雅停机预算、PID 1 信号吞没、`Xmx` vs cgroup `limits.memory`、探针分离、`subPath` 热更新、`PodDisruptionBudget`、明文凭证、DNS TTL、镜像标签等）；
   - 8 套典型场景预设（含 `StatefulSet`、`Spring Cloud Gateway`、`OTel Collector` 与健康基线）；
   - 勾选多条规则生成 **Unified Diff 补丁预览与下载修复后 YAML**，支持一键复制**零原始值泄漏的脱敏摘要**与 Markdown 体检单；
   - 同源 CLI 复用：`npm run check:k8s -- examples/fixtures/clean-deployment.yaml --strict`（支持 `--format=text|md|json`）。
2. **MySQL `EXPLAIN` / `EXPLAIN ANALYZE` 诊断器**（`?tool=explain`）
   - 自动识别 MySQL CLI 表格（`|...|`）、TSV 制表符、`\G` 竖排、`EXPLAIN FORMAT=JSON` 与 `EXPLAIN ANALYZE`；
   - 检出全表扫描（`ALL`）、全索引扫描、Join Buffer 无索引关联、`Using filesort`、`Using temporary`、低过滤率、候选索引未选中及预估/实测行数倾斜，附带 SQL 索引改写建议与覆盖索引正例统计。
3. **`jstack` 线程栈与阻塞分析器**（`?tool=jstack`）
   - 支持 `jstack -l <pid>` 与 `jcmd <pid> Thread.print`；
   - 自动统计线程状态分布、检测死锁环（JVM 尾部报告 + wait-for 图环检测）、聚合并排序锁竞争热点与线程池前缀、识别重复热栈与 `java.util.regex.Pattern` ReDoS 疑似热点，生成可直接执行的 Arthas 命令。

## 内容诚实分层（65 个专题 · 69 条直链）

- **14 项核心原理实验**：仅保留具备真实状态机、字节/成本计算器或排障剧本的交互模块（如 K8s/Spring Cloud、HashMap、ThreadPool、AQS、MySQL EXPLAIN/MVCC/Online DDL、Protobuf/gRPC、Distributed ID、AI Gateway、事故剧本等）。
- **51 篇工程速查附录**：保留全部既有检索直链，以架构权衡、概念梳理与诊断规则延伸阅读为主，可按「含生产五问 / 未学 / 收藏」筛选。
- **学习闭环页面**：全站总览首页、路线图、诚实 JD 审计页与 50 题口述自测错题本。

## 本地运行、CLI 与测试

```bash
npm install
npm run dev                                                          # http://localhost:3000
npm run check:content                                                # 内容质量与脱敏校验
npm run check:k8s -- examples/fixtures/clean-deployment.yaml --strict # 同源 K8s CLI 体检
npm test                                                             # Vitest 单元测试
npm run lint                                                         # TypeScript 类型检查（tsc --noEmit）
npm run build                                                        # 生产构建（按工具与路由分包 + PWA）
```

## CI 与实证验证工作流

- **日常 PR CI（`.github/workflows/ci.yml`）**：`npm ci`、`check:content`、`check:k8s --strict`、Vitest 单元测试、`tsc --noEmit` 与根路径/子路径双构建检查。
- **规则实证矩阵（`.github/workflows/verify-rules.yml`）**：支持手动 `workflow_dispatch` 与每月定时触发，在 Docker / OpenJDK 21 与 Kind 集群上采集 **B1–B5** 原始日志并上传为 GitHub Actions Artifacts（当前为待首次实跑归档状态，站点绝不编造未经实测的数字）。详见 [docs/BENCHMARKS_PLAN.md](./docs/BENCHMARKS_PLAN.md)。
- **自动部署（`.github/workflows/deploy-pages.yml`）**：推送到 `main` 后自动发布至 GitHub Pages。

## 开源规范与贡献

- [规则贡献指南（docs/RULE_CONTRIBUTING.md）](./docs/RULE_CONTRIBUTING.md)
- [基准与实证规划（docs/BENCHMARKS_PLAN.md）](./docs/BENCHMARKS_PLAN.md)
- [贡献指南（CONTRIBUTING.md）](./CONTRIBUTING.md) · [行为准则（CODE_OF_CONDUCT.md）](./CODE_OF_CONDUCT.md) · [安全政策（SECURITY.md）](./SECURITY.md) · [更新日志（CHANGELOG.md）](./CHANGELOG.md)
- Licensed under [Apache-2.0](./LICENSE) · Copyright 2026 Dancing Java Contributors
