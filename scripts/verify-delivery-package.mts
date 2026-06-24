import { deliveryPackageQuerySchema } from "../src/lib/api-contracts.ts";
import { buildDeliveryArtifacts } from "../src/lib/delivery-artifacts.ts";
import { createDeliveryPackageResponse } from "../src/lib/delivery-package-response.ts";
import type { AuditLog, DashboardOverview, Report, WorkOrder } from "../src/lib/types.ts";

interface DeliveryPackageCheck {
  id: string;
  label: string;
  ok: boolean;
  evidence: string;
}

const generatedAt = new Date("2026-06-03T02:00:00.000Z");
const checks: DeliveryPackageCheck[] = [];

function check(id: string, label: string, ok: boolean, evidence: string) {
  checks.push({ id, label, ok, evidence });
}

const workOrder: WorkOrder = {
  id: "wo-package-001",
  title: "交付包验证工单",
  domain: "PWR",
  severity: "P0",
  status: "closed",
  assignee: "运维负责人",
  createdAt: "2026-06-03T00:00:00.000Z",
  dueAt: "2026-06-03T04:00:00.000Z",
  closeCondition: "证据齐套后关闭。",
  evidenceRequired: ["容量台账", "现场复核记录"],
  evidenceSubmitted: ["容量台账", "现场复核记录"],
  closedAt: "2026-06-03T01:00:00.000Z"
};

const overview: DashboardOverview = {
  site: {
    id: "site-125mw",
    name: "AIDC 125MW 高密智算园区",
    location: "East China",
    pueTarget: 1.15,
    itCapacityMw: 125
  },
  metrics: {
    pue: 1.16,
    itLoadMw: 91.2,
    activeAlarms: 1,
    openWorkOrders: 0,
    p0Risks: 0,
    pendingRecommendations: 0
  },
  inventory: {
    dataCenters: 1,
    rooms: 1,
    racks: 1,
    assets: 1,
    points: 1
  },
  capacities: [],
  alarms: [],
  workOrders: [workOrder],
  recommendations: [],
  problemCases: []
};

const report: Report = {
  id: "report-package-001",
  type: "risk",
  title: "AIDC 风险报告",
  createdAt: "2026-06-03T01:10:00.000Z",
  summary: "交付物验证报告。",
  sections: [],
  archiveSyncStatus: "synced",
  archiveUrl: "/api/delivery/package?format=json&sourceReportId=report-package-001"
};

const auditLogs: AuditLog[] = [
  {
    id: "audit-package-001",
    actor: "交付验证脚本",
    role: "manager",
    action: "work_order.close",
    targetId: workOrder.id,
    createdAt: "2026-06-03T01:05:00.000Z",
    detail: {}
  },
  {
    id: "audit-package-002",
    actor: "交付验证脚本",
    role: "manager",
    action: "control.recommendation.execute",
    targetId: "rec-package-001",
    createdAt: "2026-06-03T01:06:00.000Z",
    detail: {
      gateway: "dry-run",
      result: "dry-run 控制网关执行完成。",
      evidence: {
        role: "manager",
        actor: "交付验证脚本",
        recommendationStatus: "executed",
        targetAssetId: "rack-a-01-server",
        rackId: "rack-a-01",
        rackPowerBeforeKw: 262,
        rackPowerAfterKw: 244,
        assetLoadBeforeKw: 262,
        assetLoadAfterKw: 244,
        ticketId: "TKT-20260603-001",
        secondApprover: "安全复核人",
        safetyStatus: "pass",
        safetyFindings: [],
        rollbackPlan: "恢复任务调度。"
      }
    }
  }
];

const artifacts = buildDeliveryArtifacts({
  overview,
  releaseReadiness: {
    summary: { status: "pass", pass: 7, warn: 0, fail: 0, generatedAt: "2026-06-03T01:00:00.000Z" },
    gates: []
  },
  latestReport: report,
  auditLogs,
  lastSyncedAt: "2026-06-03T01:30:00.000Z",
  computeModuleCount: 5,
  generatedAt
});

const manifestQuery = deliveryPackageQuerySchema.parse({ artifact: "manifest", format: "json" });
const acceptanceQuery = deliveryPackageQuerySchema.parse({ artifact: "acceptance", format: "markdown" });
const actionPlanQuery = deliveryPackageQuerySchema.parse({ artifact: "action-plan", format: "markdown" });
const sopQuery = deliveryPackageQuerySchema.parse({ artifact: "sop", format: "markdown" });
const rollbackSopQuery = deliveryPackageQuerySchema.parse({ artifact: "rollback-sop", format: "markdown" });
const invalidManifestMarkdown = deliveryPackageQuerySchema.safeParse({ artifact: "manifest", format: "markdown" });
const manifestResponse = createDeliveryPackageResponse(artifacts, manifestQuery);
const acceptanceResponse = createDeliveryPackageResponse(artifacts, acceptanceQuery);
const actionPlanResponse = createDeliveryPackageResponse(artifacts, actionPlanQuery);
const sopResponse = createDeliveryPackageResponse(artifacts, sopQuery);
const rollbackSopResponse = createDeliveryPackageResponse(artifacts, rollbackSopQuery);
const invalidResponse = createDeliveryPackageResponse(artifacts, deliveryPackageQuerySchema.parse({ artifact: "manifest", format: "markdown" }));

const manifestBody = await manifestResponse.json() as { manifest?: { packageId?: string } };
const acceptanceBody = await acceptanceResponse.text();
const actionPlanBody = await actionPlanResponse.text();
const sopBody = await sopResponse.text();
const rollbackSopBody = await rollbackSopResponse.text();
const invalidBody = await invalidResponse.json() as { code?: string };

