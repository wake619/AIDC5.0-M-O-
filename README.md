# AIDC 智能化运维管理平台

面向 AIDC/GPU 高密基础设施的 Web SaaS 原型，聚焦运维负责人视角，覆盖监控、告警、容量、风险、工单、控制建议、审批执行、复盘报告、本地交付归档和 GitHub 发布包。

## 当前能力

- 总览驾驶舱：PUE、IT负载、活动告警、P0风险、控制建议。
- 遥测趋势：ECharts 展示单柜功率、CDU流量、CDU压差、UPS负载率。
- 告警中心：S1/S2告警、确认、转工单、生成控制建议。
- 容量闭合：供电、液冷、结构、自控关键风险看板。
- 工单闭环：关闭条件、证据清单、责任人、证据完成度摘要、复核弹窗和审计摘要。
- 控制建议：生成、审批、模拟执行、审计记录。
- 导入能力：CSV/Excel导入资产/机柜与点表。
- 报告中心：日报、风险报告、容量报告，内含工单证据审计摘要、交付包 JSON 清单、交付行动计划、内部上线验收 Markdown、发布前值班 SOP 和外部控制失败/超时回滚 SOP 导出；生成后的报告可通过 `/api/reports/{id}/download` 受控下载 Markdown，交付物可由 `/api/delivery/package` 后端统一生成，并通过 `/api/archive/sync` 纳入本地交付归档。
- 交付就绪门禁：聚合演示数据、工单规则、控制审批、审计、本地交付归档与持久化状态，支持质量审核快速定位阻断项。
- 页面数据同步：`/api/dashboard/sync` 在刷新前统一更新规则告警、机柜容量风险和总览数据，导入资产/点表后可直接同步到页面与 3D 仿真。
- 基础设施拓扑：`/api/infrastructure/topology` 输出 125MW 模块化算力、供电、液冷、网络与运维控制链路，页面同步展示模块风险。
- 3D 数字孪生：全息仿真已联动 UPS/中压、CDU 液冷、机柜级互联、运维控制中心等设备层节点，并展示关联告警、风险状态和证据说明，支持从设备节点一键定位告警中心、筛选工单闭环并自动打开优先处置工单证据面板。
- 左侧功能区：按“指挥总览、基础设施、监控告警、处置闭环、交付证据”分组，支持功能搜索、功能航线、分组健康汇总、演示路径下一步跳转、滚动高亮、当前功能摘要和功能级风险信号（告警、P0、工单、审批、拓扑模块），便于内部演示按业务路径推进。
- 前端结构：左侧功能区与工单证据弹窗已拆成独立组件，导航模型和证据摘要策略沉淀为纯逻辑，便于继续扩展 3D 数字孪生、监控与工单模块。
- 前端工作台：采用单活动模块模式，工作区、模块与交付场景写入 URL 查询参数，支持深链、刷新恢复和浏览器前进/后退。
- 前端性能：数字孪生、遥测图表、知识体系及管理体系模块按需加载，ECharts 使用 core 组件化注册，并通过前端预算脚本和 Playwright Chromium 回归约束。
- 运维知识体系：内置 50 张 1672×941 中英文工程培训图谱，按规划与IT、网络布线、供配电、制冷热管理、消防监控、运营治理六篇组织，支持搜索、篇章筛选、原图下载、提示词复用和业务模块联动。
- GitHub 质量门禁：`.github/workflows/ci.yml` 在 push/PR 自动运行 lint、类型检查、单元测试、发布验证脚本和生产构建。
- GitHub 发布产物：CI 通过后生成 `.release/` 发布包，包含源码 tarball、发布清单、核心文件 SHA256 校验和与机器可读元数据，并上传为 Actions artifact。
- 项目质量要求：`docs/PROJECT_QUALITY_REQUIREMENTS.md` 固化阶段定义、硬性门禁、业务质量线、生产化缺口和禁止重新引入外部归档依赖的交付边界。

## 运行

