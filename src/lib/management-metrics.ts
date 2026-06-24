import { buildEvidenceClosureSummary } from "./work-order-policy.ts";
import type { AlarmEvent, CapacitySnapshot, DashboardOverview, WorkOrder } from "./types.ts";

export type SlaStatus = "ok" | "due_soon" | "overdue";

export interface AlarmManagementSignal {
  id: string;
  title: string;
  level: AlarmEvent["level"];
  ownerTeam: string;
  ageMinutes: number;
  slaMinutes: number;
  slaStatus: SlaStatus;
  businessImpact: string;
  nextAction: string;
  escalationPath: string[];
  runbook: string;
}

export interface WorkOrderManagementSignal {
  id: string;
  title: string;
  severity: WorkOrder["severity"];
  status: WorkOrder["status"];
  assignee: string;
  reviewer: string;
  minutesToDue: number;
  slaStatus: SlaStatus;
  evidenceCompletionPercent: number;
  nextAction: string;
  escalationLevel: string;
  managementCheckpoint: string;
  businessImpact: string;
}

export interface CapacityManagementSignal {
  id: string;
  name: string;
  domain: CapacitySnapshot["domain"];
  severity: CapacitySnapshot["severity"];
  utilizationPercent: number;
  ownerTeam: string;
  targetDate: string;
  mitigation: string;
  approvalRequired: string;
  budgetImpact: string;
}

export interface ManagementSummary {
  score: number;
  activeSlaBreaches: number;
  dueSoonItems: number;
  escalationItems: number;
  approvalItems: number;
  ownerCoveragePercent: number;
  alarmSignals: AlarmManagementSignal[];
  workOrderSignals: WorkOrderManagementSignal[];
  capacitySignals: CapacityManagementSignal[];
}

const severityWeight: Record<string, number> = {
  P0: 4,
  P1: 3,
  P2: 2,
  P3: 1,
  S1: 4,
  S2: 3,
  S3: 2,
  S4: 1
};

export function buildManagementSummary(overview: DashboardOverview, currentTime = new Date()): ManagementSummary {
  const nowMs = currentTime.getTime();
  const alarmSignals = overview.alarms
    .filter((alarm) => alarm.status === "active")
    .map((alarm) => buildAlarmSignal(alarm, nowMs))
    .sort((a, b) => signalSortWeight(b.level, b.slaStatus) - signalSortWeight(a.level, a.slaStatus));

  const workOrderSignals = overview.workOrders
    .filter((order) => order.status !== "closed")
    .map((order) => buildWorkOrderSignal(order, nowMs))
    .sort((a, b) => signalSortWeight(b.severity, b.slaStatus) - signalSortWeight(a.severity, a.slaStatus));

  const capacitySignals = overview.capacities
    .filter((capacity) => capacity.severity === "P0" || capacity.severity === "P1")
    .map(buildCapacitySignal)
    .sort((a, b) => severityWeight[b.severity] - severityWeight[a.severity] || b.utilizationPercent - a.utilizationPercent);

  const allOwnershipItems = [
    ...overview.alarms.map((alarm) => alarm.ownerTeam),
    ...overview.capacities.map((capacity) => capacity.ownerTeam),
    ...overview.workOrders.map((order) => order.assignee)
  ];
  const ownedItems = allOwnershipItems.filter((owner) => Boolean(owner?.trim())).length;
  const ownerCoveragePercent = allOwnershipItems.length ? Math.round((ownedItems / allOwnershipItems.length) * 100) : 100;

  const activeSlaBreaches =
    alarmSignals.filter((signal) => signal.slaStatus === "overdue").length +
    workOrderSignals.filter((signal) => signal.slaStatus === "overdue").length;
  const dueSoonItems =
    alarmSignals.filter((signal) => signal.slaStatus === "due_soon").length +
    workOrderSignals.filter((signal) => signal.slaStatus === "due_soon").length;
  const escalationItems =
    alarmSignals.filter((signal) => signal.escalationPath.length >= 3 || signal.slaStatus === "overdue").length +
    workOrderSignals.filter((signal) => signal.escalationLevel === "L2" || signal.escalationLevel === "L3").length;
  const approvalItems =
    capacitySignals.filter((signal) => signal.approvalRequired !== "未定义").length +
    overview.recommendations.filter((recommendation) => recommendation.status === "draft" || recommendation.status === "approved").length;

  const score = clampScore(
    100 -
      activeSlaBreaches * 18 -
      dueSoonItems * 8 -
      overview.metrics.p0Risks * 12 -
      workOrderSignals.filter((signal) => signal.evidenceCompletionPercent < 100).length * 7 -
      Math.max(0, 100 - ownerCoveragePercent) * 0.25
  );

  return {
    score,
    activeSlaBreaches,
    dueSoonItems,
    escalationItems,
    approvalItems,
    ownerCoveragePercent,
    alarmSignals,
    workOrderSignals,
    capacitySignals
  };
}

