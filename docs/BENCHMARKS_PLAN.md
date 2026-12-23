# 可复现故障与 CI 实测基准规划（BENCHMARKS_PLAN）

本文档用于规范 **Dancing Java** 诊断规则与核心实验的证据来源，严格区分**规范推导结论**与**真实实测输出**，避免在公开站中编造任何未经运行验证的数字。

## 1. 当前状态（一期已落地）

- **14 条确定性 K8s + JVM + Spring 规则**：均基于公开规范（Kubernetes Pod Lifecycle / ConfigMap / SecurityContext、OpenJDK 容器感知与 DNS 缓存属性、Spring Boot Graceful Shutdown）推导。
- **最小复现与现场核验命令**：每一条规则卡片都附带一条可直接执行的 `kubectl` / `jcmd` / `ps` 验证命令，供团队在测试集群或本地 Kind/K3s 中自行证伪。
- **反误报与边界测试**：规则引擎本身已在 `tests/k8sAnalyzer.test.ts` 中覆盖正向命中、健康基线清零、多文档 PDB 关联、Helm 模板降级与语法错误容错。

## 2. 二期规划：GitHub Actions 可复现验证矩阵

为防止文档随版本漂移，后续计划新增独立手动/定时触发的 `.github/workflows/verify-rules.yml` 工作流（不拖慢日常 PR CI），在干净 Runner 上实跑并归档原始输出：

| 编号 | 验证目标 | 推荐环境 | 待归档原始输出 |
| :--- | :--- | :--- | :--- |
| B1 | `sh -c "java ..."` vs `exec java` 的 PID 1 信号转发 | Docker + OpenJDK 21 | `ps -ef` 与 `SIGTERM` 退出码对比 |
| B2 | 固定 `-Xmx1800m` 与 `-XX:MaxRAMPercentage=65.0` 在 `2Gi` 限制下的行为 | Docker `--memory=2g` | `jcmd 1 VM.native_memory summary` 与 Exit 137 复现日志 |
| B3 | `subPath` 挂载 vs 目录挂载在 ConfigMap 更新后的可见性 | Kind 单节点集群 | 容器内 `stat` / 文件时间戳与内容对比 |
| B4 | 缺少 `preStop` vs `sleep 15` 滚动发布期间的 HTTP 502 占比 | Kind + Spring Boot 最小 Demo + `k6`/`hey` | 压测错误率与状态码汇总 JSON |
| B5 | `alpine` vs `debian-slim` vs `distroless` 镜像体积与冷启动 | Docker Buildx | 镜像分层字节数与 `Started ... in X seconds` 日志 |

## 3. 证据准入原则

1. 任何具体百分比、秒数、QPS 或体积数字若要写入页面正文，必须附带：执行日期、镜像/JDK/K8s 版本、资源规格与原始命令输出引用。
2. 未经实跑验证的经验区间，一律明确标注为“规范推导 / 建议参考值，需按真实业务压测标定”。