```bash
npm install
npm run dev
```

首次部署前建议复制环境变量样例：

```bash
cp .env.example .env.local
```

如果在受限沙箱中启动出现 `listen EPERM: operation not permitted`，请在本机终端或 VSCode 集成终端启动：

```bash
npm run dev -- -H 127.0.0.1 -p 3000
```

然后访问 `http://127.0.0.1:3000/`。

如需在本地/试点环境跨进程保留运行态，可配置快照文件：

```bash
AIDC_STATE_FILE=.data/aidc-state.json npm run dev
```

配置后，工单、审批、导入、告警/容量同步和审计变更会写入该 JSON 快照；正式多用户环境仍应切换到 PostgreSQL/Prisma。

如需启用 PostgreSQL/Prisma 发布门禁，可在宿主环境配置：

```bash
AIDC_PERSISTENCE_MODE=prisma-postgres DATABASE_URL=postgresql://user:pass@host:5432/aidc npm run verify:persistence-runtime
```

该门禁会检查 `DATABASE_URL`、`@prisma/client` 可用性和运行态模式；未安装/生成 Prisma Client 时不会把生产持久化标记为 ready。

如需启用商业 API 写操作门禁，可配置：

```bash
AIDC_AUTH_MODE=api-token AIDC_API_TOKEN=replace-with-secret AIDC_TENANT_ID=tenant-a npm run verify:api-security
```

多角色试点环境建议使用 token 声明表，而不是继续信任请求头角色：

```bash
AIDC_AUTH_MODE=api-token AIDC_API_TOKENS='[{"id":"eng","token":"engineer-secret","role":"engineer","actor":"值班工程师","tenantId":"tenant-a"},{"id":"mgr","token":"manager-secret","role":"manager","actor":"运维负责人","tenantId":"tenant-a"}]' npm run verify:api-security
```

默认 `demo-headers` 模式保留本地演示的角色请求头；`api-token` 模式会对工单、告警确认、控制、导入、报告、本地归档、审计导出和交付包下载等敏感 API 强制校验 Bearer Token 或 `x-aidc-api-token`，并优先使用 `AIDC_API_TOKENS` / `AIDC_API_TOKEN` 声明出的角色和操作人。未提供有效 token 时，服务端角色解析会回落到最低权限 `viewer`，避免正式多用户环境继续依赖可伪造的 `x-user-role` / `x-user-name`。

前端操作台右上角提供 `API Token / 商业门禁` 输入框，会把 token 保存在当前浏览器 `localStorage` 并随敏感 API 请求发送 `Authorization: Bearer <token>`；只建议在受控内网试点环境使用，正式版本应替换为 SSO/OIDC 会话。

生产构建：

```bash
npm run build
npm run start
```

如果生产页面打开后只显示未排版的文本或样式丢失，通常是服务仍在使用旧构建产物。请停止当前 `npm run start`，重新执行 `npm run build`，再启动 `npm run start`，最后在浏览器中强制刷新页面。

内部上线前检查：

```bash
npm run lint
npm run test
npm run verify:data-sync
npm run verify:delivery
npm run verify:delivery-package
npm run verify:control-gateway
npm run verify:api-security
npm run verify:health
npm run verify:project-quality
npm run verify:persistence-schema
npm run verify:persistence-runtime
npm run verify:state-snapshot
npm run verify:release-bundle
npm run verify:frontend-budget
npm run test:e2e
npm run typecheck
npm run build
```

也可以一次性运行 GitHub CI 同款门禁：

```bash
npm run verify:ci
```

GitHub Actions 会在 `main` 分支 push 和 PR 时自动执行 `npm run verify:ci`，覆盖 lint、类型检查、测试、项目质量制度、API 安全、健康报告、交付包、持久化、发布包校验和生产构建。

生成本地 GitHub 发布包：

```bash
npm run release:bundle
```

