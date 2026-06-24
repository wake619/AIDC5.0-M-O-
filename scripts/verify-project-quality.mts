import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

interface QualityCheck {
  id: string;
  label: string;
  ok: boolean;
  evidence: string;
}

const checks: QualityCheck[] = [];

function check(id: string, label: string, ok: boolean, evidence: string) {
  checks.push({ id, label, ok, evidence });
}

function read(path: string) {
  return readFileSync(path, "utf8");
}

function lineCount(path: string) {
  return read(path).split(/\r?\n/).length;
}

function json<T>(path: string) {
  return JSON.parse(read(path)) as T;
}

const packageJson = json<{ scripts?: Record<string, string> }>("package.json");
const scripts = packageJson.scripts ?? {};
const verifyCi = scripts["verify:ci"] ?? "";
const workflow = read(".github/workflows/ci.yml");
const readme = read("README.md");
const qualityDocPath = "docs/PROJECT_QUALITY_REQUIREMENTS.md";
const opsConsoleLines = lineCount("src/components/ops-console.tsx");
const opsConsoleLineLimit = 500;
const opsConsoleEntrySource = read("src/components/ops-console.tsx");
const opsConsoleControllerPath = "src/components/ops-console/ops-console-controller.tsx";
const opsConsoleControllerLines = lineCount(opsConsoleControllerPath);
const opsConsoleControllerLineLimit = 500;
const opsConsoleSource = read(opsConsoleControllerPath);
const opsConsoleActionsSource = read("src/components/ops-console/use-ops-console-actions.ts");
const opsConsoleBehaviorSource = `${opsConsoleSource}\n${opsConsoleActionsSource}`;
const opsMainSectionsSource = read("src/components/ops-console/main-sections.tsx");
const opsConsoleTypesSource = read("src/components/ops-console/types.ts");
const deliveryWorkbenchPath = "src/components/ops-console/delivery-package-panel.tsx";
const deliveryWorkbenchSource = existsSync(deliveryWorkbenchPath) ? read(deliveryWorkbenchPath) : "";
const deliveryWorkbenchModelPath = "src/lib/delivery-workbench.ts";
const deliveryWorkbenchModelSource = existsSync(deliveryWorkbenchModelPath) ? read(deliveryWorkbenchModelPath) : "";
const managementProcessLinksPath = "src/lib/management-process-links.ts";
const managementProcessLinksSource = existsSync(managementProcessLinksPath) ? read(managementProcessLinksPath) : "";
const opsDeliveryScenariosPath = "src/lib/ops-delivery-scenarios.ts";
const opsDeliveryScenariosSource = existsSync(opsDeliveryScenariosPath) ? read(opsDeliveryScenariosPath) : "";
const opsDeliveryScenarioStripPath = "src/components/ops-delivery-scenario-strip.tsx";
const opsDeliveryScenarioStripSource = existsSync(opsDeliveryScenarioStripPath) ? read(opsDeliveryScenarioStripPath) : "";
const opsWorkspacePath = "src/lib/ops-workspace.ts";
const opsWorkspaceSource = existsSync(opsWorkspacePath) ? read(opsWorkspacePath) : "";
const opsContextBarPath = "src/components/ops-context-bar.tsx";
const opsContextBarSource = existsSync(opsContextBarPath) ? read(opsContextBarPath) : "";
const opsNavigationStatePath = "src/lib/ops-navigation-state.ts";
const opsNavigationStateSource = existsSync(opsNavigationStatePath) ? read(opsNavigationStatePath) : "";
const opsNavigationHookPath = "src/components/ops-console/use-ops-navigation-state.ts";
const opsNavigationHookSource = existsSync(opsNavigationHookPath) ? read(opsNavigationHookPath) : "";
const modularStylePaths = ["src/styles/base.css", "src/styles/app-shell.css", "src/styles/operations.css", "src/styles/governance.css", "src/styles/digital-twin.css"];
const globalStylesSource = [read("src/app/globals.css"), read("src/styles/legacy.css"), ...modularStylePaths.map((path) => read(path))].join("\n");
const knowledgeSystemPath = "src/lib/operations-knowledge-system.ts";
const knowledgeSystemSource = existsSync(knowledgeSystemPath) ? read(knowledgeSystemPath) : "";
const knowledgePanelPath = "src/components/operations-knowledge-panel.tsx";
const knowledgePanelSource = existsSync(knowledgePanelPath) ? read(knowledgePanelPath) : "";
const reportDownloadRoutePath = "src/app/api/reports/[id]/download/route.ts";
const reportDownloadRouteSource = existsSync(reportDownloadRoutePath) ? read(reportDownloadRoutePath) : "";
const reportsAuditPanelSource = read("src/components/ops-console/reports-audit-panels.tsx");
const apiSecurityPath = "src/lib/api-security.ts";
const apiSecuritySource = read(apiSecurityPath);
const storeSource = read("src/lib/store.ts");
const securedRoutePaths = [
  "src/app/api/alarms/[id]/ack/route.ts",
  "src/app/api/work-orders/route.ts",
  "src/app/api/work-orders/[id]/route.ts",
  "src/app/api/control/recommendations/route.ts",
  "src/app/api/control/[id]/approve/route.ts",
  "src/app/api/control/[id]/execute/route.ts",
  "src/app/api/reports/generate/route.ts",
  "src/app/api/reports/[id]/download/route.ts",
  "src/app/api/archive/sync/route.ts",
  "src/app/api/audit/route.ts",
  "src/app/api/audit/export/route.ts",
  "src/app/api/import/assets/route.ts",
  "src/app/api/import/points/route.ts"
];
const securedRouteSources = securedRoutePaths.map((path) => read(path));
const securedReadRoutePaths = [
  "src/app/api/dashboard/overview/route.ts",
  "src/app/api/alarms/route.ts",
  "src/app/api/telemetry/trends/route.ts",
  "src/app/api/infrastructure/topology/route.ts",
  "src/app/api/release/readiness/route.ts",
  "src/app/api/session/route.ts"
];
const securedReadRouteSources = securedReadRoutePaths.map((path) => read(path));