function buildAlarmSignal(alarm: AlarmEvent, nowMs: number): AlarmManagementSignal {
  const ageMinutes = Math.max(0, Math.floor((nowMs - Date.parse(alarm.createdAt)) / 60_000));
  const slaMinutes = alarm.slaMinutes ?? defaultAlarmSlaMinutes(alarm.level);

  return {
    id: alarm.id,
    title: alarm.title,
    level: alarm.level,
    ownerTeam: alarm.ownerTeam ?? "未定义责任组",
    ageMinutes,
    slaMinutes,
    slaStatus: slaStatusByMinutes(slaMinutes - ageMinutes, Math.max(5, Math.round(slaMinutes * 0.25))),
    businessImpact: alarm.businessImpact ?? "未录入业务影响，需要补齐影响面说明。",
    nextAction: alarm.suggestedAction,
    escalationPath: alarm.escalationPath ?? ["值班工程师", "运维负责人"],
    runbook: alarm.runbook ?? "未绑定 SOP/Runbook"
  };
}

function buildWorkOrderSignal(order: WorkOrder, nowMs: number): WorkOrderManagementSignal {
  const evidenceSummary = buildEvidenceClosureSummary(order);
  const minutesToDue = Math.ceil((Date.parse(order.dueAt) - nowMs) / 60_000);

  return {
    id: order.id,
    title: order.title,
    severity: order.severity,
    status: order.status,
    assignee: order.assignee,
    reviewer: order.reviewer ?? "未指定复核人",
    minutesToDue,
    slaStatus: slaStatusByMinutes(minutesToDue, 60),
    evidenceCompletionPercent: evidenceSummary.completionPercent,
    nextAction: workOrderNextAction(order, evidenceSummary.isComplete),
    escalationLevel: order.escalationLevel ?? (order.severity === "P0" ? "L2" : "L1"),
    managementCheckpoint: order.managementCheckpoint ?? "未设置管理复核节点。",
    businessImpact: order.businessImpact ?? "未录入业务影响。"
  };
}

function buildCapacitySignal(capacity: CapacitySnapshot): CapacityManagementSignal {
  return {
    id: capacity.id,
    name: capacity.name,
    domain: capacity.domain,
    severity: capacity.severity,
    utilizationPercent: Math.round((capacity.used / Math.max(1, capacity.total)) * 100),
    ownerTeam: capacity.ownerTeam ?? "未定义责任组",
    targetDate: capacity.targetDate ?? "未设置",
    mitigation: capacity.mitigation ?? capacity.evidence,
    approvalRequired: capacity.approvalRequired ?? "未定义",
    budgetImpact: capacity.budgetImpact ?? "未评估预算影响"
  };
}

function defaultAlarmSlaMinutes(level: AlarmEvent["level"]) {
  if (level === "S1") return 15;
  if (level === "S2") return 30;
  if (level === "S3") return 120;
  return 1440;
}

function slaStatusByMinutes(minutesRemaining: number, dueSoonThreshold: number): SlaStatus {
  if (minutesRemaining < 0) return "overdue";
  if (minutesRemaining <= dueSoonThreshold) return "due_soon";
  return "ok";
}

function workOrderNextAction(order: WorkOrder, evidenceComplete: boolean) {
  if (order.status === "open") return "开始处理并明确责任人与复核人。";
  if (!evidenceComplete) return "补齐关闭证据后提交复核。";
  if (order.status === "pending_review") return "manager 复核证据并关闭工单。";
  return "提交复核，等待管理确认。";
}

function signalSortWeight(level: string, slaStatus: SlaStatus) {
  const slaBoost = slaStatus === "overdue" ? 100 : slaStatus === "due_soon" ? 50 : 0;
  return slaBoost + (severityWeight[level] ?? 0);
}

function clampScore(value: number) {
  return Math.max(0, Math.min(100, Math.round(value)));
}
