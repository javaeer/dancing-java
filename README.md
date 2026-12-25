# Dancing Java · 纯前端 Java 发布体检清单（Pre-flight Check）

[![CI](https://github.com/javaeer/dancing-java/actions/workflows/ci.yml/badge.svg)](https://github.com/javaeer/dancing-java/actions/workflows/ci.yml)
[![Deploy GitHub Pages](https://github.com/javaeer/dancing-java/actions/workflows/deploy-pages.yml/badge.svg)](https://github.com/javaeer/dancing-java/actions/workflows/deploy-pages.yml)
[![License: Apache-2.0](https://img.shields.io/badge/License-Apache--2.0-blue.svg)](./LICENSE)

面向 **Java / 云原生 / 数据库** 后端工程师的纯前端**发布前联合体检总控台与核心原理实验室**。全部输入仅驻留浏览器内存解析，**不上传服务器、不写入 `localStorage`（仅在手动点击时可选保存严格白名单脱敏指标快照）**。在线地址：[https://javaeer.github.io/dancing-java/](https://javaeer.github.io/dancing-java/)。

## 发布体检清单（顶部「发布总览」+ 12 大独立诊断节点）

- **发布总览（`?tool=overview`）**：汇集 12 大节点状态矩阵、**多文件拖拽自动识别路由**、**本地项目目录直选**（自动跳过 `node_modules/.git/target/build/dist`）、阶段筛选器、**跨节点参数冲突联动带**（14 条联动规则）、一键载入联合演练包、统一 JSON / Markdown 体检单导出（默认勾选「导出时隐去表名」）、可打印发布签核单，以及带服务名/版本号的**多发布周期脱敏指标趋势对比**。
- **12 大纯前端诊断节点（全部按需分包懒加载，支持 Unified Diff 补丁预览与回写）**：
  1. **Spring Boot 配置体检**（`?tool=spring`）：支持 `application.yml` / `.properties`，检出优雅停机、Actuator 敏感暴露、`ddl-auto`、`open-in-view`、HikariCP/Tomcat 失衡与明文凭证，内置多规则 **Unified Diff 补丁面板**并实时同步停机窗口与超时参数。
  2. **K8s + JVM + Spring YAML 体检**（`?tool=k8s`）：14 条确定性规则、8 套预设、多规则勾选 **Unified Diff 补丁下载**与脱敏摘要。
  3. **Dockerfile 镜像构建体检**（`?tool=docker`）：检出 shell 形式 ENTRYPOINT 吞 SIGTERM、root 运行、浮动 `:latest`、单阶段 JDK、硬编码凭据与 Alpine musl 原生库风险，内置 **Unified Diff 补丁面板**（exec 数组、`USER app`、apt 清理）。
  4. **JVM 启动参数体检**（`?tool=jvm`）：解析 `JAVA_OPTS` / `java -jar`，识别双 GC 冲突、JDK 17/21 已移除参数、JDWP/无认证 JMX 暴露、高 `MaxRAMPercentage`、OOM 取证与 GC 日志滚动缺失，内置 **Unified Diff 补丁面板**。
  5. **Maven / Gradle 依赖与安全基线体检**（`?tool=deps`）：支持 `pom.xml`、`build.gradle`、`build.gradle.kts`、Gradle **`libs.versions.toml`**（Version Catalog）与 `mvn dependency:tree`，离线筛查旧版高危基线（Log4j/Fastjson/Commons）、Boot 3 `javax/jakarta` 混用、SLF4J 多绑定、Jackson 漂移与 SNAPSHOT（完整 CVE 仍需 CI 侧 Trivy/OWASP 复核）。
  6. **全链路超时与重试放大预算器**（`?tool=timeout`）：对齐 LB → Gateway → Feign/HTTP → JDBC → HikariCP 超时递减条与重试乘法放大倍数，支持一键从 Spring 配置回填。
  7. **MQ 消费与可靠性配置体检**（`?tool=mq`）：支持 Kafka / RabbitMQ YAML 与 `.properties`，检出弱 `acks`、自动提交位点、心跳/拉取比例失衡、缺失发布确认与无界 `prefetch`，内置 **Unified Diff 补丁面板**。
  8. **JVM GC 日志分析器**（`?tool=gc`）：支持 JDK 8 `PrintGCDetails` 与 JDK 11–21 Unified Logging（G1 / ZGC / Parallel），原生 SVG 停顿时间序列图、P50/P95/P99/Max、Humongous 占比与 Full GC 诊断（超 1MB 安全截取末尾）。
  9. **`jstack` 线程栈与阻塞分析器**（`?tool=jstack`）：状态分布、死锁环检测（JVM 尾部 + wait-for 图）、锁竞争热点、ReDoS 正则热点与 Arthas 命令生成。
  10. **MySQL DDL / 迁移脚本体检器**（`?tool=ddl`）：审查 `CREATE TABLE` / `ALTER TABLE` 锁表风险（`ALGORITHM=INSTANT/INPLACE`）、缺失/字符串主键、`utf8mb3`、冗余前缀索引、金额 `FLOAT` 与 `TIMESTAMP` 2038 隐患。
  11. **MySQL `EXPLAIN` / `EXPLAIN ANALYZE` 诊断器**（`?tool=explain`）：支持表格、TSV、`\G`、`FORMAT=JSON` 与 `ANALYZE`。
  12. **Java 源码静态体检**（`?tool=java`）：纯前端启发式扫描 8 条高频生产隐患（`@Transactional` 同类自调用、`RestTemplate` 未配超时、无界线程池、`Executors.newFixedThreadPool`、`SimpleDateFormat` 共享、吞异常等），支持多 `.java` 文件聚合与注释/字符串剥离。

## 内容诚实分层与 SEO 落地页（65 个专题 · 82 条 Sitemap URL）

- **14 项核心原理实验**：仅保留具备真实状态机、字节/成本计算器或排障剧本的交互模块。
- **51 篇工程速查附录**：保留全部既有检索直链供查阅与诊断规则延伸阅读。
- **13 个静态预渲染 Pre-flight 落地页**：构建时生成 `/preflight/` 及 12 个节点独立 HTML 入口并写入 `sitemap.xml`（共 82 条 URL）。

## 本地运行、CLI 2.0 与测试

```bash
npm install
npm run dev                  # http://localhost:3000
npm run check:content        # 内容质量与脱敏校验
npm run check:k8s -- examples/fixtures/clean-deployment.yaml --strict
npm run check:preflight -- --k8s=examples/fixtures/clean-deployment.yaml --spring=examples/fixtures/application-clean.yml --docker=examples/fixtures/Dockerfile.clean --jvm=examples/fixtures/jvm-flags-clean.txt --deps=examples/fixtures/pom-clean.xml --timeout=examples/fixtures/timeout-chain-clean.json --mq=examples/fixtures/mq-clean.yml --gc=examples/fixtures/gc-clean.log --jstack=examples/fixtures/jstack-clean.txt --ddl=examples/fixtures/V1__clean_orders.sql --explain=examples/fixtures/explain-clean.txt --java=examples/fixtures/CleanOrderService.java --strict
npm run build:cli            # 生成零外部依赖的 dist-cli/dj-check.mjs
node dist-cli/dj-check.mjs scan examples/fixtures --format=sarif --strict
node dist-cli/dj-check.mjs scan examples/fixtures --format=bundle --service=demo --app-version=v9.0.0 --strict
npm test                     # Vitest 单元测试
npm run lint                 # TypeScript 类型检查（tsc --noEmit）
npm run build                # 生产构建（按工具与路由分包 + SEO + PWA）
```

> `scripts/dj-check.ts`（2.0）通过共享适配层 `src/lib/nodeReportAdapters.ts` 与前端同源，打包后的 `dist-cli/dj-check.mjs` 已内联 `yaml` 可脱离 `node_modules` 独立运行：支持 `scan [dir]` 自动发现、`--config=.dj-check.json`（参见 [examples/.dj-check.example.json](./examples/.dj-check.example.json)）、`--ignore=.dj-check-ignore.json`（参见 [examples/.dj-check-ignore.example.json](./examples/.dj-check-ignore.example.json)）、`--service` / `--app-version`、`--strip-tables`、`--format=text|md|json|sarif|bundle` 与 `--strict`，并附带可复用 GitHub Action（`.github/actions/dj-check/action.yml`）。

## CI、实证工作流与发布

- **日常 PR CI（`.github/workflows/ci.yml`）**：`npm ci`、`check:content`、`check:k8s --strict`、`check:preflight`（**12/12** 洁净 Fixture `--strict`）、`dj-check scan --format=sarif|bundle --strict` 冒烟、**脱离 `node_modules` 的独立 `dist-cli/dj-check.mjs` 实测**、Vitest 单元测试、`tsc --noEmit` 与根/子路径双构建检查。
- **自动发版（`.github/workflows/release.yml`）**：推送 `v*` Tag 自动构建、脱 `node_modules` 冒烟验证并上传 `dj-check-v*.tar.gz` 到 GitHub Releases。
- **规则实证矩阵（`.github/workflows/verify-rules.yml`）**：手动 `workflow_dispatch` 与每月定时在 Docker / OpenJDK 21 / MySQL 8 及 Kind 集群采集 **B1–B9** 原始日志（当前为待首次实跑归档状态，绝不编造数字）。详见 [docs/BENCHMARKS_PLAN.md](./docs/BENCHMARKS_PLAN.md) 与 [docs/evidence/README.md](./docs/evidence/README.md)；本地有 Docker 可运行 `bash scripts/verify-local.sh`（加 `--mysql` 含 B8）。
- **发布与校准手册**：[docs/RELEASE_CHECKLIST.md](./docs/RELEASE_CHECKLIST.md) · **规则贡献规范**：[docs/RULE_CONTRIBUTING.md](./docs/RULE_CONTRIBUTING.md) · **误报/漏报反馈**：[`.github/ISSUE_TEMPLATE/rule_feedback.yml`](./.github/ISSUE_TEMPLATE/rule_feedback.yml)
- Licensed under [Apache-2.0](./LICENSE) · Copyright 2026 Dancing Java Contributors