const requiredVerifyCiSteps = [
  "npm run lint",
  "npm run typecheck",
  "npm run test",
  "npm run verify:dependencies",
  "npm run verify:api-security",
  "npm run verify:health",
  "npm run verify:delivery",
  "npm run verify:delivery-package",
  "npm run verify:persistence-schema",
  "npm run verify:persistence-runtime",
  "npm run verify:state-snapshot",
  "npm run verify:release-bundle",
  "npm run build",
  "npm run verify:frontend-budget",
  "npm run test:e2e"
];

check(
  "metric-trust-model",
  "管理指标可信度、口径和演示声明进入报告与交付包",
  existsSync("src/lib/operational-metric.ts") &&
    existsSync("src/lib/metric-trust.ts") &&
    read("src/lib/operational-metric.ts").includes("MetricQuality") &&
    read("src/lib/metric-trust.ts").includes("buildMetricTrustSummary") &&
    read("src/lib/reports.ts").includes("指标可信度与演示数据声明") &&
    read("src/lib/delivery-package.ts").includes('id: "metric-trust"'),
  "OperationalMetric + metric trust summary + report + delivery artifact"
);

check(
  "safe-tabular-import",
  "表格导入使用 ExcelJS 并执行文件与内容安全限制",
  read("package.json").includes('"exceljs"') &&
    !read("package.json").includes('"xlsx"') &&
    read("src/lib/importers.ts").includes("maxFileBytes: 5 * 1024 * 1024") &&
    read("src/lib/importers.ts").includes("maxRows: 5000") &&
    read("src/lib/importers.ts").includes("maxColumns: 50") &&
    read("src/lib/importers.ts").includes("IMPORT_FORMULA_NOT_ALLOWED") &&
    !reportsAuditPanelSource.includes(".xls\""),
  "ExcelJS + CSV/.xlsx only + 5MiB/5000 rows/50 columns + formula rejection"
);

check(
  "quality-script-registered",
  "项目质量门禁脚本已注册",
  Boolean(scripts["verify:project-quality"]) && verifyCi.includes("npm run verify:project-quality"),
  `verify:project-quality=${scripts["verify:project-quality"] ? "present" : "missing"}, verify:ci=${verifyCi.includes("npm run verify:project-quality") ? "linked" : "unlinked"}`
);

check(
  "verify-ci-complete",
  "verify:ci 覆盖基础质量门禁",
  requiredVerifyCiSteps.every((step) => verifyCi.includes(step)),
  requiredVerifyCiSteps.filter((step) => verifyCi.includes(step)).join(", ")
);

