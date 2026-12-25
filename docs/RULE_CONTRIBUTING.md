# 诊断规则贡献指南（RULE_CONTRIBUTING）

感谢为 **Dancing Java** 的「发布体检清单（Pre-flight Check）」贡献确定性诊断规则（覆盖 Spring 配置、K8s/JVM/Spring YAML、Dockerfile、JVM 启动参数、Maven/Gradle/Version Catalog 依赖、全链路超时预算、MQ 配置、GC 日志、`jstack`、MySQL DDL 与 `EXPLAIN` 十一大纯前端引擎）。

## 新增一条规则的最低准入清单

1. **反例 Fixture（必触发）**：提供一段脱敏最小反例输入。
2. **正例 Fixture（不误报）**：提供已修复或合理例外输入（如 `Job` / `DaemonSet` / 覆盖索引 / 空闲 `Unsafe.park` / `ALGORITHM=INSTANT` / ZGC 亚毫秒日志 / `libs.versions.toml`）。
3. **Vitest 单元测试**：在 `tests/` 对应单测文件中覆盖命中、严重级别、建议输出与正例放行。
4. **可复制的核验命令**：附带真实可执行的 `kubectl` / `jcmd` / `SHOW` / Arthas 命令及官方语义依据。
5. **严禁虚构数字与敏感泄漏**：
   - 禁止写入未经过实跑归档的具体性能百分比或基准数值；
   - 禁止回显明文密码/密钥值，脱敏快照（`SanitizedSnapshot`）严格遵循白名单字段投影，读取/导入时经 `validateAndSanitizeSnapshot()` 校验，可选 `--strip-tables` / 勾选「导出时隐去表名」。

## 如新增跨节点联动规则

- 在 `src/lib/preflightTypes.ts` 的 `ExtractedFacts` 中仅增加纯数字、布尔、枚举或表名等脱敏事实字段；
- 在 `src/lib/preflightEngine.ts` 的 `evaluateCrossNodeConflicts()` 中补充规则并在 `tests/preflightEngine.test.ts` 中覆盖触发与不误报场景。

## 例外豁免与 CLI 扫描规范（`dj-check 2.0`）

- 仓库可使用 `.dj-check.json` 声明默认扫描目录与节点参数，使用 `.dj-check-ignore.json` 管理带时效的例外豁免；
- 每条豁免必须包含 `ruleId`、`reason`、`owner` 与 `expiresAt`（过期豁免将自动失效并恢复阻断）；
- 支持 `scan [dir] --format=text|md|json|sarif --strip-tables --strict`，输出 SARIF v2.1.0 供 GitHub Code Scanning 行内标注。

## 提交前本地检查

```bash
npm run check:content
npm run check:k8s -- examples/fixtures/clean-deployment.yaml --strict
npm run check:preflight -- --k8s=examples/fixtures/clean-deployment.yaml --spring=examples/fixtures/application-clean.yml --docker=examples/fixtures/Dockerfile.clean --jvm=examples/fixtures/jvm-flags-clean.txt --deps=examples/fixtures/pom-clean.xml --timeout=examples/fixtures/timeout-chain-clean.json --mq=examples/fixtures/mq-clean.yml --gc=examples/fixtures/gc-clean.log --jstack=examples/fixtures/jstack-clean.txt --ddl=examples/fixtures/V1__clean_orders.sql --explain=examples/fixtures/explain-clean.txt --strict
npx tsx scripts/dj-check.ts scan examples/fixtures --format=sarif --strict > /dev/null
npm test
npm run lint
npm run build
```
