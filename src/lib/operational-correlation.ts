import { buildEvidenceClosureSummary } from "./work-order-policy.ts";
import type {
  AlarmEvent,
  CapacitySnapshot,
  ControlRecommendation,
  DashboardOverview,
  Domain,
  ProblemCase,
  Severity,
  WorkOrder
} from "./types.ts";

export interface CorrelationFlow {
  id: string;
  title: string;
  domain: Domain;
  severity: Severity;
  assetName: string;
  alarm: AlarmEvent;
  capacities: CapacitySnapshot[];
  workOrders: WorkOrder[];
  recommendations: ControlRecommendation[];
  cases: ProblemCase[];
  coveragePercent: number;
  evidencePercent: number;
  nextAction: string;
}

export interface OperationalCorrelationSummary {
  flows: CorrelationFlow[];
  averageCoveragePercent: number;
  orphanAlarms: number;
  orphanWorkOrders: number;
  linkedRecommendations: number;
  caseReuseCount: number;
}

const severityRank: Record<string, number> = {
  P0: 4,
  P1: 3,
  P2: 2,
  P3: 1,
  S1: 4,
  S2: 3,
  S3: 2,
  S4: 1
};

export function buildOperationalCorrelation(overview: DashboardOverview): OperationalCorrelationSummary {
  const flows = overview.alarms
    .map((alarm) => buildCorrelationFlow(overview, alarm))
    .sort((a, b) => b.coveragePercent - a.coveragePercent || severityRank[b.alarm.level] - severityRank[a.alarm.level]);

  const averageCoveragePercent = flows.length
    ? Math.round(flows.reduce((sum, flow) => sum + flow.coveragePercent, 0) / flows.length)
    : 100;
  const linkedAlarmIds = new Set(flows.filter((flow) => flow.workOrders.length > 0 || flow.recommendations.length > 0).map((flow) => flow.alarm.id));
  const linkedWorkOrderIds = new Set(flows.flatMap((flow) => flow.workOrders.map((order) => order.id)));

  return {
    flows,
    averageCoveragePercent,
    orphanAlarms: overview.alarms.filter((alarm) => alarm.status !== "closed" && !linkedAlarmIds.has(alarm.id)).length,
    orphanWorkOrders: overview.workOrders.filter((order) => order.status !== "closed" && !linkedWorkOrderIds.has(order.id)).length,
    linkedRecommendations: flows.filter((flow) => flow.recommendations.length > 0).length,
    caseReuseCount: new Set(flows.flatMap((flow) => flow.cases.map((problemCase) => problemCase.id))).size
  };
}

function buildCorrelationFlow(overview: DashboardOverview, alarm: AlarmEvent): CorrelationFlow {
  const capacities = matchCapacities(overview.capacities, alarm);
  const workOrders = matchWorkOrders(overview.workOrders, alarm, capacities);
  const recommendations = matchRecommendations(overview.recommendations, alarm, workOrders);
  const cases = matchCases(overview.problemCases, alarm, capacities);
  const evidencePercent = workOrders.length
    ? Math.round(workOrders.reduce((sum, order) => sum + buildEvidenceClosureSummary(order).completionPercent, 0) / workOrders.length)
    : 0;

  return {
    id: `flow-${alarm.id}`,
    title: alarm.title,
    domain: alarm.domain,
    severity: alarm.level === "S1" ? "P0" : alarm.level === "S2" ? "P1" : alarm.level === "S3" ? "P2" : "P3",
    assetName: alarm.assetId,
    alarm,
    capacities,
    workOrders,
    recommendations,
    cases,
    coveragePercent: coveragePercent(capacities, workOrders, recommendations, cases),
    evidencePercent,
    nextAction: nextAction(alarm, workOrders, recommendations, evidencePercent)
  };
}

function matchCapacities(capacities: CapacitySnapshot[], alarm: AlarmEvent) {
  const explicitIds = new Set(alarm.relatedCapacityIds ?? []);
  const explicit = capacities.filter((capacity) => explicitIds.has(capacity.id) || capacity.relatedAlarmIds?.includes(alarm.id));
  if (explicit.length > 0) return explicit;
  return capacities.filter((capacity) => capacity.domain === alarm.domain);
}

function matchWorkOrders(workOrders: WorkOrder[], alarm: AlarmEvent, capacities: CapacitySnapshot[]) {
  const capacityIds = new Set(capacities.map((capacity) => capacity.id));
  return workOrders.filter(
    (order) =>
      order.alarmId === alarm.id ||
      order.relatedCapacityIds?.some((capacityId) => capacityIds.has(capacityId)) ||
      order.domain === alarm.domain
  );
}

function matchRecommendations(recommendations: ControlRecommendation[], alarm: AlarmEvent, workOrders: WorkOrder[]) {
  const workOrderIds = new Set(workOrders.map((order) => order.id));
  return recommendations.filter(
    (recommendation) =>
      recommendation.sourceAlarmId === alarm.id ||
      Boolean(recommendation.relatedWorkOrderId && workOrderIds.has(recommendation.relatedWorkOrderId)) ||
      recommendation.domain === alarm.domain
  );
}

function matchCases(problemCases: ProblemCase[], alarm: AlarmEvent, capacities: CapacitySnapshot[]) {
  const explicitIds = new Set(alarm.relatedCaseIds ?? []);
  const capacityIds = new Set(capacities.map((capacity) => capacity.id));
  const explicit = problemCases.filter(
    (problemCase) =>
      explicitIds.has(problemCase.id) ||
      problemCase.relatedAlarmIds?.includes(alarm.id) ||
      problemCase.relatedCapacityIds?.some((capacityId) => capacityIds.has(capacityId))
  );
  if (explicit.length > 0) return explicit;
  return problemCases.filter((problemCase) => problemCase.domain === alarm.domain);
}

function coveragePercent(
  capacities: CapacitySnapshot[],
  workOrders: WorkOrder[],
  recommendations: ControlRecommendation[],
  cases: ProblemCase[]
) {
  const linkedSegments = [capacities.length, workOrders.length, recommendations.length, cases.length].filter(Boolean).length;
  return linkedSegments * 25;
}

function nextAction(alarm: AlarmEvent, workOrders: WorkOrder[], recommendations: ControlRecommendation[], evidencePercent: number) {
  if (alarm.status === "active" && workOrders.length === 0) return "先从告警中心转工单，建立责任闭环。";
  if (workOrders.some((order) => order.status === "open")) return "启动关联工单并确认负责人。";
  if (evidencePercent < 100) return "补齐关联工单证据后提交复核。";
  if (recommendations.length === 0 && (alarm.level === "S1" || alarm.level === "S2")) return "生成控制建议并绑定控制票据。";
  if (recommendations.some((recommendation) => recommendation.status === "draft")) return "manager 审批控制建议并安排执行窗口。";
  return "复核链路证据并纳入报告归档。";
}