check(
  "github-ci-release-artifact",
  "GitHub CI 固化发布包产物",
  workflow.includes("npm run verify:ci") &&
    workflow.includes("npm run release:bundle") &&
    workflow.includes("actions/upload-artifact@v4") &&
    workflow.includes("if-no-files-found: error"),
  ".github/workflows/ci.yml"
);

check(
  "quality-documentation",
  "项目质量要求文档存在并被 README 引用",
  existsSync(qualityDocPath) &&
    readme.includes("docs/PROJECT_QUALITY_REQUIREMENTS.md"),
  qualityDocPath
);

check(
  "delivery-quality-model",
  "交付质量评分模型存在",
  existsSync("src/lib/delivery-quality.ts") &&
    read("src/lib/delivery-quality.ts").includes("buildDeliveryQualityAssessment") &&
    existsSync("src/lib/delivery-action-plan.ts") &&
    read("src/lib/delivery-action-plan.ts").includes("buildDeliveryActionPlan") &&
    read("src/components/ops-quality-strips.tsx").includes("delivery-quality-strip") &&
    deliveryWorkbenchSource.includes("delivery-action-plan") &&
    read("src/lib/reports.ts").includes("交付质量加速器") &&
    read("src/lib/reports.ts").includes("renderDeliveryActionPlanMarkdown"),
  "delivery-quality model + delivery-action-plan + UI + report"
);

check(
  "delivery-workbench-interactions",
  "交付工作台支持点击钻取详情",
  existsSync(deliveryWorkbenchPath) &&
    existsSync(deliveryWorkbenchModelPath) &&
    deliveryWorkbenchSource.includes("buildDeliveryDetails") &&
    !deliveryWorkbenchSource.includes("function artifactTargetSection") &&
    deliveryWorkbenchModelSource.includes("export function buildDeliveryDetails") &&
    deliveryWorkbenchSource.includes("useState") &&
    deliveryWorkbenchSource.includes("DeliveryDetailPanel") &&
    deliveryWorkbenchSource.includes("aria-pressed") &&
    deliveryWorkbenchSource.includes("onClick={() => setSelectedDetailId") &&
    deliveryWorkbenchModelSource.includes("targetSection") &&
    deliveryWorkbenchSource.includes("onSectionSelect(detail.targetSection)") &&
    globalStylesSource.includes("delivery-workbench-grid") &&
    globalStylesSource.includes("delivery-detail-actions") &&
    read("src/components/ops-console/reports-audit-panels.tsx").includes("DeliveryPackagePanel"),
  "delivery package panel extracted + pure detail model + selectable details + target section navigation + responsive styles"
);

check(
  "report-download-artifact",
  "生成报告支持受控 Markdown 下载",
  existsSync(reportDownloadRoutePath) &&
    reportDownloadRouteSource.includes("resolveApiRequestContext") &&
    reportDownloadRouteSource.includes("requireRole") &&
    reportDownloadRouteSource.includes("renderReportMarkdown") &&
    reportDownloadRouteSource.includes("report.download") &&
    opsConsoleTypesSource.includes("exportReportMarkdown") &&
    read("src/components/ops-console/reports-audit-panels.tsx").includes("onExportReportMarkdown"),
  "report download route + UI handler + audit action"
);

check(
  "api-auth-audit-context",
  "认证、角色与审计证据统一收敛到请求上下文",
  apiSecuritySource.includes("export interface ApiRequestContext") &&
    apiSecuritySource.includes("export function resolveApiRequestContext") &&
    apiSecuritySource.includes("export function requireRole") &&
    apiSecuritySource.includes("export function requireWriteAccess") &&
    apiSecuritySource.includes('Response.json({ error, code, details }') &&
    storeSource.includes("export function auditFromContext") &&
    ["requestId", "tenantId", "tokenId", "authMode", "sourceIp"].every((field) => storeSource.includes(field)) &&
    securedRouteSources.every((source) => source.includes("resolveApiRequestContext")) &&
    securedRouteSources.every((source) => !source.includes("actorFromRequest") && !source.includes("roleFromRequest")) &&
    read("src/app/api/audit/export/route.ts").includes('"requestId", "tenantId", "tokenId", "authMode"') &&
    read("src/lib/health-readiness.ts").includes("requestContext=${apiSecurity.requestContext}") &&
    read("src/lib/health-readiness.ts").includes("auditContext=${apiSecurity.auditContext}"),
  "ApiRequestContext + role guards + context audit + traceable audit CSV + health capability evidence"
);

