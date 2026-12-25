# 发布、实证归档与社区校准清单（RELEASE_CHECKLIST）

仓库内的代码、工作流与打包校验已全部就绪；以下 4 步涉及 GitHub / npm 外部权限，需由维护者在真实仓库执行。

## 1. 推送 `v9.0.0` Tag（触发 GitHub Release）

```bash
git checkout main
git pull origin main
git tag -a v9.0.0 -m "Dancing Java v9.0.0: 12-node Pre-flight Check & standalone dj-check CLI"
git push origin v9.0.0
```

推送后 `.github/workflows/release.yml` 会自动：
- 校验 `check:content`、Vitest、`tsc --noEmit` 与 `npm run build:cli`；
- 打包零依赖独立二进制包 `dj-check-v9.0.0.tar.gz` 并在 `/tmp` 脱 `node_modules` 冒烟实测；
- 创建 GitHub Release 并附带自动生成的 Release Notes。

## 2. 开放 npm 安装（可选）

当前 `package.json` 保留 `"private": true` 以防止误发包。确认要在 npm 公开发布 `dancing-java`（提供 `npx dj-check` / `npm i -g dancing-java`）时：

1. 在 [npmjs.com](https://www.npmjs.com/) 注册包名 `dancing-java` 并配置 GitHub Actions **Trusted Publishing（OIDC）**；
2. 将 `package.json` 中的 `"private": true` 改为 `"private": false`；
3. 执行发布（或接入 `release.yml`）：

```bash
npm run build:cli
npm pack --dry-run
npm publish --access public --provenance
```

## 3. 执行首次 B1–B9 规则实证并归档

1. 打开 GitHub 仓库 **Actions → Verify Diagnostic Rules (B1-B9) → Run workflow**（勾选 `run_kind: true`）；
2. 下载三个 Artifact（`rule-evidence-docker`、`rule-evidence-mysql`、`rule-evidence-kind`），解压到 `docs/evidence/`；
3. 记录执行日期、Run URL 与环境版本后更新 `docs/BENCHMARKS_PLAN.md`，去掉对应行的「待首次实跑归档」。

本地复跑（仅 Docker / 可选 MySQL）：

```bash
bash scripts/verify-local.sh --mysql
```

## 4. 启动外部误报/漏报（FP/FN）校准回路

1. 建议在公开技术社区发帖时附上 12 节点在线演练链接与 [误报/漏报反馈模板](../.github/ISSUE_TEMPLATE/rule_feedback.yml)；
2. 收集到真实开源 Java 仓库（如 Spring Boot 样例服务）的脱敏扫描报告后，按 [RULE_CONTRIBUTING.md](./RULE_CONTRIBUTING.md) 为每条校准规则补齐单测（正例/反例/边界）与 Fixture；
3. 若出现暂时无法立即修复的误报，使用 [`.dj-check-ignore.example.json`](../examples/.dj-check-ignore.example.json) 配置**带到期日期与责任人的豁免**（过期自动恢复阻断）。
