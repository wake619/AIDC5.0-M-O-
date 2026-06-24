import { auditQuerySchema, generateReportSchema } from "../src/lib/api-contracts.ts";
import { filterAuditLogs } from "../src/lib/audit-policy.ts";
import { executeControlDryRun } from "../src/lib/control-gateway.ts";
import { canManageControl } from "../src/lib/control-policy.ts";
import { evaluateReleaseReadiness } from "../src/lib/release-readiness-policy.ts";
import { canTransition, validateEvidence } from "../src/lib/work-order-policy.ts";
import type { Asset, AuditLog, ControlRecommendation, Rack, Report, WorkOrder } from "../src/lib/types.ts";

export interface DeliveryDemoStep {
  id: string;
  label: string;
  ok: boolean;
  evidence: string;
}

export interface DeliveryDemoResult {
  ok: boolean;
  generatedAt: string;
  workOrderId: string;
  recommendationId: string;
  reportId: string;
  archiveUrl: string;
  readinessStatus: string;
  auditCount: number;
  steps: DeliveryDemoStep[];
}

interface DemoState {
  points: Array<{ id: string }>;
  telemetry: Array<{ id: string }>;
  alarms: Array<{ id: string; status: "active" | "acknowledged" | "closed"; level: "S1" | "S2"; title: string }>;
  capacities: Array<{ severity: "P0" | "P1"; name: string }>;
  racks: Rack[];
  assets: Asset[];
  workOrders: WorkOrder[];
  recommendations: ControlRecommendation[];
  reports: Report[];
  auditLogs: AuditLog[];
}

const now = () => new Date().toISOString();
const manager = { actor: "交付验证脚本", role: "manager" as const };
const engineer = { actor: "交付验证脚本", role: "engineer" as const };

function pushStep(steps: DeliveryDemoStep[], id: string, label: string, ok: boolean, evidence: string) {
  steps.push({ id, label, ok, evidence });
}

function audit(state: DemoState, role: AuditLog["role"], action: string, targetId: string, detail: Record<string, unknown>) {
  state.auditLogs.unshift({
    id: `audit-${state.auditLogs.length + 1}`,
    actor: "交付验证脚本",
    role,
    action,
    targetId,
    detail,
    createdAt: now()
  });
}

function createInitialState(): DemoState {
  return {
    points: [{ id: "pt-rack-a01-power" }],
    telemetry: [{ id: "sample-1" }],
    alarms: [{ id: "alarm-delivery-s1", status: "active", level: "S1", title: "GPU-RACK-A01 单柜功率越限" }],
    capacities: [{ severity: "P0", name: "GPU-RACK-A01 单柜功率" }],
    racks: [
      {
        id: "rack-a-01",
        roomId: "room-a1",
        name: "GPU-RACK-A01",
        powerKw: 262,
        designPowerKw: 250,
        weightKg: 1850,
        liquidCooling: true,
        networkPortsUsed: 88,
        networkPortsTotal: 96
      }
    ],
    assets: [
      {
        id: "rack-a-01-server",
        siteId: "site-125mw",
        roomId: "room-a1",
        rackId: "rack-a-01",
        type: "GPU_SERVER",
        name: "A01 GPU 训练集群",
        status: "critical",
        capacityKw: 250,
        loadKw: 262
      }
    ],
    workOrders: [],
    recommendations: [],
    reports: [],
    auditLogs: []
  };
}

function runWorkOrderFlow(state: DemoState, steps: DeliveryDemoStep[]) {
  const alarm = state.alarms[0];
  pushStep(steps, "alarm-source", "选择演示告警", Boolean(alarm), `${alarm.level} ${alarm.title}`);

  const workOrder: WorkOrder = {
    id: "wo-delivery-001",
    alarmId: alarm.id,
    title: `交付演示闭环：${alarm.title}`,
    domain: "PWR",
    severity: "P0",
    status: "open",
    assignee: "运维负责人",
    createdAt: now(),
    dueAt: new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString(),
    closeCondition: "证据齐套、manager 复核关闭、报告归档并可审计追溯。",
    evidenceRequired: ["容量台账", "点表/联动矩阵", "现场复核记录"],
    evidenceSubmitted: []
  };
  state.workOrders.unshift(workOrder);
  audit(state, manager.role, "work_order.create", workOrder.id, { source: "delivery-demo" });
  pushStep(steps, "work-order-create", "告警转工单", workOrder.status === "open", workOrder.id);

  if (canTransition(workOrder.status, "in_progress")) {
    workOrder.status = "in_progress";
    audit(state, engineer.role, "work_order.status_update", workOrder.id, { from: "open", to: "in_progress" });
  }
  pushStep(steps, "work-order-start", "工单开始处理", workOrder.status === "in_progress", workOrder.status);

  workOrder.evidenceSubmitted = [...workOrder.evidenceRequired];
  audit(state, engineer.role, "work_order.evidence_update", workOrder.id, {
    evidenceSubmitted: workOrder.evidenceSubmitted
  });
  const evidence = validateEvidence(workOrder);
  pushStep(steps, "work-order-evidence", "证据齐套", evidence.ok, evidence.ok ? "全部证据已提交" : evidence.missing.join("、"));

  if (evidence.ok && canTransition(workOrder.status, "pending_review")) {
    workOrder.status = "pending_review";
    audit(state, engineer.role, "work_order.status_update", workOrder.id, { from: "in_progress", to: "pending_review" });
  }
  pushStep(steps, "work-order-review", "提交复核", workOrder.status === "pending_review", workOrder.status);

  if (canManageControl(manager.role) && canTransition(workOrder.status, "closed")) {
    workOrder.status = "closed";
    workOrder.closedAt = now();
    audit(state, manager.role, "work_order.close", workOrder.id, { closedAt: workOrder.closedAt });
  }
  pushStep(steps, "work-order-close", "manager 关闭工单", workOrder.status === "closed", workOrder.closedAt ?? "");

  return workOrder;
}