check(
  "audit-trace-delivery-ui",
  "审计交付界面支持租户与请求追踪钻取",
  opsConsoleTypesSource.includes("requestId: string") &&
    opsConsoleTypesSource.includes("tenantId: string") &&
    opsConsoleBehaviorSource.includes('params.set("requestId", auditFilters.requestId.trim())') &&
    opsConsoleBehaviorSource.includes('params.set("tenantId", auditFilters.tenantId.trim())') &&
    opsConsoleBehaviorSource.includes('"x-request-id": globalThis.crypto?.randomUUID?.()') &&
    reportsAuditPanelSource.includes("Trace / 追踪上下文") &&
    reportsAuditPanelSource.includes("AuditTrace") &&
    reportsAuditPanelSource.includes("businessAuditDetail") &&
    reportsAuditPanelSource.includes("按 Request ID 筛选") &&
    reportsAuditPanelSource.includes("按租户筛选") &&
    globalStylesSource.includes(".audit-trace-cell") &&
    globalStylesSource.includes(".audit-filter-grid"),
  "request/tenant filters + per-request trace id + structured context column + responsive filter layout"
);

check(
  "secure-read-and-role-ui",
  "生产读取、Viewer 刷新和有效 Token 角色保持一致",
  read("src/app/page.tsx").includes("getPublicDashboardOverview") &&
    securedReadRouteSources.every((source) => source.includes("resolveApiRequestContext")) &&
    securedReadRouteSources.every((source) => source.includes("requireReadAccess")) &&
    read("src/app/api/dashboard/sync/route.ts").includes("readDashboardData") &&
    opsConsoleBehaviorSource.includes('requestJson<import("./types").ApiSessionPayload>("/api/session"') &&
    opsConsoleBehaviorSource.includes('method: nextSession.role === "viewer" ? "GET" : "POST"') &&
    opsConsoleBehaviorSource.includes("setRole(nextSession.role)") &&
    read("src/components/ops-console/connection-drawer.tsx").includes("roleLocked") &&
    read("src/components/ops-console/alarms-control-panels.tsx").includes("当前有效身份不是 manager"),
  "secure SSR bootstrap + authenticated read routes + read-only viewer refresh + token-derived role UI"
);

check(
  "runtime-ui-hardening",
  "运行态 Hydration、3D 时钟和导入校验已加固",
  opsConsoleSource.includes("useState(0)") &&
    opsConsoleSource.includes('currentTimeMs === 0 ? "--"') &&
    !read("src/components/holographic-simulation.tsx").includes("new THREE.Clock") &&
    read("src/components/holographic-simulation.tsx").includes("cancelAnimationFrame") &&
    read("src/lib/import-normalizers.ts").includes("ImportValidationError") &&
    read("src/lib/import-normalizers.ts").includes("assertUniqueIds") &&
    read("src/app/api/import/points/route.ts").includes("IMPORT_REFERENCE_CONFLICT") &&
    read("src/app/api/import/assets/route.ts").includes("IMPORT_REFERENCE_CONFLICT"),
  "deterministic initial clock + requestAnimationFrame timing + duplicate/threshold/reference import validation"
);

const processPanelPaths = [
  "src/components/capacity-management-panel.tsx",
  "src/components/energy-efficiency-panel.tsx",
  "src/components/risk-management-panel.tsx",
  "src/components/event-management-panel.tsx",
  "src/components/change-management-panel.tsx",
  "src/components/ppm-maintenance-panel.tsx"
];
const processPanelSources = processPanelPaths.map((path) => read(path));

check(
  "management-process-links",
  "管理体系流程与功能页面跳转关联统一建模",
  existsSync(managementProcessLinksPath) &&
    managementProcessLinksSource.includes("managementProcessLinkMatrix") &&
    managementProcessLinksSource.includes("getManagementProcessLink") &&
    managementProcessLinksSource.includes("listManagementProcessLinks") &&
    ["capacity", "energy", "risk", "event", "change", "ppm"].every((module) => managementProcessLinksSource.includes(`${module}:`)) &&
    ["alarms", "capacity-management", "control", "monitoring", "reports", "workorders"].every((section) => managementProcessLinksSource.includes(`targetSection: "${section}"`)) &&
    processPanelSources.every((source) => source.includes("getManagementProcessLink") && source.includes("management-process-link") && source.includes("onSectionSelect(processLink.targetSection)")) &&
    opsMainSectionsSource.includes("onSectionSelect={handlers.selectSection}") &&
    globalStylesSource.includes(".management-process-link"),
  "shared process link model + six management panels + main section handler + visual linkage chip"
);

