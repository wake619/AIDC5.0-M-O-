# AIDC 项目质量要求

本文件定义项目从“内部演示”推进到“内部试点交付”的最低质量线。任何新增功能都必须先满足这些要求，再进入发布包。

## 1. 交付阶段定义

- **内部演示**：允许使用 seed 数据、`demo-headers`、内存态或快照态、`dry-run` 控制网关，但页面和报告必须明确标记限制。
- **内部试点交付**：必须通过 `npm run verify:ci`，交付质量评分不得低于 85，交付就绪门禁不得有 `fail`。
- **生产多租户上线**：必须完成 SSO/OIDC、RBAC、租户隔离、PostgreSQL/Prisma runtime、真实备份恢复、真实控制 Adapter 和端到端回归；当前项目尚未达到该阶段。

## 2. 硬性工程门禁

- 每次提交必须通过 `npm run verify:ci`。
- GitHub Actions 必须运行 `npm run verify:ci`、`npm run release:bundle`，并上传 `.release/` artifact，`if-no-files-found` 必须为 `error`。
- 发布包必须包含源码 tarball、`RELEASE_MANIFEST.md`、`checksums.sha256` 和 `release.json`。
- `src/components/ops-console.tsx` 不得超过 800 行；新增大型 UI 前必须先拆分组件，并保持 `viewModel + handlers` 展示层契约。
- 首页业务初始 JS 不得超过 650KB，且不得静态包含 ECharts 或 Three.js WebGLRenderer。
- 核心导航必须通过 Playwright Chromium 覆盖桌面、紧凑桌面和移动端断点。
- 禁止重新引入 Notion 归档运行依赖；交付资料只进入本地归档和 GitHub 发布包。

## 3. 业务质量线

- 工单必须具备关闭条件、证据清单、责任人、复核人和到期时间。
- 证据完成度不足 100% 的工单不得关闭。
- 控制建议必须经过 manager 审批、控制票据、独立二次复核、回滚计划和网关审计证据。
- 交付报告必须包含管理闭环、关联链路、证据审计和交付质量摘要。
- `warn` 项允许用于内部试点，但必须进入交付行动计划，明确优先级、责任人、截止时间、证据和处理动作。

## 4. 当前未完成的生产化缺口

- 正式 SSO/OIDC 与数据库级租户隔离。
- PostgreSQL/Prisma runtime 替换内存/快照状态。
- 真实现场控制 Adapter 和生产控制回执。
- 浏览器端 E2E 回归和视觉断点自动验收。
- GitHub Release 自动发布、版本号策略和分支保护配置。

## 5. 质量命令

```bash
npm run verify:project-quality
npm run verify:frontend-budget
npm run test:e2e
npm run verify:ci
npm run release:bundle
```

`verify:project-quality` 负责检查项目级质量制度是否仍被执行；`verify:ci` 负责完整构建和交付门禁；`release:bundle` 负责生成可交付发布包。
