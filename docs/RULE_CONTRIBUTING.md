# 诊断规则贡献指南（RULE_CONTRIBUTING）

感谢为 **Dancing Java** 贡献确定性诊断规则（覆盖 K8s/JVM/Spring、MySQL `EXPLAIN` 与 `jstack` 三大纯前端引擎）。

## 新增一条规则的最低准入清单

每个新增或修改规则的 PR 需同时满足以下 5 项：

1. **反例 Fixture（必触发）**：提供一段能稳定命中该规则的脱敏最小输入（YAML / EXPLAIN / jstack 文本），放入对应的单元测试或 `examples/fixtures/`。
2. **正例 Fixture（不误报）**：提供一段已修复或属于合理例外（如 `Job` / `DaemonSet` / 覆盖索引 / 空闲 `Unsafe.park`）的输入，证明规则不会误报。
3. **Vitest 单元测试**：在 `tests/k8sAnalyzer.test.ts`、`tests/explainAnalyzer.test.ts` 或 `tests/jstackAnalyzer.test.ts` 中覆盖触发、严重级别、修复建议以及正例放行。
4. **可复制的现场核验命令**：规则输出必须附带一条真实可执行的 `kubectl` / `jcmd` / `SHOW` / Arthas 验证命令，以及清晰的官方语义原因说明。
5. **严禁虚构数字与内部信息**：
   - 禁止写入未经过实跑归档的具体百分比、QPS、延迟收益或镜像体积数值；若需引用实测结论，必须关联 `.github/workflows/verify-rules.yml` 的原始日志输出。
   - 禁止包含任何真实公司名、业务域名、凭证、内网 IP 或个人项目标识。

## 如规则支持自动补丁（仅 K8s）

若新增规则在 `src/lib/k8sPatcher.ts` 中提供自动修复：
- 确保修复后的输出可重新通过 `analyzeK8sYaml()` 且不再触发该规则；
- 补充 `applySelectedPatches()` 的往返单测，确保不会破坏同文档中其它合法字段或 `---` 多文档结构。

## 提交前本地检查

```bash
npm run check:content
npm run check:k8s -- examples/fixtures/clean-deployment.yaml --strict
npm test
npm run lint
npm run build
```