const knowledgeTopicCount = (knowledgeSystemSource.match(/\n  topic\(/g) ?? []).length;
const generatedKnowledgeAssetPaths = readdirSync("public/datacenter-training-images")
  .filter((fileName) => /^\d{2}-.*\.webp$/.test(fileName))
  .map((fileName) => join("public/datacenter-training-images", fileName));
const knowledgeGeneratedAssetCount = generatedKnowledgeAssetPaths.filter((path) => existsSync(path)).length;

check(
  "operations-knowledge-system",
  "运维知识体系图谱页面和 50 张 AI 图谱资产已接入",
  existsSync(knowledgeSystemPath) &&
    existsSync(knowledgePanelPath) &&
    knowledgeTopicCount === 50 &&
    knowledgeSystemSource.includes("buildKnowledgeSystemSummary") &&
    knowledgeSystemSource.includes("KnowledgeTopic") &&
    knowledgePanelSource.includes("knowledgeTopics") &&
    knowledgePanelSource.includes("onSectionSelect(sectionId)") &&
    knowledgePanelSource.includes("下载图谱") &&
    knowledgePanelSource.includes("复制提示词") &&
    opsMainSectionsSource.includes("OperationsKnowledgePanel") &&
    read("src/lib/ops-navigation.ts").includes("#knowledge") &&
    read("src/components/ops-sidebar.tsx").includes("sectionId: \"knowledge\"") &&
    globalStylesSource.includes(".operations-knowledge-panel") &&
    knowledgeGeneratedAssetCount === 50,
  `topics=${knowledgeTopicCount}, trainingAssets=${knowledgeGeneratedAssetCount}/50, search/download/linkage=enabled`
);

check(
  "ops-console-growth-guard",
  "操作台大组件增长受控",
  opsConsoleLines <= opsConsoleLineLimit && opsConsoleControllerLines <= opsConsoleControllerLineLimit,
  `src/components/ops-console.tsx lines=${opsConsoleLines}, limit=${opsConsoleLineLimit}; ${opsConsoleControllerPath} lines=${opsConsoleControllerLines}, limit=${opsConsoleControllerLineLimit}`
);

check(
  "ops-console-view-contract",
  "操作台展示层接口按 viewModel 和 handlers 收敛",
  opsConsoleSource.includes("const viewModel: OpsConsoleViewModel") &&
    opsConsoleSource.includes("const handlers: OpsActionHandlers") &&
    opsMainSectionsSource.includes("viewModel: OpsConsoleViewModel") &&
    opsMainSectionsSource.includes("handlers: OpsActionHandlers") &&
    opsConsoleTypesSource.includes("export interface OpsConsoleViewModel") &&
    opsConsoleTypesSource.includes("export interface OpsActionHandlers"),
  "OpsConsoleViewModel + OpsActionHandlers + grouped main section props"
);

check(
  "ops-api-client-and-runtime-errors",
  "统一 API 客户端、竞态保护和模块错误边界已接入",
  read("src/components/ops-console/ops-console-api.ts").includes("export class OpsApiClient") &&
    read("src/components/ops-console/ops-console-api.ts").includes("uploadTabularFile") &&
    opsConsoleSource.includes("refreshAbortRef") &&
    opsConsoleSource.includes("refreshSequenceRef") &&
    opsConsoleSource.includes("trendAbortRef") &&
    opsMainSectionsSource.includes("ModuleErrorBoundary") &&
    existsSync("src/app/error.tsx") &&
    existsSync("src/app/loading.tsx") &&
    opsConsoleEntrySource.includes("OpsConsoleController"),
  "OpsApiClient + abort/sequence protection + app/module error states"
);

check(
  "ops-workspace-focus-mode",
  "操作台按单活动模块聚焦渲染",
    existsSync(opsWorkspacePath) &&
    existsSync(opsContextBarPath) &&
    existsSync(opsNavigationStatePath) &&
    existsSync(opsNavigationHookPath) &&
    opsWorkspaceSource.includes("opsWorkspaces") &&
    opsWorkspaceSource.includes("findWorkspaceBySection") &&
    opsContextBarSource.includes("getWorkspaceNavigationSections(activeWorkspace)") &&
    opsContextBarSource.includes("opsDeliveryScenarios.map") &&
    opsNavigationStateSource.includes("parseOpsNavigationState") &&
    opsNavigationStateSource.includes("normalizeOpsNavigationState") &&
    opsNavigationStateSource.includes("buildOpsNavigationUrl") &&
    opsNavigationHookSource.includes("popstate") &&
    opsNavigationHookSource.includes("pushState") &&
    opsConsoleSource.includes("<OpsContextBar") &&
    opsMainSectionsSource.includes("switch (activeSection)") &&
    opsMainSectionsSource.includes("data-active-section={activeSection}") &&
    !opsMainSectionsSource.includes("workspaceContainsSection(activeWorkspace"),
  "URL state + compact context navigation + exactly one active module"
);

check(
  "focused-operations-layout",
  "首屏采用紧凑任务导航并支持按需展开",
  opsConsoleSource.includes("sidebarCollapsed") &&
    opsConsoleSource.includes("contextExpanded") &&
    opsConsoleSource.includes("connectionDrawerOpen") &&
    opsConsoleSource.includes("<ConnectionDrawer") &&
    !opsConsoleSource.includes("<OpsSectionJumpbar") &&
    opsContextBarSource.includes("aria-expanded={expanded}") &&
    globalStylesSource.includes(".shell.sidebar-collapsed") &&
    modularStylePaths.every((path) => existsSync(path) && lineCount(path) <= 2500) &&
    read("src/styles/app-shell.css").includes(".connection-drawer") &&
    read("src/styles/operations.css").includes(".ops-module-loading"),
  "collapsed sidebar + compact context bar + connection drawer + modular responsive styles"
);

check(
  "ops-delivery-scenario-flow",
  "界面按交付场景提供角色化入口",
  existsSync(opsDeliveryScenariosPath) &&
    existsSync(opsDeliveryScenarioStripPath) &&
    opsDeliveryScenariosSource.includes("opsDeliveryScenarios") &&
    opsDeliveryScenariosSource.includes("executive-briefing") &&
    opsDeliveryScenariosSource.includes("shift-response") &&
    opsDeliveryScenariosSource.includes("governance-review") &&
    opsDeliveryScenariosSource.includes("acceptance-handoff") &&
    opsDeliveryScenariosSource.includes("scenarioIncludesSection") &&
    opsDeliveryScenarioStripSource.includes("Scenario Flow") &&
    opsDeliveryScenarioStripSource.includes("onSectionSelect(step.sectionId, scenario.id)") &&
    opsDeliveryScenarioStripSource.includes("findWorkspaceBySection(step.sectionId)") &&
    opsConsoleSource.includes("activeScenario") &&
    opsConsoleSource.includes("selectDeliveryScenario") &&
    opsConsoleSource.includes("scenario: scenarioId ?? activeScenario") &&
    globalStylesSource.includes(".ops-delivery-scenario-strip"),
  "scenario model + role/task strip + section outcomes + console integration"
);

const searchableFiles = [
  "package.json",
  "prisma/schema.prisma",
  ...["src", "scripts", "tests"].flatMap((dir) => collectFiles(dir))
].filter((path) => path !== "scripts/verify-project-quality.mts");
const notionHits = searchableFiles.filter((path) => /notion/i.test(read(path)));

check(
  "notion-not-reintroduced",
  "不重新引入 Notion 归档运行依赖",
  notionHits.length === 0,
  notionHits.length ? notionHits.join(", ") : "no Notion references in runtime/test/release sources"
);

const result = {
  ok: checks.every((item) => item.ok),
  generatedAt: new Date().toISOString(),
  checks
};

console.log(JSON.stringify(result, null, 2));
if (!result.ok) process.exit(1);

function collectFiles(root: string): string[] {
  if (!existsSync(root)) return [];
  const entries = readDir(root);
  return entries.flatMap((entry) => {
    if (entry.isDirectory()) return collectFiles(join(root, entry.name));
    if (!/\.(ts|tsx|mts|json|md|yml|yaml|prisma)$/.test(entry.name)) return [];
    return [join(root, entry.name)];
  });
}

function readDir(path: string) {
  return readdirSync(path, { withFileTypes: true });
}
