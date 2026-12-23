# 安全政策（Security Policy）

## 支持的版本

| 版本 | 是否接收安全修复 |
| --- | --- |
| `5.x`（`main` 分支） | 是 |
| `< 5.0` | 否 |

## 漏洞与敏感信息报告

**Dancing Java** 为纯前端静态教学应用，不包含服务端数据库、账号系统或密钥存储。如你发现以下问题：

- 跨站脚本（XSS）或危险 DOM 注入；
- 第三方依赖存在已知高危漏洞；
- 仓库历史或文档中意外包含敏感凭证（Token / Key）；
- GitHub Actions 工作流权限过宽或供应链风险。

**请勿在公开 Issue 中直接贴出可利用细节或有效凭证。** 请通过以下方式私下联系维护者：

- GitHub Security Advisory：[提交私密安全报告](https://github.com/javaeer/dancing-java/security/advisories/new)
- 联系邮箱：`wangyb360@gmail.com`

我们通常会在 3 个工作日内确认收到报告，并尽快发布修复版本与致谢说明。