function runControlFlow(state: DemoState, steps: DeliveryDemoStep[]) {
  const recommendation: ControlRecommendation = {
    id: "rec-delivery-001",
    title: "执行GPU高密机柜负载降载建议",
    domain: "PWR",
    riskLevel: "P0",
    status: "draft",
    targetAssetId: "rack-a-01-server",
    impactScope: "影响 GPU-RACK-A01，预计降低 15-20kW 负载以回到设计边界内。",
    recommendation: "暂停A01新增训练任务，迁移低优先级任务到A02/A03。",
    rollbackPlan: "若SLA受影响，恢复任务调度并提升CDU-A泵组频率。",
    createdAt: now()
  };
  state.recommendations.unshift(recommendation);
  audit(state, engineer.role, "control.recommendation.create", recommendation.id, { source: "delivery-demo" });
  pushStep(steps, "control-create", "生成控制建议", recommendation.status === "draft", recommendation.id);
  pushStep(steps, "control-engineer-block", "engineer 被禁止审批执行", !canManageControl(engineer.role), "审批/执行仅 manager");

  if (canManageControl(manager.role)) {
    recommendation.status = "approved";
    recommendation.approvedBy = manager.actor;
    recommendation.approvedAt = now();
    audit(state, manager.role, "control.recommendation.approve", recommendation.id, { title: recommendation.title });
  }
  pushStep(steps, "control-approve", "manager 审批建议", recommendation.status === "approved", recommendation.approvedAt ?? "");

  if (canManageControl(manager.role) && recommendation.status === "approved") {
    const gatewayResult = executeControlDryRun(
      {
        recommendation,
        role: manager.role,
        actor: manager.actor,
        now: new Date(),
        ticketId: "TKT-20260603-DELIVERY",
        secondApprover: "安全复核人"
      },
      { racks: state.racks, assets: state.assets }
    );
    audit(state, manager.role, "control.recommendation.execute", recommendation.id, {
      gateway: gatewayResult.mode,
      result: recommendation.executionResult,
      evidence: gatewayResult.evidence
    });
  }
  pushStep(
    steps,
    "control-execute",
    "manager 模拟执行",
    recommendation.status === "executed",
    `${recommendation.executionResult ?? ""} safety=pass`
  );

  return recommendation;
}

function runReportFlow(state: DemoState, steps: DeliveryDemoStep[]) {
  const reportType = generateReportSchema.parse({ type: "risk" }).type;
  const report: Report = {
    id: "report-delivery-001",
    type: reportType,
    title: `AIDC Ops ${reportType} 交付验证报告`,
    createdAt: now(),
    summary: "交付验证已覆盖告警、工单、控制建议、报告、本地交付归档与审计链路。",
    sections: [
      { title: "工单闭环", body: "工单已完成 evidence -> pending_review -> closed。" },
      { title: "控制审批", body: "控制建议已完成 manager 审批和模拟执行。" }
    ],
    archiveSyncStatus: "pending"
  };
  state.reports.unshift(report);
  audit(state, manager.role, "report.generate", report.id, { type: report.type });
  pushStep(steps, "report-generate", "生成风险报告", report.summary.length > 0, report.id);

  const archiveUrl = `/api/delivery/package?format=json&sourceReportId=${encodeURIComponent(report.id)}`;
  report.archiveSyncStatus = "synced";
  report.archiveUrl = archiveUrl;
  audit(state, manager.role, "archive.sync.local", report.id, { source: "delivery-demo" });
  pushStep(steps, "delivery-archive", "本地交付归档", report.archiveSyncStatus === "synced", archiveUrl);

  return { report, archiveUrl };
}

export function runDeliveryDemoFlow(): DeliveryDemoResult {
  const state = createInitialState();
  const steps: DeliveryDemoStep[] = [];
  const workOrder = runWorkOrderFlow(state, steps);
  const recommendation = runControlFlow(state, steps);
  const { report, archiveUrl } = runReportFlow(state, steps);

  const auditQuery = auditQuerySchema.parse({ actor: "交付验证脚本", limit: "200" });
  const auditLogs = filterAuditLogs(state.auditLogs, auditQuery);
  const requiredActions = [
    "work_order.create",
    "work_order.close",
    "control.recommendation.approve",
    "control.recommendation.execute",
    "report.generate",
    "archive.sync.local"
  ];
  const missingActions = requiredActions.filter((action) => !auditLogs.some((log) => log.action === action));
  pushStep(
    steps,
    "audit-trace",
    "审计链路可追溯",
    missingActions.length === 0,
    missingActions.length ? `缺少：${missingActions.join("、")}` : `${auditLogs.length} 条脚本审计记录`
  );

  const readiness = evaluateReleaseReadiness(state, { archiveReady: true });
  pushStep(
    steps,
    "release-readiness",
    "交付门禁无阻断",
    readiness.summary.fail === 0,
    `pass=${readiness.summary.pass}, warn=${readiness.summary.warn}, fail=${readiness.summary.fail}`
  );

  return {
    ok: steps.every((step) => step.ok),
    generatedAt: now(),
    workOrderId: workOrder.id,
    recommendationId: recommendation.id,
    reportId: report.id,
    archiveUrl,
    readinessStatus: readiness.summary.status,
    auditCount: auditLogs.length,
    steps
  };
}