该脚本会在 `.release/` 下生成源码 tarball、`RELEASE_MANIFEST.md`、`checksums.sha256` 和 `release.json`。CI 通过后会把 `.release/` 作为 `aidc-ops-saas-release-bundle` artifact 上传。

交付演示流检查：

```bash
npm run verify:delivery
```

该脚本会在本地内存态中完整执行“告警转工单 → 开始处理 → 补齐证据 → 提交复核 → manager 关闭 → 生成控制建议 → manager 审批 → 模拟执行 → 生成风险报告 → 本地交付归档 → 审计链路校验 → 交付门禁校验”，用于交付前快速确认主业务闭环没有断点。

交付物 API 检查：

```bash
npm run verify:delivery-package
```

该脚本会校验 `/api/delivery/package` 同源构建逻辑可生成交付包 JSON、内部上线验收 Markdown、交付行动计划 Markdown、发布前值班 SOP Markdown 和外部控制失败/超时回滚 SOP Markdown，并验证控制执行证据、下载响应的 `Content-Type`、`Content-Disposition`、正文关键内容和不支持组合的标准错误。

真实服务下载检查（需先完成 `npm run build`）：

```bash
npm run verify:delivery-package:http
```

该脚本会启动本地生产服务并实际请求 `/api/delivery/package`，验证交付包 JSON、内部上线验收 Markdown、交付行动计划 Markdown、发布前值班 SOP Markdown、外部控制失败/超时回滚 SOP Markdown 和不支持组合错误在真实 HTTP 下载路径中的状态码、响应头和正文。

数据同步验收检查：

```bash
npm run verify:data-sync
```

该脚本会在本地内存态中模拟“导入高密机柜 CSV → 导入功率点表 CSV → 写入最新遥测 → 执行 `/api/dashboard/sync` 同源同步逻辑 → 校验告警、容量风险、总览指标与 3D 全息仿真模型”，用于确认页面数据同步链路没有断点。

部署健康检查：

```bash
npm run verify:health
```

该脚本会校验 `/api/health` 同源健康报告构建逻辑，确认服务状态、持久化模式、本地交付归档、外部控制 Adapter 配置、交付门禁和活动 S1 告警均可被负载均衡、CI/CD 或值班脚本读取。

控制网关检查：

```bash
npm run verify:control-gateway
```

该脚本会验证控制建议执行前置校验：非 `manager` 阻断、缺失票据/双人复核时阻断外部执行、现场适配器 payload 包含票据/复核/回滚计划、HMAC 签名与时间戳防重放、外部 Adapter 健康检查、成功/超时回执处理、`dry-run` 执行保留机柜功率和资产负载前后证据。

API 安全门禁：

```bash
npm run verify:api-security
```

该脚本会校验默认演示模式、`AIDC_AUTH_MODE=api-token` 缺少密钥阻断、缺失 token、错误 token、正确 token 放行、token 声明覆盖伪造角色请求头，以及操作台能保存并转发 API token，避免正式多用户环境继续依赖可伪造的角色请求头。

持久化模型检查：

```bash
npm run verify:persistence-schema
```

该脚本会检查 `prisma/schema.prisma` 是否覆盖站点、机房、机柜、资产、点表、遥测、告警、容量、工单、问题案例、控制建议、报告和审计日志，并校验核心外键关系已建模。

持久化运行门禁：

```bash
npm run verify:persistence-runtime
```

该脚本会校验默认内存、`AIDC_STATE_FILE` 快照文件、`AIDC_PERSISTENCE_MODE=prisma-postgres` 缺少 `DATABASE_URL`、以及 Prisma Client 可用性门禁，避免把未接入 PostgreSQL/Prisma 的环境误判为生产 ready。

运行态快照检查：

```bash
npm run verify:state-snapshot
```

该脚本会在独立进程设置 `AIDC_STATE_FILE`，执行审计写入和数据同步，确认状态快照文件可生成并可恢复审计、告警和容量结果。

发布包检查：

```bash
npm run verify:release-bundle
```

