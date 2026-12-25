# B1–B9 规则实证原始日志归档目录

本目录用于存放 `.github/workflows/verify-rules.yml`（或本地 `bash scripts/verify-local.sh`）产生的原始实测输出文件。

> **当前状态**：`待首次实跑归档`（仓库尚未在 GitHub Actions 执行首次 `verify-rules.yml`；本目录绝不提交任何手写估算或编造的数字）。

## 归档清单

| 文件名 | 对应编号 | 采集环境 | 状态 |
| :--- | :--- | :--- | :--- |
| `b1-sigterm.txt` | B1 | Docker + `eclipse-temurin:21-jre-jammy` | 待归档 |
| `b2-heap.txt` | B2 | Docker `--memory=2g` + `eclipse-temurin:21-jre-jammy` | 待归档 |
| `b3-subpath.txt` | B3 | Kind 单节点集群 + `busybox:1.36` | 待归档 |
| `b4-server-dryrun.txt` | B4 | Kind 单节点集群（`--dry-run=server`） | 待归档 |
| `b5-image-sizes.txt` | B5 | Docker Engine（Alpine vs Jammy JRE 21） | 待归档 |
| `b6-dockerfile-entrypoint.txt` | B6 | Docker Build + `eclipse-temurin:21-jre-jammy` | 待归档 |
| `b7-removed-jvm-flags.txt` | B7 | Docker + `eclipse-temurin:21-jre-jammy` | 待归档 |
| `b8-mysql-ddl-algo.txt` | B8 | Docker + `mysql:8.0` | 待归档 |
| `b9-gc-log-format.txt` | B9 | Docker + `eclipse-temurin:21-jre-jammy` | 待归档 |

## 归档方式

1. **推荐（GitHub Actions）**：打开仓库 **Actions → Verify Diagnostic Rules (B1-B9) → Run workflow**，执行完成后下载 `rule-evidence-docker`、`rule-evidence-mysql`、`rule-evidence-kind` 三个 Artifact，解压至 `docs/evidence/` 并记录 Run URL 与执行日期。
2. **本地复跑（需要 Docker）**：

```bash
bash scripts/verify-local.sh          # 运行 B1 / B2 / B5 / B6 / B7 / B9
bash scripts/verify-local.sh --mysql  # 额外运行 B8（MySQL 8.0 DDL ALGORITHM）
```

3. **提交说明**：每次归档请在 PR 描述中附上执行日期、Docker/OpenJDK/MySQL 版本与宿主机规格（CPU/内存/OS），再同步更新 `docs/BENCHMARKS_PLAN.md` 中的状态列。
