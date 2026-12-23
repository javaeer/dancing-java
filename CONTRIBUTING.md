# 贡献指南（Contributing Guide）

感谢你对 **Dancing Java** 的关注与贡献！本项目致力于用准确、诚实、可交互的方式拆解 Java 后端原理、中间件与系统架构。

## 1. 本地开发环境

- **Node.js**：推荐 `>= 22`（或 Bun `>= 1.2`）
- **安装与启动**：

```bash
npm install
npm run dev      # 本地预览 http://localhost:3000
npm run lint     # TypeScript 类型检查（tsc --noEmit）
npm run build    # Vite 生产构建
npm run preview  # 预览构建产物
```

## 2. 如何新增一个交互专题

1. 在 `src/components/` 下创建专题组件（如 `MyNewLab.tsx`），优先复用 `src/components/lab/LabKit.tsx` 中的 `LabHero`、`CodeSnippet`、`StepController`、`FollowUpPanel` 等通用积木。
2. 在 `src/data/topics.ts` 中注册新的 `TopicId`、所属能力域、深度级别（`flagship` / `standard`）、阅读时长与锚点 `anchors`。
3. 在 `src/App.tsx` 中以 **`React.lazy()` 懒加载** 方式挂载该路由，确保首屏包体积保持精简。
4. 同步更新 `InterviewRoadmap.tsx`、`MockInterviewLab.tsx`（可选新增高质量题）以及 `README.md` 与 `index.html` 的数量说明。
5. 提交前务必保证：
   - 无虚构统计口径，涉及行业数据时给出真实来源与年份；
   - 桌面端与移动端（375px+）均无横向溢出；
   - 不使用原始 HTML 注入，不提交任何密钥、PAT 或 `.env` 文件。

## 3. 分支与提交规范

推荐使用 [Conventional Commits](https://www.conventionalcommits.org/zh-hans/v1.0.0/)：

- `feat:` 新增交互专题或功能
- `fix:` 修复动画逻辑、错别字或样式缺陷
- `docs:` 文档、README 或数据来源修订
- `refactor:` 重构且不改变外部行为
- `ci:` GitHub Actions、部署或构建配置调整
- `chore:` 依赖更新与杂项维护

## 4. Pull Request 检查清单

- [ ] `npm run lint`（`tsc --noEmit`）通过且零报错
- [ ] `npm run build` 生产构建成功
- [ ] 如涉及子路径部署逻辑，使用 `VITE_BASE_PATH=/dancing-java/ npm run build` 确认构建无误
- [ ] 移动端与桌面端关键交互已自测
- [ ] 未泄露任何个人令牌、私钥或隐私信息

## 5. 许可证

向本仓库提交贡献即表示你同意以 **Apache-2.0** 许可证分发你的贡献内容。
