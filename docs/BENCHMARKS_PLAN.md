# 可复现故障与 CI 实测基准规划（BENCHMARKS_PLAN）

本文档用于规范 **Dancing Java** 诊断规则与核心实验的证据来源，严格区分**规范推导结论**与**真实实测输出**，避免在公开站中编造任何未经运行验证的数字。

## 1. 当前状态

- **14 条确定性 K8s + JVM + Spring 规则**：均基于公开规范（Kubernetes Pod Lifecycle / ConfigMap / SecurityContext、OpenJDK 容器感知与 DNS 缓存属性、Spring Boot Graceful Shutdown）推导。
- **十二大纯前端诊断工作台**：覆盖 Spring 配置、K8s/JVM/Spring YAML、Dockerfile、JVM 启动参数、Maven/Gradle/Version Catalog 依赖、全链路超时预算、MQ 配置、GC 日志、`jstack`、MySQL DDL、`EXPLAIN` 与 Java 源码静态体检，全部在浏览器本地按需分包执行，原始输入不上传且不写入 `localStorage`。
- **本地与 CI 校验链路**：`scripts/dj-check.ts`（2.0）通过共享适配层 `src/lib/nodeReportAdapters.ts` 复用规则引擎，已在日常 PR CI 中校验全部 **12/12** 洁净 Fixture（`--strict`）、`scan examples/fixtures --format=sarif|bundle --strict`，以及脱离 `node_modules` 的独立打包文件 `dist-cli/dj-check.mjs`。
- **B1–B9 自动化验证工作流与本地复跑**：`.github/workflows/verify-rules.yml`（支持 `workflow_dispatch` 手动触发与每月定时执行）已修复 B8 MySQL 8 `\G` 转义与就绪检测问题，并提供本地复跑脚本 [`scripts/verify-local.sh`](../scripts/verify-local.sh) 与归档目录 [`docs/evidence/README.md`](./evidence/README.md)。**当前状态：待首次 GitHub Actions 实跑归档，文档与页面均不填写任何预设数值。**

## 2. GitHub Actions 可复现验证矩阵（`verify-rules.yml`）

| 编号 | 验证目标 | 执行环境 | 归档 Artifact | 状态 |
| :--- | :--- | :--- | :--- | :--- |
| B1 | `sh -c "java ..."` vs `exec java` 的 PID 1 信号转发与退出码 | Docker + `eclipse-temurin:21-jre-jammy` | `evidence/b1-sigterm.txt` | 待首次实跑归档 |
| B2 | 固定 `-Xmx1800m` 与 `-XX:MaxRAMPercentage=65.0` 在 `--memory=2g` 下的 `MaxHeapSize` | Docker `--memory=2g` | `evidence/b2-heap.txt` | 待首次实跑归档 |
| B3 | `subPath` 挂载 vs 目录挂载在 ConfigMap 更新后的可见性 | Kind 单节点集群 + `busybox:1.36` | `evidence/b3-subpath.txt` | 待首次实跑归档 |
| B4 | `examples/fixtures/clean-deployment.yaml` 服务端 Schema 校验（`--dry-run=server`） | Kind 单节点集群 | `evidence/b4-server-dryrun.txt` | 待首次实跑归档 |
| B5 | `eclipse-temurin:21-jre-alpine` 与 `21-jre-jammy` 镜像体积对比 | Docker Engine | `evidence/b5-image-sizes.txt` | 待首次实跑归档 |
| B6 | Dockerfile shell 形式 vs exec 数组 `ENTRYPOINT` 的 SIGTERM 退出码对比 | Docker + `eclipse-temurin:21-jre-jammy` | `evidence/b6-dockerfile-entrypoint.txt` | 待首次实跑归档 |
| B7 | OpenJDK 21 启动已移除参数（`-XX:+UseConcMarkSweepGC` / `-XX:PermSize=128m`）的退出码与报错 | Docker + `eclipse-temurin:21-jre-jammy` | `evidence/b7-removed-jvm-flags.txt` | 待首次实跑归档 |
| B8 | MySQL 8 中 `ALGORITHM=INSTANT` 与 `ALGORITHM=COPY` 在典型 `ALTER TABLE` 下的支持与行为差异 | Docker + `mysql:8.0` | `evidence/b8-mysql-ddl-algo.txt` | 待首次实跑归档 |
| B9 | OpenJDK 21 Unified GC 日志输出（`-Xlog:gc*`）与解析器样本核对 | Docker + `eclipse-temurin:21-jre-jammy` | `evidence/b9-gc-log-format.txt` | 待首次实跑归档 |

## 3. 证据准入原则

1. 任何具体百分比、秒数、QPS 或体积数字若要写入页面正文，必须附带：执行日期、镜像/JDK/K8s/MySQL 版本、资源规格与 `verify-rules.yml` 生成的原始 Artifact 引用。
2. 未经实跑验证的经验区间，一律明确标注为“规范推导 / 建议参考值，需按真实业务压测标定”。