该脚本会在临时目录生成 GitHub 发布包，校验 tarball、发布清单、核心文件 SHA256 校验和与 `release.json`，避免 CI 只验证代码但没有可下载交付物。

项目质量制度检查：

```bash
npm run verify:project-quality
```

该脚本会校验 GitHub CI、发布包、质量文档、交付质量模型、大组件增长阈值和外部归档依赖边界，确保项目仍按内部试点交付质量线推进。

## 首版安全边界

- 控制建议必须审批后才能执行。
- 只有 `manager` 角色可以审批和执行。
- 默认演示环境使用 `demo-headers` 角色请求头；商业试点应启用 `AIDC_AUTH_MODE=api-token`、`AIDC_API_TOKEN` 和 `AIDC_TENANT_ID`，敏感 API 会拒绝未认证请求。
- 控制执行先经过控制网关；默认 `dry-run` 只修改模拟设备状态，不连接真实 BMS/DCIM。
- `CONTROL_GATEWAY_MODE=external-adapter` 未配置 `CONTROL_ADAPTER_ENDPOINT` 或 `CONTROL_ADAPTER_SECRET` 时会阻断执行；配置后所有外部请求会带 HMAC 签名、请求 ID 和时间戳，只接受现场 Adapter 明确成功回执，拒绝/失败/超时会阻断并要求回滚。
- 外部控制 Adapter 契约要求有效 `ticketId`、与执行人不同的 `secondApprover` 和 `rollbackPlan`。
- 所有审批与执行动作都会写入审计日志；交付包会单独汇总控制执行网关证据、票据、双人复核、安全状态和前后负载变化。
- 工单必须按 `open -> in_progress -> pending_review -> closed` 流转，证据齐套后才可提交复核或关闭。
- API 错误统一返回 `{ error, code, details }`，便于前端展示缺失证据、允许下一状态和权限问题。
- 审计查询与 CSV 导出已收敛为同一套过滤合约；非法角色、时间范围和分页参数会返回统一错误体。
- `/api/release/readiness` 暴露内部上线门禁结果，前端“交付就绪门禁”面板同步展示通过、关注和阻断项。
- `/api/health` 暴露部署级健康状态，状态为 `ok`、`degraded` 或 `fail`；仅 `fail` 返回 HTTP 503，便于上线探针区分阻断与可解释降级。
- `/api/dashboard/sync` 暴露页面级数据同步入口，避免告警规则、容量风险、总览指标和审计面板各自刷新导致状态漂移。
- `/api/infrastructure/topology` 暴露 125MW 基础设施拓扑，供页面拓扑面板和 3D 全息仿真复用。

## 后续接入点

- 将 `demo-headers` 升级为正式 OIDC/SSO/RBAC，并把 `AIDC_TENANT_ID` 从环境变量扩展为数据库级租户隔离。
- 将 `src/lib/store.ts` 的内存状态替换为 PostgreSQL/Prisma；当前已具备 `AIDC_PERSISTENCE_MODE=prisma-postgres` 发布门禁和 `OpsStateSnapshot` 过渡模型，但尚未把所有 API 读写改为 Prisma runtime。
- 将 `.release/` 产物进一步接入 GitHub Release 自动发布和版本号策略。
- 将 `/api/control/*` 的模拟执行器替换为经过安全网关的现场控制 Adapter。
- 将交付就绪门禁继续接入真实运行探针，避免只依赖页面内状态判断。

## 本地交付归档

`/api/archive/sync` 会把已生成报告纳入本地交付归档索引，并写入审计日志；归档结果随 GitHub 仓库和 CI 产物交付，不依赖外部知识库。

## 数据库

- `prisma/schema.prisma` 已覆盖 AIDC 运维核心对象和关键关系。
- 当前运行态支持通过 `AIDC_STATE_FILE` 写入单机 JSON 快照，避免演示/试点进程重启后丢失工单、审计和同步结果。
- 正式多用户试点前仍需接入 PostgreSQL/Prisma 运行时读写、迁移与备份策略。