check(
  "manifest-json",
  "交付包 JSON 可生成",
  manifestQuery.artifact === "manifest" && artifacts.manifest.summary.missing === 0 && artifacts.manifest.artifacts.length >= 8,
  `${artifacts.manifest.packageId} ready=${artifacts.manifest.summary.ready}, attention=${artifacts.manifest.summary.attention}, missing=${artifacts.manifest.summary.missing}`
);
check(
  "control-execution-evidence",
  "控制执行证据进入交付包",
  artifacts.manifest.artifacts.some((artifact) => artifact.id === "control-execution-evidence" && artifact.status === "ready" && artifact.evidence.includes("gatewayEvidence=1")),
  artifacts.manifest.artifacts.find((artifact) => artifact.id === "control-execution-evidence")?.evidence ?? "missing"
);
check(
  "acceptance-markdown",
  "验收清单 Markdown 可生成",
  acceptanceQuery.format === "markdown" && artifacts.markdown.acceptance.includes("内部上线验收清单") && artifacts.markdown.acceptance.includes("[x]"),
  artifacts.acceptanceChecklist.checklistId
);
check(
  "action-plan-markdown",
  "交付行动计划 Markdown 可生成",
  actionPlanQuery.artifact === "action-plan" &&
    artifacts.markdown.actionPlan.includes("AIDC 交付行动计划") &&
    artifacts.actionPlan.items.every((item) => item.owner.includes("/") && item.dueAt.includes("2026-06")),
  `${artifacts.manifest.packageId}-action-plan`
);
check(
  "sop-markdown",
  "值班 SOP Markdown 可生成",
  sopQuery.artifact === "sop" && artifacts.markdown.sop.includes("Operations SOP") && artifacts.markdown.sop.includes("T-60min 到 T+24h"),
  artifacts.operationsSop.sopId
);
check(
  "rollback-sop-markdown",
  "外部控制回滚 SOP Markdown 可生成",
  rollbackSopQuery.artifact === "rollback-sop" &&
    artifacts.markdown.rollbackSop.includes("外部控制失败/超时回滚 SOP") &&
    artifacts.markdown.rollbackSop.includes("冻结控制窗口"),
  artifacts.controlRollbackSop.sopId
);
check(
  "invalid-contract",
  "非法 Markdown 交付物组合可被识别",
  invalidManifestMarkdown.success && invalidManifestMarkdown.data.artifact === "manifest" && invalidManifestMarkdown.data.format === "markdown",
  "路由层应返回 UNSUPPORTED_DELIVERY_FORMAT"
);
check(
  "manifest-http-response",
  "交付包 JSON 下载响应头正确",
  manifestResponse.status === 200 &&
    manifestResponse.headers.get("content-type")?.includes("application/json") === true &&
    manifestResponse.headers.get("content-disposition")?.includes(`${artifacts.manifest.packageId}.json`) === true &&
    manifestBody.manifest?.packageId === artifacts.manifest.packageId,
  manifestResponse.headers.get("content-disposition") ?? "missing"
);
check(
  "acceptance-http-response",
  "验收清单 Markdown 下载响应头正确",
  acceptanceResponse.status === 200 &&
    acceptanceResponse.headers.get("content-type")?.includes("text/markdown") === true &&
    acceptanceResponse.headers.get("content-disposition")?.includes(`${artifacts.acceptanceChecklist.checklistId}.md`) === true &&
    acceptanceBody.includes("内部上线验收清单"),
  acceptanceResponse.headers.get("content-disposition") ?? "missing"
);
check(
  "action-plan-http-response",
  "交付行动计划 Markdown 下载响应头正确",
  actionPlanResponse.status === 200 &&
    actionPlanResponse.headers.get("content-type")?.includes("text/markdown") === true &&
    actionPlanResponse.headers.get("content-disposition")?.includes(`${artifacts.manifest.packageId}-action-plan.md`) === true &&
    actionPlanBody.includes("AIDC 交付行动计划"),
  actionPlanResponse.headers.get("content-disposition") ?? "missing"
);
check(
  "sop-http-response",
  "值班 SOP Markdown 下载响应头正确",
  sopResponse.status === 200 &&
    sopResponse.headers.get("content-type")?.includes("text/markdown") === true &&
    sopResponse.headers.get("content-disposition")?.includes(`${artifacts.operationsSop.sopId}.md`) === true &&
    sopBody.includes("Operations SOP"),
  sopResponse.headers.get("content-disposition") ?? "missing"
);
check(
  "rollback-sop-http-response",
  "外部控制回滚 SOP Markdown 下载响应头正确",
  rollbackSopResponse.status === 200 &&
    rollbackSopResponse.headers.get("content-type")?.includes("text/markdown") === true &&
    rollbackSopResponse.headers.get("content-disposition")?.includes(`${artifacts.controlRollbackSop.sopId}.md`) === true &&
    rollbackSopBody.includes("外部控制失败/超时回滚 SOP"),
  rollbackSopResponse.headers.get("content-disposition") ?? "missing"
);
check(
  "unsupported-http-response",
  "不支持的 Markdown 组合返回标准错误",
  invalidResponse.status === 400 && invalidBody.code === "UNSUPPORTED_DELIVERY_FORMAT",
  `status=${invalidResponse.status}, code=${invalidBody.code ?? "missing"}`
);

const result = {
  ok: checks.every((item) => item.ok),
  generatedAt: new Date().toISOString(),
  endpoint: "/api/delivery/package",
  supportedArtifacts: ["manifest:json", "acceptance:markdown", "action-plan:markdown", "sop:markdown", "rollback-sop:markdown"],
  checks
};

console.log(JSON.stringify(result, null, 2));
if (!result.ok) process.exit(1);
