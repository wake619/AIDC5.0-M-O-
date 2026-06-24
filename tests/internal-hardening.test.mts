import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { auditQuerySchema, createRecommendationSchema, createWorkOrderSchema, deliveryPackageQuerySchema, generateReportSchema } from "../src/lib/api-contracts.ts";
import { filterAuditLogs } from "../src/lib/audit-policy.ts";
import {
  apiSecurityReady,
  getApiSecurityStatus,
  requireApiAccess,
  requireRole,
  requireWriteAccess,
  resolveApiPrincipal,
  resolveApiRequestContext
} from "../src/lib/api-security.ts";
import {
  buildControlExecutionAuditSummary,
  buildControlRollbackAuditSummary,
  renderControlExecutionAuditSummaryMarkdown,
  renderControlRollbackAuditSummaryMarkdown
} from "../src/lib/control-evidence-summary.ts";
import { formatControlExecutionEvidence } from "../src/lib/control-execution-evidence.ts";
import { defaultControlTicketId, evaluateControlExecutionForm } from "../src/lib/control-execution-form.ts";
import { buildControlRollbackSop, renderControlRollbackSopMarkdown } from "../src/lib/control-rollback-sop.ts";
import {
  buildExternalControlAdapterHeaders,
  buildExternalControlAdapterPayload,
  checkExternalControlAdapterHealth,
  executeControlDryRun,
  executeExternalControlAdapter,
  preflightControlExecution,
  verifyExternalControlAdapterSignature
} from "../src/lib/control-gateway.ts";
import { canManageControl } from "../src/lib/control-policy.ts";
import { syncOperationalState, type SyncableDashboardState } from "../src/lib/dashboard-sync.ts";
import { buildDeliveryActionPlan, renderDeliveryActionPlanMarkdown } from "../src/lib/delivery-action-plan.ts";
import { buildDeliveryArtifacts } from "../src/lib/delivery-artifacts.ts";
import { buildDeliveryPackageManifest } from "../src/lib/delivery-package.ts";
import { buildDeliveryQualityAssessment } from "../src/lib/delivery-quality.ts";
import { buildDeliveryDetails, detailId } from "../src/lib/delivery-workbench.ts";
import { buildCapacityManagementOverview } from "../src/lib/capacity-management.ts";
import { buildChangeManagementOverview } from "../src/lib/change-management.ts";
import { buildEnergyEfficiencyOverview } from "../src/lib/energy-efficiency-management.ts";
import { buildEventManagementOverview } from "../src/lib/event-management.ts";
import { buildEvidenceAuditSummary, renderEvidenceAuditSummaryMarkdown } from "../src/lib/evidence-audit.ts";
import { buildHealthReport } from "../src/lib/health-readiness.ts";
import { buildHologramSceneModel } from "../src/lib/hologram-scene.ts";
import { ImportValidationError, normalizeImportedPoints, normalizeImportedRacks } from "../src/lib/import-normalizers.ts";
import { buildInfrastructureTopology } from "../src/lib/infrastructure-topology.ts";
import { buildManagementSummary } from "../src/lib/management-metrics.ts";
import { getManagementProcessLink, listManagementProcessLinks } from "../src/lib/management-process-links.ts";
import { buildOperationalCorrelation } from "../src/lib/operational-correlation.ts";
import { findDeliveryScenarioBySection, opsDeliveryScenarios, scenarioIncludesSection } from "../src/lib/ops-delivery-scenarios.ts";
import { buildNavigationGroupSummaries, buildNavigationSignals, commandNavItems, flattenNavigationSections, sidebarGroups } from "../src/lib/ops-navigation.ts";
import { buildOpsNavigationUrl, normalizeOpsNavigationState, parseOpsNavigationState } from "../src/lib/ops-navigation-state.ts";
import { findWorkspaceBySection, getWorkspaceNavigationSections, opsWorkspaces } from "../src/lib/ops-workspace.ts";
import { buildKnowledgeSystemSummary, knowledgeChapters, knowledgeTopics } from "../src/lib/operations-knowledge-system.ts";
import { buildOperationsSop, renderOperationsSopMarkdown } from "../src/lib/operations-sop.ts";
import { evaluatePersistenceSchemaReadiness, requiredPersistenceModels } from "../src/lib/persistence-readiness.ts";
import { getPersistenceRuntimeStatus, persistenceRuntimeEvidence, persistenceRuntimeReady } from "../src/lib/persistence-runtime.ts";
import { buildPpmMaintenanceOverview } from "../src/lib/ppm-maintenance.ts";
import { buildReleaseAcceptanceChecklist, renderReleaseAcceptanceMarkdown } from "../src/lib/release-acceptance.ts";
import { evaluateReleaseReadiness } from "../src/lib/release-readiness-policy.ts";
import { buildRiskManagementOverview } from "../src/lib/risk-management.ts";
import { createStateSnapshot, loadStateSnapshotFile, restoreStateSnapshot, saveStateSnapshotFile } from "../src/lib/state-snapshot.ts";
import { actorFromRequest, auditFromContext, getPublicDashboardOverview, getState, readDashboardData, roleFromRequest } from "../src/lib/store.ts";
import { buildTwinFocusContext } from "../src/lib/twin-focus-policy.ts";
import {
  allowedNextStatuses,
  buildEvidenceClosureSummary,
  canTransition,
  missingEvidenceFromSubmission,
  normalizeEvidence,
  validateEvidence
} from "../src/lib/work-order-policy.ts";
import { runDeliveryDemoFlow } from "../scripts/delivery-flow.mts";
import type { Asset, ControlRecommendation, DashboardOverview, Rack, WorkOrder } from "../src/lib/types.ts";

const baseWorkOrder: WorkOrder = {
  id: "wo-test",
  title: "测试工单",
  domain: "PWR",
  severity: "P1",
  status: "in_progress",
  assignee: "运维负责人",
  createdAt: "2026-05-28T00:00:00.000Z",
  dueAt: "2026-05-28T04:00:00.000Z",
  closeCondition: "证据齐套后关闭。",
  evidenceRequired: ["容量台账", "现场复核记录"],
  evidenceSubmitted: ["容量台账"]
};

const baseOverview: DashboardOverview = {
  site: {
    id: "site-a",
    name: "AIDC Commercial Zone",
    location: "Shanghai",
    pueTarget: 1.18,
    itCapacityMw: 125
  },
  metrics: {
    pue: 1.21,
    itLoadMw: 88.4,
    activeAlarms: 0,
    openWorkOrders: 0,
    p0Risks: 0,
    pendingRecommendations: 0
  },
  inventory: {
    dataCenters: 1,
    rooms: 0,
    racks: 0,
    assets: 0,
    points: 0
  },
  capacities: [],
  alarms: [],
  workOrders: [],
  recommendations: [],
  problemCases: []
};

test("work order policy enforces the supported status path", () => {
  assert.equal(canTransition("open", "in_progress"), true);
  assert.equal(canTransition("open", "closed"), false);
  assert.deepEqual(allowedNextStatuses("pending_review"), ["in_progress", "closed"]);
  assert.deepEqual(allowedNextStatuses("closed"), []);
});

test("work order policy normalizes and validates evidence", () => {
  assert.deepEqual(normalizeEvidence([" 容量台账 ", "未知证据", "容量台账"], baseWorkOrder.evidenceRequired), ["容量台账"]);
  assert.deepEqual(validateEvidence(baseWorkOrder), { ok: false, missing: ["现场复核记录"] });
  assert.deepEqual(missingEvidenceFromSubmission(baseWorkOrder, ["容量台账", "现场复核记录"]), []);
});

test("work order evidence summary supports UI closure progress", () => {
  assert.deepEqual(buildEvidenceClosureSummary(baseWorkOrder), {
    requiredCount: 2,
    submittedCount: 1,
    missing: ["现场复核记录"],
    completionPercent: 50,
    isComplete: false
  });
  assert.deepEqual(buildEvidenceClosureSummary(baseWorkOrder, ["容量台账", "现场复核记录", "未知证据"]), {
    requiredCount: 2,
    submittedCount: 2,
    missing: [],
    completionPercent: 100,
    isComplete: true
  });
});

test("management summary tracks SLA, ownership, escalation and approvals", () => {
  const overview: DashboardOverview = {
    ...baseOverview,
    metrics: { ...baseOverview.metrics, activeAlarms: 1, openWorkOrders: 1, p0Risks: 1, pendingRecommendations: 1 },
    alarms: [
      {
        id: "alarm-management",
        pointId: "pt-a",
        assetId: "asset-a",
        title: "管理告警",
        level: "S1",
        domain: "PWR",
        status: "active",
        createdAt: "2026-05-28T00:00:00.000Z",
        description: "测试告警",
        suggestedAction: "立即处置",
        ownerTeam: "供配电值班组",
        businessImpact: "训练任务可能降载",
        slaMinutes: 15,
        escalationPath: ["供配电值班组", "运维负责人", "园区总值班"],
        runbook: "PWR-RB-001"
      }
    ],
    capacities: [
      {
        id: "cap-management",
        domain: "PWR",
        name: "供电容量",
        used: 105,
        total: 100,
        unit: "kW",
        severity: "P0",
        evidence: "超过设计容量",
        ownerTeam: "供配电值班组",
        targetDate: "2026-05-28",
        mitigation: "迁移负载",
        approvalRequired: "manager 审批",
        budgetImpact: "可能追加改造预算"
      }
    ],
    workOrders: [
      {
        ...baseWorkOrder,
        dueAt: "2026-05-28T00:20:00.000Z",
        reviewer: "园区总值班",
        escalationLevel: "L2",
        managementCheckpoint: "16:00 管理例会复核",
        businessImpact: "扩容冻结"
      }
    ],
    recommendations: [
      {
        id: "rec-management",
        title: "迁移负载",
        domain: "PWR",
        riskLevel: "P0",
        status: "draft",
        targetAssetId: "asset-a",
        impactScope: "A1",
        recommendation: "迁移低优先级任务",
        rollbackPlan: "恢复调度",
        createdAt: "2026-05-28T00:00:00.000Z"
      }
    ]
  };

  const summary = buildManagementSummary(overview, new Date("2026-05-28T00:30:00.000Z"));

  assert.equal(summary.activeSlaBreaches, 2);
  assert.equal(summary.dueSoonItems, 0);
  assert.equal(summary.escalationItems, 2);
  assert.equal(summary.approvalItems, 2);
  assert.equal(summary.ownerCoveragePercent, 100);
  assert.equal(summary.alarmSignals[0].slaStatus, "overdue");
  assert.equal(summary.workOrderSignals[0].reviewer, "园区总值班");
  assert.equal(summary.capacitySignals[0].utilizationPercent, 105);
  assert.equal(summary.score < 100, true);
});

test("operational correlation links alarms to capacity, tickets, controls and cases", () => {
  const overview: DashboardOverview = {
    ...baseOverview,
    alarms: [
      {
        id: "alarm-correlation",
        pointId: "pt-a",
        assetId: "asset-a",
        title: "关联告警",
        level: "S1",
        domain: "PWR",
        status: "active",
        createdAt: "2026-05-28T00:00:00.000Z",
        description: "测试告警",
        suggestedAction: "立即处置",
        relatedCapacityIds: ["cap-correlation"],
        relatedCaseIds: ["case-correlation"]
      }
    ],
    capacities: [
      {
        id: "cap-correlation",
        domain: "PWR",
        name: "关联容量",
        used: 110,
        total: 100,
        unit: "kW",
        severity: "P0",
        evidence: "容量越界",
        relatedAlarmIds: ["alarm-correlation"],
        relatedWorkOrderIds: ["wo-correlation"]
      }
    ],
    workOrders: [
      {
        ...baseWorkOrder,
        id: "wo-correlation",
        alarmId: "alarm-correlation",
        evidenceSubmitted: ["容量台账", "现场复核记录"],
        relatedCapacityIds: ["cap-correlation"],
        relatedCaseIds: ["case-correlation"],
        relatedRecommendationIds: ["rec-correlation"]
      }
    ],
    recommendations: [
      {
        id: "rec-correlation",
        title: "关联控制建议",
        domain: "PWR",
        riskLevel: "P0",
        status: "draft",
        targetAssetId: "asset-a",
        impactScope: "A1",
        recommendation: "降载",
        rollbackPlan: "恢复调度",
        createdAt: "2026-05-28T00:00:00.000Z",
        sourceAlarmId: "alarm-correlation",
        relatedWorkOrderId: "wo-correlation"
      }
    ],
    problemCases: [
      {
        id: "case-correlation",
        code: "AIDC-PWR-001",
        domain: "PWR",
        title: "历史容量越界",
        level: "S1",
        riskImpact: "容量冻结",
        correction: "复核容量链路",
        evidence: ["容量台账"],
        status: "converted",
        relatedAlarmIds: ["alarm-correlation"],
        relatedCapacityIds: ["cap-correlation"]
      }
    ]
  };

  const summary = buildOperationalCorrelation(overview);
  const flow = summary.flows[0];

  assert.equal(summary.averageCoveragePercent, 100);
  assert.equal(summary.orphanAlarms, 0);
  assert.equal(summary.orphanWorkOrders, 0);
  assert.equal(summary.linkedRecommendations, 1);
  assert.equal(summary.caseReuseCount, 1);
  assert.equal(flow.capacities[0].id, "cap-correlation");
  assert.equal(flow.workOrders[0].id, "wo-correlation");
  assert.equal(flow.recommendations[0].id, "rec-correlation");
  assert.equal(flow.cases[0].id, "case-correlation");
  assert.equal(flow.evidencePercent, 100);
  assert.equal(flow.nextAction, "manager 审批控制建议并安排执行窗口。");
});

test("event management overview maps alarms and tickets into lifecycle governance", () => {
  const overview: DashboardOverview = {
    ...baseOverview,
    alarms: [
      {
        id: "alarm-event-p1",
        pointId: "pt-event",
        assetId: "rack-event",
        title: "核心液冷环路中断",
        level: "S1",
        domain: "LC",
        status: "active",
        createdAt: "2026-05-28T00:00:00.000Z",
        description: "液冷环路压力异常。",
        suggestedAction: "启动应急处理。",
        ownerTeam: "液冷值班组"
      }
    ],
    workOrders: [
      {
        ...baseWorkOrder,
        id: "wo-event",
        alarmId: "alarm-event-p1",
        domain: "LC",
        severity: "P0",
        status: "in_progress",
        createdAt: "2026-05-28T00:05:00.000Z",
        dueAt: "2026-05-28T02:00:00.000Z",
        assignee: "液冷值班组",
        reviewer: "运维负责人"
      }
    ],
    metrics: { ...baseOverview.metrics, activeAlarms: 1, openWorkOrders: 1 }
  };
  const eventManagement = buildEventManagementOverview(overview, new Date("2026-05-28T00:20:00.000Z"));
  const event = eventManagement.events[0];

  assert.equal(event.severity, "P1");
  assert.equal(event.category, "基础设施类");
  assert.equal(event.stage, "recover");
  assert.equal(event.linkedAlarmIds[0], "alarm-event-p1");
  assert.equal(event.linkedWorkOrderIds[0], "wo-event");
  assert.equal(eventManagement.lifecycle.some((stage) => stage.id === "recover" && stage.activeCount === 1), true);
  assert.equal(eventManagement.kpis.some((kpi) => kpi.label === "事件首次响应及时率"), true);
  assert.equal(eventManagement.supportSystems.length, 5);
});

test("change management overview turns control recommendations into governed changes", () => {
  const overview: DashboardOverview = {
    ...baseOverview,
    metrics: { ...baseOverview.metrics, p0Risks: 1, pendingRecommendations: 1 },
    capacities: [
      {
        id: "cap-change-p0",
        domain: "PWR",
        name: "UPS 冗余容量",
        used: 106,
        total: 100,
        unit: "kW",
        severity: "P0",
        evidence: "N+1 冗余不足，生产负载受影响。",
        ownerTeam: "供配电值班组",
        targetDate: "2026-05-29",
        mitigation: "迁移低优先级负载并保留回退计划。",
        approvalRequired: "CAB 紧急审批",
        relatedWorkOrderIds: ["wo-change"]
      }
    ],
    workOrders: [
      {
        ...baseWorkOrder,
        id: "wo-change",
        severity: "P0",
        status: "in_progress",
        relatedRecommendationIds: ["rec-change"]
      }
    ],
    recommendations: [
      {
        id: "rec-change",
        title: "UPS 负载迁移变更",
        domain: "PWR",
        riskLevel: "P0",
        status: "draft",
        targetAssetId: "ups-a",
        impactScope: "生产 A 区 UPS 负载与训练任务连续性。",
        recommendation: "分批迁移低优先级任务并监控 UPS 负载。",
        rollbackPlan: "恢复原调度策略并回滚 PDU 配置。",
        createdAt: "2026-05-28T00:00:00.000Z",
        relatedWorkOrderId: "wo-change"
      }
    ]
  };

  const changeManagement = buildChangeManagementOverview(overview);
  const change = changeManagement.changes[0];

  assert.equal(change.classId, "E");
  assert.equal(change.riskLevel, "emergency");
  assert.equal(change.rollbackReady, true);
  assert.equal(change.linkedWorkOrderIds[0], "wo-change");
  assert.equal(changeManagement.summary.highRiskChanges >= 1, true);
  assert.equal(changeManagement.summary.rollbackReadyPercent, 100);
  assert.equal(changeManagement.lifecycle.some((stage) => stage.id === "risk" && stage.activeCount >= 1), true);
  assert.equal(changeManagement.classifications.length, 4);
  assert.equal(changeManagement.windows.some((window) => window.environment === "生产环境"), true);
  assert.equal(changeManagement.records.includes("风险评估报告"), true);
  assert.equal(changeManagement.kpis.some((kpi) => kpi.label === "变更成功率"), true);
});

test("risk management overview builds risk register, matrix and KRI governance", () => {
  const overview: DashboardOverview = {
    ...baseOverview,
    metrics: { ...baseOverview.metrics, activeAlarms: 1, openWorkOrders: 1, p0Risks: 1, pendingRecommendations: 1 },
    alarms: [
      {
        id: "alarm-risk",
        pointId: "pt-risk",
        assetId: "ups-risk",
        title: "UPS 旁路风险告警",
        level: "S1",
        domain: "PWR",
        status: "active",
        createdAt: "2026-05-28T00:00:00.000Z",
        description: "UPS 负载接近旁路切换阈值。",
        suggestedAction: "降低风险负载并检查旁路策略。",
        ownerTeam: "供配电风险管理员",
        businessImpact: "训练任务可能中断",
        relatedCapacityIds: ["cap-risk"]
      }
    ],
    capacities: [
      {
        id: "cap-risk",
        domain: "PWR",
        name: "UPS 负载风险",
        used: 108,
        total: 100,
        unit: "%",
        severity: "P0",
        evidence: "UPS 负载超过安全阈值。",
        ownerTeam: "供配电风险管理员",
        mitigation: "迁移低优先级负载并复核冗余。",
        relatedAlarmIds: ["alarm-risk"],
        relatedWorkOrderIds: ["wo-risk"]
      }
    ],
    workOrders: [
      {
        ...baseWorkOrder,
        id: "wo-risk",
        alarmId: "alarm-risk",
        severity: "P0",
        status: "in_progress",
        assignee: "供配电风险管理员",
        businessImpact: "UPS 旁路风险未消除",
        relatedCapacityIds: ["cap-risk"],
        relatedRecommendationIds: ["rec-risk"]
      }
    ],
    recommendations: [
      {
        id: "rec-risk",
        title: "UPS 风险降载控制",
        domain: "PWR",
        riskLevel: "P0",
        status: "approved",
        targetAssetId: "ups-risk",
        impactScope: "生产 A 区供电连续性。",
        recommendation: "分批降载并验证 UPS 冗余。",
        rollbackPlan: "恢复原调度策略。",
        createdAt: "2026-05-28T00:00:00.000Z",
        approvedBy: "运维经理",
        relatedWorkOrderId: "wo-risk"
      }
    ]
  };

  const riskManagement = buildRiskManagementOverview(overview);
  const topRisk = riskManagement.risks[0];

  assert.equal(topRisk.level, "极高");
  assert.equal(topRisk.category, "基础设施风险");
  assert.equal(topRisk.score, 25);
  assert.equal(topRisk.strategy, "规避风险");
  assert.equal(riskManagement.summary.highRisks >= 1, true);
  assert.equal(riskManagement.lifecycle.some((stage) => stage.id === "respond" && stage.activeCount >= 1), true);
  assert.equal(riskManagement.matrix.some((cell) => cell.impact === 5 && cell.likelihood === 5 && cell.count >= 1), true);
  assert.equal(riskManagement.levelPolicies.length, 5);
  assert.equal(riskManagement.strategyPolicies.some((policy) => policy.strategy === "降低风险"), true);
  assert.equal(riskManagement.kris.some((kri) => kri.label === "重大风险数量"), true);
  assert.equal(riskManagement.supportSystem.some((system) => system.name === "技术保障"), true);
});

test("capacity management overview builds planning lifecycle, baselines and reporting governance", () => {
  const overview: DashboardOverview = {
    ...baseOverview,
    site: { ...baseOverview.site, itCapacityMw: 100 },
    metrics: { ...baseOverview.metrics, itLoadMw: 76, p0Risks: 1, openWorkOrders: 1 },
    capacities: [
      {
        id: "cap-capacity-p0",
        domain: "PWR",
        name: "UPS 负载容量",
        used: 92,
        total: 100,
        unit: "%",
        severity: "P0",
        evidence: "UPS 负载超过容量严重阈值。",
        ownerTeam: "供配电容量管理员",
        targetDate: "2026-06-20",
        mitigation: "短期迁移负载，长期新增 UPS 模块。",
        approvalRequired: "容量扩容审批",
        budgetImpact: "需要追加扩容预算。",
        relatedAlarmIds: ["alarm-capacity"],
        relatedWorkOrderIds: ["wo-capacity"]
      },
      {
        id: "cap-capacity-cooling",
        domain: "COOLING",
        name: "冷量容量",
        used: 83,
        total: 100,
        unit: "%",
        severity: "P1",
        evidence: "冷量余量不足。",
        mitigation: "优化水温和空调负载分配。"
      }
    ],
    workOrders: [
      {
        ...baseWorkOrder,
        id: "wo-capacity",
        relatedCapacityIds: ["cap-capacity-p0"],
        status: "in_progress"
      }
    ]
  };

  const capacity = buildCapacityManagementOverview(overview);
  const plan = capacity.plans[0];

  assert.equal(plan.dimension, "供配电系统");
  assert.equal(plan.demandType, "业务增长需求");
  assert.equal(plan.stage, "planning");
  assert.equal(plan.utilizationPercent, 92);
  assert.equal(plan.linkedWorkOrderIds[0], "wo-capacity");
  assert.equal(capacity.summary.capacityGaps >= 2, true);
  assert.equal(capacity.summary.severeGaps >= 2, true);
  assert.equal(capacity.summary.campusUtilizationRate.value, 76);
  assert.equal(capacity.summary.campusUtilizationRate.quality, "derived");
  assert.equal(["measured", "unavailable"].includes(capacity.summary.monitoredRackUtilizationRate.quality), true);
  assert.equal(capacity.lifecycle.some((stage) => stage.id === "planning" && stage.activeCount >= 1), true);
  assert.equal(capacity.dimensions.some((dimension) => dimension.dimension === "供配电系统"), true);
  assert.equal(capacity.baselines.some((baseline) => baseline.indicator === "UPS负载率"), true);
  assert.equal(capacity.kpis.some((kpi) => kpi.label === "容量预测准确率"), true);
  assert.equal(capacity.reports.some((report) => report.name.includes("容量预测报告")), true);
  assert.equal(capacity.tools.some((tool) => tool.name.includes("DCIM")), true);
});

test("energy efficiency overview builds PUE lifecycle, KPIs and optimization governance", () => {
  const overview: DashboardOverview = {
    ...baseOverview,
    site: { ...baseOverview.site, pueTarget: 1.18, itCapacityMw: 100 },
    metrics: { ...baseOverview.metrics, pue: 1.32, itLoadMw: 72, activeAlarms: 1, openWorkOrders: 1 },
    capacities: [
      {
        id: "cap-energy-cooling",
        domain: "COOLING",
        name: "冷站能效优化",
        used: 88,
        total: 100,
        unit: "%",
        severity: "P1",
        evidence: "制冷负载高，PUE 高于能效目标。",
        mitigation: "优化冷冻水温和空调群控策略。",
        relatedAlarmIds: ["alarm-energy"],
        relatedWorkOrderIds: ["wo-energy"]
      },
      {
        id: "cap-energy-power",
        domain: "PWR",
        name: "UPS 损耗治理",
        used: 82,
        total: 100,
        unit: "%",
        severity: "P2",
        evidence: "UPS 低效区间运行。",
        mitigation: "调整负载分布并复核功率因数。"
      }
    ],
    alarms: [
      {
        id: "alarm-energy",
        pointId: "pt-energy",
        assetId: "asset-energy",
        title: "PUE 趋势越限",
        level: "S2",
        domain: "COOLING",
        status: "active",
        createdAt: "2026-06-02T09:00:00.000Z",
        description: "PUE 高于目标线。",
        suggestedAction: "启动能效优化流程。"
      }
    ],
    workOrders: [
      {
        ...baseWorkOrder,
        id: "wo-energy",
        domain: "COOLING",
        relatedCapacityIds: ["cap-energy-cooling"],
        status: "in_progress"
      }
    ]
  };

  const energy = buildEnergyEfficiencyOverview(overview);

  assert.equal(energy.summary.pue, 1.32);
  assert.equal(energy.summary.pueGap, 0.14);
  assert.equal(energy.summary.itLoadRate, 72);
  assert.equal(energy.indicators.some((indicator) => indicator.code === "PUE" && indicator.status === "fail"), true);
  assert.equal(energy.energyMix.some((item) => item.name === "制冷系统" && item.loadKw > 0), true);
  assert.equal(energy.actions.some((action) => action.type === "制冷优化" && action.linkedWorkOrderIds.includes("wo-energy")), true);
  assert.equal(energy.lifecycle.some((stage) => stage.id === "optimization" && stage.activeCount >= 1), true);
  assert.equal(energy.kpis.some((kpi) => kpi.label === "PUE（总）" && kpi.status === "fail"), true);
  assert.equal(energy.platforms.some((platform) => platform.name.includes("能效监控")), true);
  assert.equal(energy.improvementActions.some((action) => action.includes("PUE")), true);
});

test("PPM maintenance overview converts risks and tickets into planned maintenance governance", () => {
  const overview: DashboardOverview = {
    ...baseOverview,
    metrics: { ...baseOverview.metrics, activeAlarms: 1, openWorkOrders: 1, p0Risks: 1 },
    alarms: [
      {
        id: "alarm-ppm",
        pointId: "pt-ppm",
        assetId: "ups-ppm",
        title: "UPS 电池温升异常",
        level: "S1",
        domain: "PWR",
        status: "acknowledged",
        createdAt: "2026-05-28T00:00:00.000Z",
        description: "电池组温度持续升高，需要现场巡检。",
        suggestedAction: "执行 UPS 电池维护 SOP。",
        ownerTeam: "供配电维护组",
        runbook: "PWR-PPM-UPS-BATTERY"
      }
    ],
    capacities: [
      {
        id: "cap-ppm",
        domain: "PWR",
        name: "蓄电池后备容量",
        used: 96,
        total: 100,
        unit: "%",
        severity: "P1",
        evidence: "后备容量接近阈值，存在可用性风险。",
        ownerTeam: "供配电维护组",
        targetDate: "2026-05-30",
        mitigation: "安排蓄电池内阻测试与备件复核。",
        relatedAlarmIds: ["alarm-ppm"],
        relatedWorkOrderIds: ["wo-ppm"]
      }
    ],
    workOrders: [
      {
        ...baseWorkOrder,
        id: "wo-ppm",
        domain: "PWR",
        severity: "P1",
        status: "in_progress",
        dueAt: "2026-05-28T02:00:00.000Z",
        assignee: "供配电维护组",
        managementCheckpoint: "UPS 电池维护 SOP"
      }
    ]
  };

  const ppm = buildPpmMaintenanceOverview(overview, new Date("2026-05-28T00:30:00.000Z"));
  const upsTask = ppm.tasks.find((task) => task.linkedAlarmIds.includes("alarm-ppm"));

  assert.equal(Boolean(upsTask), true);
  assert.equal(upsTask?.type, "DI");
  assert.equal(upsTask?.level, "L1");
  assert.equal(upsTask?.stage, "execute");
  assert.equal(ppm.lifecycle.some((stage) => stage.id === "execute" && stage.activeCount >= 1), true);
  assert.equal(ppm.typePolicies.length, 4);
  assert.equal(ppm.levelPolicies.some((policy) => policy.level === "L1" && policy.frequency.includes("每日巡检")), true);
  assert.equal(ppm.records.every((record) => record.retention.length > 0), true);
  assert.equal(ppm.coveredSystems.some((system) => system.name === "供配电系统"), true);
  assert.equal(ppm.kpis.some((kpi) => kpi.label === "设备可用率"), true);
  assert.equal(ppm.pdca.map((phase) => phase.phase).join(">"), "Plan>Do>Check>Act");
});

test("delivery quality assessment prioritizes weak delivery dimensions", () => {
  const completeWorkOrder = { ...baseWorkOrder, evidenceSubmitted: ["容量台账", "现场复核记录"] };
  const evidenceSummary = buildEvidenceAuditSummary([completeWorkOrder], []);
  const overview = {
    ...baseOverview,
    workOrders: [completeWorkOrder],
    metrics: { ...baseOverview.metrics, openWorkOrders: 1 }
  };
  const deliveryPackage = buildDeliveryPackageManifest({
    overview,
    releaseReadiness: {
      summary: { status: "warn", pass: 5, warn: 2, fail: 0, generatedAt: "2026-06-03T01:00:00.000Z" },
      gates: []
    },
    evidenceAuditSummary: evidenceSummary,
    latestReport: {
      id: "report-quality",
      type: "risk",
      title: "质量报告",
      createdAt: "2026-06-03T01:00:00.000Z",
      summary: "摘要",
      sections: [],
      archiveSyncStatus: "synced",
      archiveUrl: "/api/delivery/package?format=json&sourceReportId=report-quality"
    },
    auditLogs: [],
    lastSyncedAt: "2026-06-03T01:10:00.000Z",
    computeModuleCount: 5,
    generatedAt: new Date("2026-06-03T01:30:00.000Z")
  });
  const quality = buildDeliveryQualityAssessment({
    releaseReadiness: {
      summary: { status: "warn", pass: 5, warn: 2, fail: 0, generatedAt: "2026-06-03T01:00:00.000Z" },
      gates: []
    },
    deliveryPackage,
    evidenceAuditSummary: evidenceSummary,
    managementSummary: buildManagementSummary(overview, new Date("2026-05-28T00:00:00.000Z")),
    correlationSummary: {
      flows: [],
      averageCoveragePercent: 100,
      orphanAlarms: 0,
      orphanWorkOrders: 0,
      linkedRecommendations: 0,
      caseReuseCount: 0
    }
  });

  assert.equal(quality.status, "attention");
  assert.equal(quality.dimensions.length, 5);
  assert.equal(quality.dimensions.some((dimension) => dimension.id === "readiness" && dimension.status === "attention"), true);
  assert.equal(quality.accelerationActions.some((action) => action.includes("交付门禁")), true);
  assert.equal(quality.score >= 70, true);
});

test("delivery action plan converts quality gaps into owner-scoped execution items", () => {
  const evidenceSummary = buildEvidenceAuditSummary([baseWorkOrder], []);
  const overview = { ...baseOverview, workOrders: [baseWorkOrder] };
  const deliveryPackage = buildDeliveryPackageManifest({
    overview,
    releaseReadiness: {
      summary: { status: "warn", pass: 5, warn: 2, fail: 0, generatedAt: "2026-06-03T01:00:00.000Z" },
      gates: []
    },
    evidenceAuditSummary: evidenceSummary,
    latestReport: null,
    auditLogs: [],
    lastSyncedAt: null,
    computeModuleCount: 0,
    generatedAt: new Date("2026-06-03T01:30:00.000Z")
  });
  const quality = buildDeliveryQualityAssessment({
    releaseReadiness: {
      summary: { status: "warn", pass: 5, warn: 2, fail: 0, generatedAt: "2026-06-03T01:00:00.000Z" },
      gates: []
    },
    deliveryPackage,
    evidenceAuditSummary: evidenceSummary,
    managementSummary: buildManagementSummary(overview, new Date("2026-05-28T00:00:00.000Z")),
    correlationSummary: buildOperationalCorrelation(overview)
  });
  const plan = buildDeliveryActionPlan({
    deliveryQuality: quality,
    acceptanceChecklist: buildReleaseAcceptanceChecklist(deliveryPackage),
    generatedAt: "2026-06-03T01:30:00.000Z"
  });
  const markdown = renderDeliveryActionPlanMarkdown(plan);

  assert.equal(plan.summary.total > 0, true);
  assert.equal(plan.items.every((item) => item.owner.includes("/") && item.dueAt.includes("2026-06")), true);
  assert.equal(plan.items.some((item) => item.priority === "P0" || item.priority === "P1"), true);
  assert.equal(markdown.includes("AIDC 交付行动计划"), true);
  assert.equal(markdown.includes("负责人"), true);
});

test("project quality gate is documented and wired into CI", () => {
  const packageJson = JSON.parse(readFileSync("package.json", "utf8")) as { scripts: Record<string, string> };
  const qualityDoc = readFileSync("docs/PROJECT_QUALITY_REQUIREMENTS.md", "utf8");
  const qualityGate = readFileSync("scripts/verify-project-quality.mts", "utf8");

  assert.equal(packageJson.scripts["verify:ci"].includes("npm run verify:project-quality"), true);
  assert.equal(packageJson.scripts["verify:project-quality"].includes("scripts/verify-project-quality.mts"), true);
  assert.equal(qualityDoc.includes("生产多租户上线"), true);
  assert.equal(qualityDoc.includes(`禁止重新引入 ${"No"}${"tion"}`), true);
  assert.equal(qualityGate.includes("ops-console-growth-guard"), true);
  assert.equal(qualityGate.includes("ops-console-view-contract"), true);
  assert.equal(qualityGate.includes("focused-operations-layout"), true);
  assert.equal(qualityGate.includes("delivery-action-plan"), true);
  assert.equal(qualityGate.includes("delivery-workbench-interactions"), true);
  assert.equal(qualityGate.includes("report-download-artifact"), true);
  assert.equal(qualityGate.includes("management-process-links"), true);
  assert.equal(readFileSync("src/components/ops-console/delivery-package-panel.tsx", "utf8").includes("DeliveryDetailPanel"), true);
  assert.equal(readFileSync("src/components/ops-console/delivery-package-panel.tsx", "utf8").includes("onSectionSelect(detail.targetSection)"), true);
  assert.equal(readFileSync("src/lib/management-process-links.ts", "utf8").includes("getManagementProcessLink"), true);
  assert.equal(readFileSync("src/components/event-management-panel.tsx", "utf8").includes("management-process-link"), true);
  assert.equal(readFileSync("src/lib/reports.ts", "utf8").includes("renderDeliveryActionPlanMarkdown"), true);
  assert.equal(readFileSync("src/app/api/reports/[id]/download/route.ts", "utf8").includes("report.download"), true);
  assert.equal(qualityGate.includes("opsConsoleLineLimit = 500"), true);
  assert.equal(qualityGate.includes("opsConsoleControllerLineLimit = 500"), true);
});

test("ops console presentation contract stays grouped for delivery-scale growth", () => {
  const consoleSource = readFileSync("src/components/ops-console/ops-console-controller.tsx", "utf8");
  const entrySource = readFileSync("src/components/ops-console.tsx", "utf8");
  const mainSectionsSource = readFileSync("src/components/ops-console/main-sections.tsx", "utf8");
  const typesSource = readFileSync("src/components/ops-console/types.ts", "utf8");

  assert.equal(entrySource.includes("OpsConsoleController"), true);
  assert.equal(typesSource.includes("export interface OpsConsoleViewModel"), true);
  assert.equal(typesSource.includes("export interface OpsActionHandlers"), true);
  assert.equal(consoleSource.includes("const viewModel: OpsConsoleViewModel"), true);
  assert.equal(consoleSource.includes("const handlers: OpsActionHandlers"), true);
  assert.equal(mainSectionsSource.includes("viewModel: OpsConsoleViewModel"), true);
  assert.equal(mainSectionsSource.includes("handlers: OpsActionHandlers"), true);
  assert.equal(mainSectionsSource.includes("onAckAlarm={(alarm)"), false);
  assert.equal(mainSectionsSource.includes("editingWorkOrder"), false);
});

test("ops console keeps a compact and reliable task navigation contract", () => {
  const consoleSource = readFileSync("src/components/ops-console/ops-console-controller.tsx", "utf8");
  const contextBarSource = readFileSync("src/components/ops-context-bar.tsx", "utf8");
  const mainSectionsSource = readFileSync("src/components/ops-console/main-sections.tsx", "utf8");
  const navigationHookSource = readFileSync("src/components/ops-console/use-ops-navigation-state.ts", "utf8");

  assert.equal(consoleSource.includes("<OpsContextBar"), true);
  assert.equal(consoleSource.includes("<ConnectionDrawer"), true);
  assert.equal(consoleSource.includes("sidebarCollapsed"), true);
  assert.equal(consoleSource.includes("contextExpanded"), true);
  assert.equal(consoleSource.includes("<OpsSectionJumpbar"), false);
  assert.equal(contextBarSource.includes("getWorkspaceNavigationSections(activeWorkspace)"), true);
  assert.equal(contextBarSource.includes("aria-expanded={expanded}"), true);
  assert.equal(mainSectionsSource.includes("switch (activeSection)"), true);
  assert.equal(mainSectionsSource.includes("workspaceContainsSection"), false);
  assert.equal(navigationHookSource.includes("popstate"), true);
  assert.equal(navigationHookSource.includes("pushState"), true);
});

test("ops navigation URL state normalizes workspace section and scenario", () => {
  assert.deepEqual(parseOpsNavigationState("?workspace=resources&section=energy-efficiency&scenario=governance-review"), {
    workspace: "resources",
    section: "energy-efficiency",
    scenario: "governance-review"
  });
  assert.deepEqual(normalizeOpsNavigationState({ workspace: "closure", section: "missing", scenario: "acceptance-handoff" }), {
    workspace: "closure",
    section: "workorders",
    scenario: "acceptance-handoff"
  });
  assert.deepEqual(parseOpsNavigationState("?workspace=invalid&section=unknown&scenario=nope"), {
    workspace: "command",
    section: "overview",
    scenario: "executive-briefing"
  });
  assert.equal(buildOpsNavigationUrl({ section: "alarms", scenario: "shift-response" }), "/?workspace=governance&section=alarms&scenario=shift-response");
});

test("management process lifecycle links route governance stages to functional modules", () => {
  const navigationSectionIds = new Set(flattenNavigationSections().map((section) => section.sectionId));
  const links = listManagementProcessLinks();

  assert.equal(links.length, 40);
  assert.equal(links.every((link) => navigationSectionIds.has(link.targetSection)), true);
  assert.equal(links.every((link) => link.label.startsWith("联动") && link.reason.length >= 18), true);
  assert.equal(getManagementProcessLink("capacity", "monitoring").targetSection, "monitoring");
  assert.equal(getManagementProcessLink("energy", "optimization").targetSection, "workorders");
  assert.equal(getManagementProcessLink("risk", "respond").targetSection, "control");
  assert.equal(getManagementProcessLink("event", "dispatch").targetSection, "workorders");
  assert.equal(getManagementProcessLink("change", "approval").targetSection, "control");
  assert.equal(getManagementProcessLink("ppm", "execute").targetSection, "workorders");
});

test("operations knowledge system covers 50 bilingual atlas topics and generated assets", () => {
  const navigationSectionIds = new Set(flattenNavigationSections().map((section) => section.sectionId));
  const summary = buildKnowledgeSystemSummary();
  const sequences = knowledgeTopics.map((topic) => topic.sequence);
  const expectedSequences = Array.from({ length: 50 }, (_, index) => index + 1);

  assert.equal(knowledgeChapters.length, 6);
  assert.equal(knowledgeTopics.length, 50);
  assert.deepEqual(sequences, expectedSequences);
  assert.equal(summary.total, 50);
  assert.equal(summary.generated, 50);
  assert.equal(summary.pending, 0);
  assert.equal(summary.chapterCoverage.find((chapter) => chapter.chapterId === "A")?.generated, 8);
  assert.equal(summary.chapterCoverage.find((chapter) => chapter.chapterId === "B")?.generated, 5);
  assert.equal(summary.chapterCoverage.find((chapter) => chapter.chapterId === "C")?.generated, 10);
  assert.equal(summary.chapterCoverage.find((chapter) => chapter.chapterId === "D")?.generated, 7);
  assert.equal(summary.chapterCoverage.find((chapter) => chapter.chapterId === "E")?.generated, 8);
  assert.equal(summary.chapterCoverage.find((chapter) => chapter.chapterId === "F")?.generated, 12);
  assert.equal(knowledgeTopics.every((topic) => topic.zhTitle && topic.enTitle && topic.imagePrompt.includes(topic.enTitle)), true);
  assert.equal(knowledgeTopics.every((topic) => topic.assetPath.startsWith("/datacenter-training-images/") && topic.sourceLabel.includes("培训图谱")), true);
  assert.equal(knowledgeTopics.every((topic) => topic.linkedSections.every((sectionId) => navigationSectionIds.has(sectionId))), true);
  assert.equal(knowledgeTopics.filter((topic) => topic.status === "generated").every((topic) => existsSync(join("public", topic.assetPath))), true);
});

test("evidence audit summary aggregates closure and audit actions", () => {
  const summary = buildEvidenceAuditSummary(
    [
      baseWorkOrder,
      { ...baseWorkOrder, id: "wo-complete", status: "pending_review", evidenceSubmitted: ["容量台账", "现场复核记录"] },
      { ...baseWorkOrder, id: "wo-closed", status: "closed", evidenceSubmitted: ["容量台账", "现场复核记录"] }
    ],
    [
      {
        id: "audit-evidence",
        actor: "值班工程师",
        role: "engineer",
        action: "work_order.evidence_update",
        targetId: "wo-complete",
        createdAt: "2026-06-03T01:00:00.000Z",
        detail: {}
      },
      {
        id: "audit-review",
        actor: "值班工程师",
        role: "engineer",
        action: "work_order.status_update",
        targetId: "wo-complete",
        createdAt: "2026-06-03T01:05:00.000Z",
        detail: { to: "pending_review" }
      },
      {
        id: "audit-close",
        actor: "运维负责人",
        role: "manager",
        action: "work_order.close",
        targetId: "wo-closed",
        createdAt: "2026-06-03T01:10:00.000Z",
        detail: {}
      }
    ]
  );

  assert.equal(summary.totalWorkOrders, 3);
  assert.equal(summary.openWorkOrders, 2);
  assert.equal(summary.readyForReview, 1);
  assert.equal(summary.closedWorkOrders, 1);
  assert.equal(summary.incompleteEvidence, 1);
  assert.equal(summary.averageCompletionPercent, 83);
  assert.equal(summary.evidenceUpdateEvents, 1);
  assert.equal(summary.reviewEvents, 1);
  assert.equal(summary.closeEvents, 1);
  assert.equal(renderEvidenceAuditSummaryMarkdown(summary).includes("缺失证据"), true);
});

test("delivery package manifest summarizes artifacts and blocking gaps", () => {
  const evidenceSummary = buildEvidenceAuditSummary([baseWorkOrder], []);
  const manifest = buildDeliveryPackageManifest({
    overview: baseOverview,
    releaseReadiness: {
      summary: { status: "warn", pass: 4, warn: 3, fail: 0, generatedAt: "2026-06-03T01:00:00.000Z" },
      gates: []
    },
    evidenceAuditSummary: evidenceSummary,
    latestReport: null,
    auditLogs: [],
    lastSyncedAt: null,
    computeModuleCount: 0,
    generatedAt: new Date("2026-06-03T01:30:00.000Z")
  });

  assert.equal(manifest.packageId, "aidc-delivery-2026-06-03");
  assert.equal(manifest.summary.status, "missing");
  assert.equal(manifest.artifacts.some((artifact) => artifact.id === "latest-report" && artifact.status === "missing"), true);
  assert.equal(manifest.artifacts.some((artifact) => artifact.id === "evidence-closure" && artifact.status === "missing"), true);
  assert.equal(manifest.artifacts.some((artifact) => artifact.id === "digital-twin" && artifact.status === "attention"), true);
});

test("release acceptance checklist renders owner-scoped markdown gates", () => {
  const evidenceSummary = buildEvidenceAuditSummary([{ ...baseWorkOrder, evidenceSubmitted: ["容量台账", "现场复核记录"] }], []);
  const manifest = buildDeliveryPackageManifest({
    overview: { ...baseOverview, metrics: { ...baseOverview.metrics, activeAlarms: 1 } },
    releaseReadiness: {
      summary: { status: "pass", pass: 7, warn: 0, fail: 0, generatedAt: "2026-06-03T01:00:00.000Z" },
      gates: []
    },
    evidenceAuditSummary: evidenceSummary,
    latestReport: {
      id: "report-accept",
      type: "risk",
      title: "AIDC 风险报告",
      createdAt: "2026-06-03T01:00:00.000Z",
      summary: "风险摘要",
      sections: [],
      archiveSyncStatus: "synced",
      archiveUrl: "/api/delivery/package?format=json&sourceReportId=report-001"
    },
    auditLogs: [
      {
        id: "audit-accept",
        actor: "运维负责人",
        role: "manager",
        action: "work_order.close",
        targetId: "wo-test",
        createdAt: "2026-06-03T01:05:00.000Z",
        detail: {}
      }
    ],
    lastSyncedAt: "2026-06-03T01:10:00.000Z",
    computeModuleCount: 5,
    generatedAt: new Date("2026-06-03T01:30:00.000Z")
  });
  const checklist = buildReleaseAcceptanceChecklist(manifest);
  const markdown = renderReleaseAcceptanceMarkdown(checklist);

  assert.equal(checklist.checklistId, "aidc-delivery-2026-06-03-acceptance");
  assert.equal(checklist.items.some((item) => item.phase === "demo" && item.owner.includes("运维负责人")), true);
  assert.equal(markdown.includes("上线前门禁"), true);
  assert.equal(markdown.includes("[x]"), true);
});

test("operations SOP turns acceptance gaps into shift-ready escalation steps", () => {
  const evidenceSummary = buildEvidenceAuditSummary([baseWorkOrder], []);
  const manifest = buildDeliveryPackageManifest({
    overview: baseOverview,
    releaseReadiness: {
      summary: { status: "warn", pass: 4, warn: 3, fail: 0, generatedAt: "2026-06-03T01:00:00.000Z" },
      gates: []
    },
    evidenceAuditSummary: evidenceSummary,
    latestReport: null,
    auditLogs: [],
    lastSyncedAt: null,
    computeModuleCount: 0,
    generatedAt: new Date("2026-06-03T01:30:00.000Z")
  });
  const checklist = buildReleaseAcceptanceChecklist(manifest);
  const sop = buildOperationsSop(checklist);
  const markdown = renderOperationsSopMarkdown(sop);

  assert.equal(sop.sopId, "aidc-delivery-2026-06-03-acceptance-ops-sop");
  assert.equal(sop.sections.length, 4);
  assert.equal(sop.sections.some((section) => section.severity === "critical"), true);
  assert.equal(markdown.includes("T-60min 到 T+24h"), true);
  assert.equal(markdown.includes("真实控制接口未接入前"), true);
  assert.equal(markdown.includes("未完成项"), true);
});

test("delivery workbench details map artifacts to target operation modules", () => {
  const artifacts = buildDeliveryArtifacts({
    overview: baseOverview,
    releaseReadiness: {
      summary: { status: "warn", pass: 5, warn: 2, fail: 0, generatedAt: "2026-06-03T01:00:00.000Z" },
      gates: []
    },
    latestReport: {
      id: "report-workbench",
      type: "risk",
      title: "AIDC 风险报告",
      createdAt: "2026-06-03T01:00:00.000Z",
      summary: "风险摘要",
      sections: [],
      archiveSyncStatus: "synced",
      archiveUrl: "/api/delivery/package?format=json&sourceReportId=report-workbench"
    },
    auditLogs: [
      {
        id: "audit-workbench",
        actor: "运维负责人",
        role: "manager",
        action: "control.recommendation.execute",
        targetId: "rec-workbench",
        createdAt: "2026-06-03T01:05:00.000Z",
        detail: {
          gateway: "dry-run",
          evidence: {
            role: "manager",
            actor: "运维负责人",
            recommendationStatus: "approved",
            targetAssetId: "rack-a-01-server",
            ticketId: "TKT-20260603-001",
            secondApprover: "安全复核人",
            gatewayMode: "dry-run",
            gatewayReceiptId: "dry-run-001",
            rollbackPlan: "恢复原策略",
            auditEvidence: "dry-run evidence"
          }
        }
      }
    ],
    lastSyncedAt: "2026-06-03T01:10:00.000Z",
    computeModuleCount: 5,
    generatedAt: new Date("2026-06-03T01:30:00.000Z")
  });
  const details = buildDeliveryDetails(artifacts.manifest, artifacts.acceptanceChecklist, artifacts.operationsSop, artifacts.actionPlan);

  assert.equal(details.find((item) => item.id === detailId("artifact", "control-execution-evidence"))?.targetSection, "control");
  assert.equal(details.find((item) => item.id === detailId("artifact", "audit-trail"))?.targetSection, "audit");
  assert.equal(details.find((item) => item.id === detailId("artifact", "digital-twin"))?.targetSection, "digital-twin");
  assert.equal(details.find((item) => item.id === detailId("sop", "sop-demo"))?.targetSection, "digital-twin");
  assert.equal(details.every((item) => item.targetLabel.length > 0 && item.owner.includes("/")), true);
});

test("delivery artifacts builder and API query contract cover backend exports", () => {
  const artifacts = buildDeliveryArtifacts({
    overview: baseOverview,
    releaseReadiness: {
      summary: { status: "pass", pass: 7, warn: 0, fail: 0, generatedAt: "2026-06-03T01:00:00.000Z" },
      gates: []
    },
    latestReport: null,
    auditLogs: [],
    lastSyncedAt: "2026-06-03T01:10:00.000Z",
    computeModuleCount: 5,
    generatedAt: new Date("2026-06-03T01:30:00.000Z")
  });

  assert.equal(artifacts.manifest.packageId, "aidc-delivery-2026-06-03");
  assert.equal(artifacts.acceptanceChecklist.checklistId, "aidc-delivery-2026-06-03-acceptance");
  assert.equal(artifacts.operationsSop.sopId, "aidc-delivery-2026-06-03-acceptance-ops-sop");
  assert.equal(artifacts.controlRollbackSop.sopId, "aidc-delivery-2026-06-03-control-rollback-sop");
  assert.equal(artifacts.markdown.acceptance.includes("内部上线验收清单"), true);
  assert.equal(artifacts.markdown.actionPlan.includes("AIDC 交付行动计划"), true);
  assert.equal(artifacts.markdown.sop.includes("Operations SOP"), true);
  assert.equal(artifacts.markdown.rollbackSop.includes("外部控制失败/超时回滚 SOP"), true);
  assert.equal(deliveryPackageQuerySchema.parse({ artifact: "action-plan", format: "markdown" }).artifact, "action-plan");
  assert.equal(deliveryPackageQuerySchema.parse({ artifact: "sop", format: "markdown" }).artifact, "sop");
  assert.equal(deliveryPackageQuerySchema.parse({ artifact: "rollback-sop", format: "markdown" }).artifact, "rollback-sop");
  assert.equal(deliveryPackageQuerySchema.safeParse({ artifact: "manifest", format: "pdf" }).success, false);
});

test("control rollback SOP renders external adapter failure procedure", () => {
  const evidenceSummary = buildEvidenceAuditSummary([{ ...baseWorkOrder, evidenceSubmitted: ["容量台账", "现场复核记录"] }], []);
  const manifest = buildDeliveryPackageManifest({
    overview: baseOverview,
    releaseReadiness: {
      summary: { status: "pass", pass: 7, warn: 0, fail: 0, generatedAt: "2026-06-03T01:00:00.000Z" },
      gates: []
    },
    evidenceAuditSummary: evidenceSummary,
    latestReport: null,
    auditLogs: [
      {
        id: "audit-rollback",
        actor: "运维负责人",
        role: "manager",
        action: "control.recommendation.execute",
        targetId: "rec-rollback",
        createdAt: "2026-06-03T01:00:00.000Z",
        detail: {
          gateway: "external-adapter",
          evidence: {
            role: "manager",
            actor: "运维负责人",
            recommendationStatus: "approved",
            targetAssetId: "rack-a-01-server",
            ticketId: "TKT-20260603-001",
            secondApprover: "安全复核人",
            safetyStatus: "pass",
            safetyFindings: [],
            rollbackPlan: "恢复任务调度。",
            adapterStatus: "timeout",
            rollbackTriggered: true
          }
        }
      }
    ],
    lastSyncedAt: "2026-06-03T01:10:00.000Z",
    computeModuleCount: 5,
    generatedAt: new Date("2026-06-03T01:30:00.000Z")
  });
  const sop = buildControlRollbackSop(manifest);
  const markdown = renderControlRollbackSopMarkdown(sop);

  assert.equal(sop.sections.length, 3);
  assert.equal(markdown.includes("冻结控制窗口"), true);
  assert.equal(markdown.includes("HMAC 签名"), true);
  assert.equal(markdown.includes("控制网关证据"), true);
});

test("control rollback audit summary feeds report center guidance", () => {
  const summary = buildControlRollbackAuditSummary([
    {
      id: "audit-rollback-report",
      actor: "运维负责人",
      role: "manager",
      action: "control.recommendation.execute",
      targetId: "rec-rollback-report",
      createdAt: "2026-06-03T01:00:00.000Z",
      detail: {
        gateway: "external-adapter",
        result: "Adapter timed out before device receipt.",
        evidence: {
          role: "manager",
          actor: "运维负责人",
          recommendationStatus: "approved",
          targetAssetId: "rack-a-01-server",
          ticketId: "TKT-20260603-002",
          secondApprover: "安全复核人",
          safetyStatus: "pass",
          safetyFindings: [],
          rollbackPlan: "恢复任务调度。",
          adapterRequestId: "adapter-timeout-001",
          adapterStatus: "timeout",
          adapterMessage: "Device receipt missing.",
          rollbackTriggered: true
        }
      }
    }
  ]);
  const markdown = renderControlRollbackAuditSummaryMarkdown(summary);

  assert.equal(summary.totalRollbackTriggers, 1);
  assert.equal(summary.adapterStatuses.timeout, 1);
  assert.equal(markdown.includes("外部控制回滚触发"), true);
  assert.equal(markdown.includes("冻结同一资产"), true);
  assert.equal(markdown.includes("HMAC 签名"), true);
});

test("API contracts reject invalid report and work order payloads", () => {
  assert.equal(generateReportSchema.safeParse({ type: "capacity" }).success, true);
  assert.equal(generateReportSchema.safeParse({ type: "invalid" }).success, false);
  assert.equal(createWorkOrderSchema.safeParse({ domain: "BAD" }).success, false);
  assert.equal(createWorkOrderSchema.safeParse({ alarmId: "alarm-1", evidenceRequired: ["现场记录"] }).success, true);
});

test("control recommendation contract and manager permissions are explicit", () => {
  assert.equal(createRecommendationSchema.safeParse({ alarmId: "alarm-1" }).success, true);
  assert.equal(createRecommendationSchema.safeParse({ alarmId: "" }).success, false);
  assert.equal(canManageControl("manager"), true);
  assert.equal(canManageControl("engineer"), false);
  assert.equal(canManageControl("viewer"), false);
});

test("control execution form requires ticket and independent reviewer", () => {
  const recommendation = {
    id: "rec-form-001",
    title: "执行GPU高密机柜负载降载建议",
    domain: "PWR",
    riskLevel: "P0",
    status: "approved",
    targetAssetId: "rack-a-01-server",
    impactScope: "影响 GPU-RACK-A01。",
    recommendation: "暂停新增训练任务。",
    rollbackPlan: "恢复任务调度。",
    createdAt: "2026-06-03T00:00:00.000Z"
  } satisfies ControlRecommendation;

  assert.equal(defaultControlTicketId(recommendation, new Date("2026-06-03T00:00:00.000Z")), "TKT-20260603-M001");
  assert.deepEqual(evaluateControlExecutionForm({ ticketId: "", secondApprover: "", actor: "运维负责人" }).missing, ["有效控制票据", "第二复核人"]);
  assert.deepEqual(evaluateControlExecutionForm({ ticketId: "TKT-20260603-001", secondApprover: "运维负责人", actor: "运维负责人" }).missing, ["不同于执行人的第二复核人"]);
  assert.equal(evaluateControlExecutionForm({ ticketId: "TKT-20260603-001", secondApprover: "安全复核人", actor: "运维负责人" }).ready, true);
});

test("control execution evidence formats gateway audit details for operators", () => {
  const lines = formatControlExecutionEvidence({
    status: "allowed",
    mode: "dry-run",
    message: "dry-run complete",
    evidence: {
      role: "manager",
      actor: "运维负责人",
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
  });

  assert.equal(lines.includes("dry-run · safety=pass · allowed"), true);
  assert.equal(lines.includes("票据 TKT-20260603-001 · 第二复核 安全复核人"), true);
  assert.equal(lines.includes("机柜功率 262kW → 244kW（-18kW）"), true);
  assert.equal(lines.includes("资产负载 262kW → 244kW（-18kW）"), true);
});

test("control execution audit summary extracts structured gateway evidence", () => {
  const summary = buildControlExecutionAuditSummary([
    {
      id: "audit-control-001",
      actor: "运维负责人",
      role: "manager",
      action: "control.recommendation.execute",
      targetId: "rec-control-001",
      createdAt: "2026-06-03T01:00:00.000Z",
      detail: {
        gateway: "dry-run",
        result: "dry-run complete",
        evidence: {
          role: "manager",
          actor: "运维负责人",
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
  ]);

  assert.equal(summary.totalExecutions, 1);
  assert.equal(summary.withGatewayEvidence, 1);
  assert.equal(summary.pass, 1);
  assert.equal(renderControlExecutionAuditSummaryMarkdown(summary).includes("gatewayEvidence=1"), true);
  assert.equal(renderControlExecutionAuditSummaryMarkdown(summary).includes("机柜功率 262kW → 244kW"), true);
});

test("control execution evidence becomes a delivery package acceptance artifact", () => {
  const evidenceSummary = buildEvidenceAuditSummary([{ ...baseWorkOrder, evidenceSubmitted: ["容量台账", "现场复核记录"] }], []);
  const manifest = buildDeliveryPackageManifest({
    overview: baseOverview,
    releaseReadiness: {
      summary: { status: "pass", pass: 7, warn: 0, fail: 0, generatedAt: "2026-06-03T01:00:00.000Z" },
      gates: []
    },
    evidenceAuditSummary: evidenceSummary,
    latestReport: {
      id: "report-control",
      type: "risk",
      title: "AIDC 风险报告",
      createdAt: "2026-06-03T01:00:00.000Z",
      summary: "风险摘要",
      sections: [],
      archiveSyncStatus: "synced",
      archiveUrl: "/api/delivery/package?format=json&sourceReportId=report-audit"
    },
    auditLogs: [
      {
        id: "audit-control-package",
        actor: "运维负责人",
        role: "manager",
        action: "control.recommendation.execute",
        targetId: "rec-control-package",
        createdAt: "2026-06-03T01:05:00.000Z",
        detail: {
          gateway: "dry-run",
          evidence: {
            role: "manager",
            actor: "运维负责人",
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
    ],
    lastSyncedAt: "2026-06-03T01:10:00.000Z",
    computeModuleCount: 5,
    generatedAt: new Date("2026-06-03T01:30:00.000Z")
  });

  const controlArtifact = manifest.artifacts.find((artifact) => artifact.id === "control-execution-evidence");
  assert.equal(controlArtifact?.status, "ready");
  assert.equal(controlArtifact?.evidence.includes("gatewayEvidence=1"), true);
});

test("control gateway blocks unsafe paths and audits dry-run state changes", () => {
  const rack: Rack = {
    id: "rack-a-01",
    roomId: "room-a1",
    name: "GPU-RACK-A01",
    powerKw: 262,
    designPowerKw: 250,
    weightKg: 1850,
    liquidCooling: true,
    networkPortsUsed: 88,
    networkPortsTotal: 96
  };
  const asset: Asset = {
    id: "rack-a-01-server",
    siteId: "site-125mw",
    roomId: "room-a1",
    rackId: "rack-a-01",
    type: "GPU_SERVER",
    name: "A01 GPU 训练集群",
    status: "critical",
    capacityKw: 250,
    loadKw: 262
  };
  const recommendation: ControlRecommendation = {
    id: "rec-test",
    title: "执行GPU高密机柜负载降载建议",
    domain: "PWR",
    riskLevel: "P0",
    status: "approved",
    targetAssetId: asset.id,
    impactScope: "影响 GPU-RACK-A01。",
    recommendation: "暂停新增训练任务。",
    rollbackPlan: "恢复任务调度。",
    createdAt: "2026-06-03T00:00:00.000Z",
    approvedBy: "manager",
    approvedAt: "2026-06-03T00:01:00.000Z"
  };

  assert.equal(preflightControlExecution({ recommendation, role: "engineer", actor: "工程师", mode: "dry-run" }, { racks: [rack], assets: [asset] }).status, "blocked");
  const blockedExternal = preflightControlExecution({ recommendation, role: "manager", actor: "负责人", mode: "external-adapter" }, { racks: [rack], assets: [asset] });
  assert.equal(blockedExternal.status, "blocked");
  assert.equal(blockedExternal.evidence.safetyStatus, "fail");

  const adapterPayload = buildExternalControlAdapterPayload(
    {
      recommendation,
      role: "manager",
      actor: "负责人",
      mode: "external-adapter",
      ticketId: "TKT-20260603-001",
      secondApprover: "安全复核人"
    },
    new Date("2026-06-03T00:02:00.000Z")
  );
  assert.equal(adapterPayload.command, "shed_load");
  assert.equal(adapterPayload.secondApprover, "安全复核人");

  const executed = executeControlDryRun(
    {
      recommendation,
      role: "manager",
      actor: "负责人",
      now: new Date("2026-06-03T00:02:00.000Z"),
      ticketId: "TKT-20260603-001",
      secondApprover: "安全复核人"
    },
    { racks: [rack], assets: [asset] }
  );
  assert.equal(executed.status, "allowed");
  assert.equal(recommendation.status, "executed");
  assert.equal(executed.evidence.rackPowerBeforeKw, 262);
  assert.equal(executed.evidence.rackPowerAfterKw, 244);
  assert.equal(executed.evidence.assetLoadAfterKw, 244);
  assert.equal(executed.evidence.safetyStatus, "pass");
});

test("external control adapter requires configuration and handles receipts safely", async () => {
  const rack: Rack = {
    id: "rack-a-01",
    roomId: "room-a1",
    name: "GPU-RACK-A01",
    powerKw: 262,
    designPowerKw: 250,
    weightKg: 1850,
    liquidCooling: true,
    networkPortsUsed: 88,
    networkPortsTotal: 96
  };
  const asset: Asset = {
    id: "rack-a-01-server",
    siteId: "site-125mw",
    roomId: "room-a1",
    rackId: "rack-a-01",
    type: "GPU_SERVER",
    name: "A01 GPU 训练集群",
    status: "critical",
    capacityKw: 250,
    loadKw: 262
  };
  const recommendation: ControlRecommendation = {
    id: "rec-external",
    title: "执行GPU高密机柜负载降载建议",
    domain: "PWR",
    riskLevel: "P0",
    status: "approved",
    targetAssetId: asset.id,
    impactScope: "影响 GPU-RACK-A01。",
    recommendation: "暂停新增训练任务。",
    rollbackPlan: "恢复任务调度。",
    createdAt: "2026-06-03T00:00:00.000Z",
    approvedBy: "manager",
    approvedAt: "2026-06-03T00:01:00.000Z"
  };
  const baseRequest = {
    recommendation,
    role: "manager" as const,
    actor: "运维负责人",
    now: new Date("2026-06-03T00:02:00.000Z"),
    ticketId: "TKT-20260603-001",
    secondApprover: "安全复核人"
  };

  const unconfigured = await executeExternalControlAdapter(baseRequest, { racks: [rack], assets: [asset] });
  assert.equal(unconfigured.status, "blocked");
  assert.equal(unconfigured.message, "External control adapter is not configured in this build.");

  const unsigned = await executeExternalControlAdapter(baseRequest, { racks: [rack], assets: [asset] }, {
    handler: async (payload) => ({
      adapterRequestId: payload.requestId,
      accepted: true,
      status: "accepted",
      message: "Should not run without signing secret.",
      receivedAt: "2026-06-03T00:02:01.000Z"
    })
  });
  assert.equal(unsigned.status, "blocked");
  assert.equal(unsigned.evidence.adapterMessage, "Missing CONTROL_ADAPTER_SECRET.");

  const payload = buildExternalControlAdapterPayload(baseRequest, new Date("2026-06-03T00:02:00.000Z"));
  const signedHeaders = buildExternalControlAdapterHeaders(payload, "adapter-secret", "2026-06-03T00:02:00.000Z");
  assert.equal(
    verifyExternalControlAdapterSignature(payload, "adapter-secret", signedHeaders, new Date("2026-06-03T00:02:30.000Z")),
    true
  );
  assert.equal(
    verifyExternalControlAdapterSignature(payload, "adapter-secret", signedHeaders, new Date("2026-06-03T00:10:00.000Z")),
    false
  );

  const accepted = await executeExternalControlAdapter(baseRequest, { racks: [rack], assets: [asset] }, {
    secret: "adapter-secret",
    handler: async (payload) => ({
      adapterRequestId: payload.requestId,
      accepted: true,
      status: "accepted",
      message: "BMS/DCIM acknowledged shed_load command.",
      receivedAt: "2026-06-03T00:02:01.000Z",
      rackPowerAfterKw: 244,
      assetLoadAfterKw: 244,
      rollbackTriggered: false
    })
  });
  assert.equal(accepted.status, "allowed");
  assert.equal(recommendation.status, "executed");
  assert.equal(accepted.evidence.adapterStatus, "accepted");
  assert.equal(accepted.evidence.rackPowerAfterKw, 244);
  assert.equal(accepted.adapterReceipt?.accepted, true);

  const rejectedRecommendation = { ...recommendation, id: "rec-external-reject", status: "approved" as const };
  const rejected = await executeExternalControlAdapter(
    { ...baseRequest, recommendation: rejectedRecommendation },
    { racks: [{ ...rack, powerKw: 262 }], assets: [{ ...asset, loadKw: 262 }] },
    {
      secret: "adapter-secret",
      handler: async (payload) => ({
        adapterRequestId: payload.requestId,
        accepted: false,
        status: "timeout",
        message: "Adapter timed out before device receipt.",
        receivedAt: "2026-06-03T00:02:05.000Z",
        rollbackTriggered: true
      })
    }
  );
  assert.equal(rejected.status, "blocked");
  assert.equal(rejectedRecommendation.status, "approved");
  assert.equal(rejected.evidence.adapterStatus, "timeout");
  assert.equal(rejected.evidence.rollbackTriggered, true);

  const health = await checkExternalControlAdapterHealth({
    secret: "adapter-secret",
    now: new Date("2026-06-03T00:02:00.000Z"),
    handler: async (payload) => ({
      adapterRequestId: payload.requestId,
      accepted: true,
      status: "accepted",
      message: "Adapter health ready.",
      receivedAt: "2026-06-03T00:02:01.000Z"
    })
  });
  assert.equal(health.status, "ready");
  assert.equal(health.authenticated, true);
});

test("audit query contract rejects unsafe filters and applies role/time filters", () => {
  assert.equal(auditQuerySchema.safeParse({ role: "owner" }).success, false);
  assert.equal(auditQuerySchema.safeParse({ limit: "5001" }).success, false);
  assert.equal(
    auditQuerySchema.safeParse({
      since: "2026-05-29T02:00:00.000Z",
      until: "2026-05-29T01:00:00.000Z"
    }).success,
    false
  );
  assert.equal(
    auditQuerySchema.safeParse({
      requestId: "req-audit-001",
      tenantId: "tenant-a"
    }).success,
    true
  );

  const logs = filterAuditLogs(
    [
      {
        id: "audit-1",
        actor: "运维负责人",
        role: "manager",
        action: "control.recommendation.execute",
        targetId: "rec-1",
        createdAt: "2026-05-29T01:00:00.000Z",
        detail: { requestId: "req-audit-001", tenantId: "tenant-a" }
      },
      {
        id: "audit-2",
        actor: "值班工程师",
        role: "engineer",
        action: "work_order.status_update",
        targetId: "wo-1",
        createdAt: "2026-05-29T00:00:00.000Z",
        detail: {}
      }
    ],
    {
      offset: 0,
      limit: 100,
      role: "manager",
      requestId: "req-audit-001",
      tenantId: "tenant-a",
      since: "2026-05-29T00:30:00.000Z"
    }
  );

  assert.deepEqual(logs.map((log) => log.id), ["audit-1"]);
});

test("release readiness exposes delivery gates without hard failing mock adapters", () => {
  const readiness = evaluateReleaseReadiness(
    {
      points: [{}],
      telemetry: [{}],
      alarms: [{ status: "active", level: "S1" }],
      capacities: [{ severity: "P0" }],
      workOrders: [{ closeCondition: "证据齐套", evidenceRequired: ["现场记录"], dueAt: "2026-05-30T02:00:00.000Z" }],
      recommendations: [{ status: "draft" }],
      auditLogs: []
    },
    { archiveReady: true, persistenceSchemaModels: requiredPersistenceModels.length, persistenceMode: "snapshot-file" },
    new Date("2026-05-29T00:00:00.000Z")
  );
  assert.equal(readiness.summary.fail, 0);
  assert.ok(readiness.summary.warn >= 1);
  assert.equal(readiness.gates.some((gate) => gate.id === "delivery-archive" && gate.status === "pass"), true);
  assert.equal(readiness.gates.some((gate) => gate.id === "work-order-closure" && gate.status === "pass"), true);
  assert.equal(readiness.gates.some((gate) => gate.id === "persistence" && gate.evidence.includes("snapshot-file")), true);
});

test("health report aggregates deployable service dependencies", () => {
  const health = buildHealthReport({
    state: {
      site: baseOverview.site,
      rooms: [],
      racks: [],
      assets: [],
      points: [{} as never],
      telemetry: [{} as never],
      alarms: [
        {
          id: "alarm-health",
          pointId: "pt-health",
          assetId: "asset-health",
          title: "Health check S1 alarm",
          level: "S1",
          domain: "PWR",
          status: "active",
          createdAt: "2026-06-03T00:00:00.000Z",
          description: "Synthetic health alarm.",
          suggestedAction: "Create work order."
        }
      ],
      capacities: [],
      workOrders: [baseWorkOrder],
      problemCases: [],
      recommendations: [],
      reports: [],
      auditLogs: []
    },
    archiveReady: true,
    persistence: {
      mode: "snapshot-file",
      path: ".data/aidc-state.json",
      databaseUrlConfigured: false,
      prismaClientAvailable: false,
      requestedMode: null,
      lastError: null
    },
    controlAdapter: { mode: "dry-run", endpointConfigured: false, signatureConfigured: false, timeoutMs: 5000 },
    generatedAt: new Date("2026-06-03T00:00:00.000Z"),
    environment: "test"
  });

  assert.equal(health.status, "degraded");
  assert.equal(health.summary.fail, 0);
  assert.equal(health.dependencies.persistence.mode, "snapshot-file");
  assert.equal(health.dependencies.archive.mode, "local-delivery-package");
  assert.equal(health.dependencies.archive.ready, true);
  assert.equal(health.dependencies.controlAdapter.mode, "dry-run");
  assert.equal(health.dependencies.apiSecurity.mode, "demo-headers");
  assert.equal(health.checks.some((check) => check.id === "control-adapter" && check.status === "degraded"), true);
  assert.equal(health.checks.some((check) => check.id === "api-security" && check.status === "degraded"), true);
  assert.equal(health.checks.some((check) => check.id === "release-readiness"), true);
});

test("api security gate blocks production writes without a valid token", async () => {
  const previousMode = process.env.AIDC_AUTH_MODE;
  const previousToken = process.env.AIDC_API_TOKEN;
  const previousTokens = process.env.AIDC_API_TOKENS;
  const previousTenant = process.env.AIDC_TENANT_ID;

  try {
    process.env.AIDC_AUTH_MODE = "api-token";
    delete process.env.AIDC_API_TOKEN;
    delete process.env.AIDC_API_TOKENS;
    process.env.AIDC_TENANT_ID = "tenant-a";
    const missingConfig = getApiSecurityStatus();
    assert.equal(missingConfig.mode, "api-token");
    assert.equal(missingConfig.tokenConfigured, false);
    assert.equal(apiSecurityReady(missingConfig), false);
    assert.equal(requireApiAccess(new Request("http://localhost/api/work-orders", { method: "POST" }))?.status, 503);

    process.env.AIDC_API_TOKEN = "commercial-secret";
    assert.equal(requireApiAccess(new Request("http://localhost/api/work-orders", { method: "POST" }))?.status, 401);
    assert.equal(requireApiAccess(new Request("http://localhost/api/work-orders", { method: "POST", headers: { Authorization: "Bearer wrong" } }))?.status, 403);
    assert.equal(requireApiAccess(new Request("http://localhost/api/work-orders", { method: "POST", headers: { "x-aidc-api-token": "commercial-secret" } })), null);

    const ready = getApiSecurityStatus();
    assert.equal(apiSecurityReady(ready), true);
    assert.equal(ready.tenantId, "tenant-a");

    delete process.env.AIDC_API_TOKEN;
    process.env.AIDC_API_TOKENS = JSON.stringify([
      { id: "eng", token: "engineer-secret", role: "engineer", actor: "值班工程师", tenantId: "tenant-a" },
      { id: "mgr", token: "manager-secret", role: "manager", actor: "运维负责人", tenantId: "tenant-a" }
    ]);
    const spoofedRoleRequest = new Request("http://localhost/api/work-orders", {
      method: "POST",
      headers: { Authorization: "Bearer engineer-secret", "x-user-role": "manager", "x-user-name": "spoofed-user" }
    });
    assert.equal(requireApiAccess(spoofedRoleRequest), null);
    assert.equal(resolveApiPrincipal(spoofedRoleRequest)?.role, "engineer");
    assert.equal(resolveApiPrincipal(spoofedRoleRequest)?.actor, "值班工程师");
    assert.equal(roleFromRequest(spoofedRoleRequest), "engineer");
    assert.equal(actorFromRequest(spoofedRoleRequest), "值班工程师");

    const deniedRoleRequest = new Request("http://localhost/api/work-orders", {
      method: "POST",
      headers: { "x-user-role": "manager", "x-user-name": "spoofed-user" }
    });
    assert.equal(roleFromRequest(deniedRoleRequest), "viewer");
    assert.equal(actorFromRequest(deniedRoleRequest), "未认证 API 用户");
  } finally {
    if (previousMode === undefined) delete process.env.AIDC_AUTH_MODE;
    else process.env.AIDC_AUTH_MODE = previousMode;
    if (previousToken === undefined) delete process.env.AIDC_API_TOKEN;
    else process.env.AIDC_API_TOKEN = previousToken;
    if (previousTokens === undefined) delete process.env.AIDC_API_TOKENS;
    else process.env.AIDC_API_TOKENS = previousTokens;
    if (previousTenant === undefined) delete process.env.AIDC_TENANT_ID;
    else process.env.AIDC_TENANT_ID = previousTenant;
  }
});

test("api request context preserves demo identity and trace evidence", () => {
  const previousMode = process.env.AIDC_AUTH_MODE;
  const previousTenant = process.env.AIDC_TENANT_ID;

  try {
    delete process.env.AIDC_AUTH_MODE;
    process.env.AIDC_TENANT_ID = "tenant-demo";
    const context = resolveApiRequestContext(
      new Request("http://localhost/api/dashboard/sync", {
        headers: {
          "x-user-role": "engineer",
          "x-user-name": encodeURIComponent("本地值班员"),
          "x-request-id": "req-demo-001",
          "x-forwarded-for": "10.20.30.40, 127.0.0.1"
        }
      })
    );

    assert.equal(context.authMode, "demo-headers");
    assert.equal(context.principal, null);
    assert.equal(context.role, "engineer");
    assert.equal(context.actor, "本地值班员");
    assert.equal(context.tenantId, "tenant-demo");
    assert.equal(context.tokenId, "demo-headers");
    assert.equal(context.requestId, "req-demo-001");
    assert.equal(context.sourceIp, "10.20.30.40");
    assert.equal(context.error, undefined);
  } finally {
    if (previousMode === undefined) delete process.env.AIDC_AUTH_MODE;
    else process.env.AIDC_AUTH_MODE = previousMode;
    if (previousTenant === undefined) delete process.env.AIDC_TENANT_ID;
    else process.env.AIDC_TENANT_ID = previousTenant;
  }
});

test("api role guards enforce viewer engineer and manager boundaries", async () => {
  const previousMode = process.env.AIDC_AUTH_MODE;
  const previousToken = process.env.AIDC_API_TOKEN;
  const previousTokens = process.env.AIDC_API_TOKENS;

  try {
    process.env.AIDC_AUTH_MODE = "api-token";
    delete process.env.AIDC_API_TOKEN;
    process.env.AIDC_API_TOKENS = JSON.stringify([
      { id: "view", token: "viewer-secret", role: "viewer", actor: "访客", tenantId: "tenant-a" },
      { id: "eng", token: "engineer-secret", role: "engineer", actor: "工程师", tenantId: "tenant-a" },
      { id: "mgr", token: "manager-secret", role: "manager", actor: "经理", tenantId: "tenant-a" }
    ]);

    const contextFor = (token: string) =>
      resolveApiRequestContext(
        new Request("http://localhost/api/control", {
          headers: {
            Authorization: `Bearer ${token}`,
            "x-user-role": "manager",
            "x-user-name": "spoofed-user",
            "x-request-id": `req-${token}`
          }
        })
      );
    const viewer = contextFor("viewer-secret");
    const engineer = contextFor("engineer-secret");
    const manager = contextFor("manager-secret");

    assert.equal(requireRole(viewer, ["viewer", "engineer", "manager"], "dashboard.read"), null);
    const viewerWriteError = requireWriteAccess(viewer, "work_order.create");
    assert.equal(viewerWriteError?.status, 403);
    assert.deepEqual(await viewerWriteError?.json(), {
      error: "Role viewer cannot perform work_order.create",
      code: "API_ROLE_FORBIDDEN",
      details: {
        action: "work_order.create",
        allowedRoles: ["engineer", "manager"],
        role: "viewer",
        requestId: "req-viewer-secret",
        tenantId: "tenant-a"
      }
    });
    assert.equal(requireWriteAccess(engineer, "work_order.create"), null);
    assert.equal(requireRole(engineer, ["manager"], "control.recommendation.approve")?.status, 403);
    assert.equal(requireRole(manager, ["manager"], "control.recommendation.approve"), null);
    assert.equal(engineer.role, "engineer");
    assert.equal(engineer.actor, "工程师");
    assert.equal(engineer.tokenId, "eng");
  } finally {
    if (previousMode === undefined) delete process.env.AIDC_AUTH_MODE;
    else process.env.AIDC_AUTH_MODE = previousMode;
    if (previousToken === undefined) delete process.env.AIDC_API_TOKEN;
    else process.env.AIDC_API_TOKEN = previousToken;
    if (previousTokens === undefined) delete process.env.AIDC_API_TOKENS;
    else process.env.AIDC_API_TOKENS = previousTokens;
  }
});

test("context audit enriches trace tenant token and auth metadata", () => {
  const previousMode = process.env.AIDC_AUTH_MODE;
  const previousTokens = process.env.AIDC_API_TOKENS;
  const previousToken = process.env.AIDC_API_TOKEN;

  try {
    process.env.AIDC_AUTH_MODE = "api-token";
    delete process.env.AIDC_API_TOKEN;
    process.env.AIDC_API_TOKENS = JSON.stringify([
      { id: "mgr-audit", token: "audit-secret", role: "manager", actor: "审计经理", tenantId: "tenant-audit" }
    ]);
    const context = resolveApiRequestContext(
      new Request("http://localhost/api/archive/sync", {
        method: "POST",
        headers: {
          Authorization: "Bearer audit-secret",
          "x-request-id": "req-audit-001",
          "x-real-ip": "192.0.2.25"
        }
      })
    );

    auditFromContext(context, "test.context.audit", "target-audit", { result: "accepted" });
    const log = getState().auditLogs[0];

    assert.equal(log.action, "test.context.audit");
    assert.equal(log.actor, "审计经理");
    assert.deepEqual(log.detail, {
      result: "accepted",
      requestId: "req-audit-001",
      tenantId: "tenant-audit",
      tokenId: "mgr-audit",
      authMode: "api-token",
      sourceIp: "192.0.2.25"
    });
    assert.deepEqual(
      filterAuditLogs(getState().auditLogs, {
        offset: 0,
        limit: 10,
        requestId: "req-audit-001",
        tenantId: "tenant-audit"
      }).map((item) => item.id),
      [log.id]
    );
  } finally {
    if (previousMode === undefined) delete process.env.AIDC_AUTH_MODE;
    else process.env.AIDC_AUTH_MODE = previousMode;
    if (previousTokens === undefined) delete process.env.AIDC_API_TOKENS;
    else process.env.AIDC_API_TOKENS = previousTokens;
    if (previousToken === undefined) delete process.env.AIDC_API_TOKEN;
    else process.env.AIDC_API_TOKEN = previousToken;
  }
});

test("secure bootstrap hides operational data and viewer reads do not synchronize state", () => {
  const publicOverview = getPublicDashboardOverview();
  assert.equal(publicOverview.inventory.assets, 0);
  assert.equal(publicOverview.alarms.length, 0);
  assert.equal(publicOverview.workOrders.length, 0);

  const state = getState();
  const before = {
    alarms: state.alarms.length,
    capacities: state.capacities.length,
    auditLogs: state.auditLogs.length
  };
  const snapshot = readDashboardData();

  assert.equal(snapshot.summary.addedAlarms, 0);
  assert.equal(snapshot.summary.updatedAlarms, 0);
  assert.equal(snapshot.summary.addedCapacityRisks, 0);
  assert.deepEqual(
    {
      alarms: state.alarms.length,
      capacities: state.capacities.length,
      auditLogs: state.auditLogs.length
    },
    before
  );
});

test("persistence schema covers commercial operations objects", () => {
  const schema = readFileSync("prisma/schema.prisma", "utf8");
  const readiness = evaluatePersistenceSchemaReadiness(schema);

  assert.equal(readiness.ok, true);
  assert.equal(readiness.modelCount >= requiredPersistenceModels.length, true);
  assert.equal(requiredPersistenceModels.includes("OpsStateSnapshot"), true);
  assert.deepEqual(readiness.missingModels, []);
  assert.deepEqual(readiness.missingRelationFields, []);
});

test("persistence runtime status makes Prisma production gaps explicit", () => {
  const previousMode = process.env.AIDC_PERSISTENCE_MODE;
  const previousDatabaseUrl = process.env.DATABASE_URL;
  const previousStateFile = process.env.AIDC_STATE_FILE;

  try {
    delete process.env.AIDC_STATE_FILE;
    process.env.AIDC_PERSISTENCE_MODE = "prisma-postgres";
    delete process.env.DATABASE_URL;
    const missingDatabase = getPersistenceRuntimeStatus(null);
    assert.equal(missingDatabase.mode, "prisma-postgres");
    assert.equal(missingDatabase.databaseUrlConfigured, false);
    assert.equal(persistenceRuntimeReady(missingDatabase), false);
    assert.equal(persistenceRuntimeEvidence(missingDatabase).includes("database=missing"), true);

    process.env.DATABASE_URL = "postgresql://aidc:aidc@localhost:5432/aidc";
    const configured = getPersistenceRuntimeStatus(null);
    assert.equal(configured.databaseUrlConfigured, true);
    assert.equal(configured.requestedMode, "prisma-postgres");
    assert.equal(persistenceRuntimeReady(configured), configured.prismaClientAvailable);
  } finally {
    if (previousMode === undefined) delete process.env.AIDC_PERSISTENCE_MODE;
    else process.env.AIDC_PERSISTENCE_MODE = previousMode;
    if (previousDatabaseUrl === undefined) delete process.env.DATABASE_URL;
    else process.env.DATABASE_URL = previousDatabaseUrl;
    if (previousStateFile === undefined) delete process.env.AIDC_STATE_FILE;
    else process.env.AIDC_STATE_FILE = previousStateFile;
  }
});

test("state snapshot persists and restores operational state", () => {
  const snapshot = createStateSnapshot(
    {
      site: baseOverview.site,
      rooms: [],
      racks: [],
      assets: [],
      points: [],
      telemetry: [],
      alarms: [],
      capacities: [],
      workOrders: [baseWorkOrder],
      problemCases: [],
      recommendations: [],
      reports: [],
      auditLogs: [
        {
          id: "audit-snapshot",
          actor: "测试",
          role: "manager",
          action: "snapshot.test",
          targetId: baseWorkOrder.id,
          createdAt: "2026-06-03T00:00:00.000Z",
          detail: { ok: true }
        }
      ]
    },
    "test.snapshot",
    new Date("2026-06-03T00:00:00.000Z")
  );

  const restored = restoreStateSnapshot(snapshot);
  assert.equal(restored.workOrders[0].id, baseWorkOrder.id);
  restored.workOrders[0].title = "mutated";
  assert.equal(snapshot.state.workOrders[0].title, baseWorkOrder.title);

  const directory = mkdtempSync(join(tmpdir(), "aidc-state-"));
  const filePath = join(directory, "state.json");
  try {
    saveStateSnapshotFile(filePath, snapshot.state, "test.file", new Date("2026-06-03T00:01:00.000Z"));
    assert.equal(existsSync(filePath), true);
    assert.equal(loadStateSnapshotFile(filePath)?.auditLogs[0].action, "snapshot.test");
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});

test("delivery demo flow closes the commercial acceptance loop", () => {
  const result = runDeliveryDemoFlow();
  assert.equal(result.ok, true);
  assert.equal(result.steps.some((step) => step.id === "work-order-close" && step.ok), true);
  assert.equal(result.steps.some((step) => step.id === "control-execute" && step.ok), true);
  assert.equal(result.steps.some((step) => step.id === "delivery-archive" && step.ok), true);
  assert.equal(result.steps.some((step) => step.id === "audit-trace" && step.ok), true);
});

test("hologram scene turns active S1 alarms into 3D hotspots", () => {
  const scene = buildHologramSceneModel({
    ...baseOverview,
    alarms: [
      {
        id: "alarm-a01-thermal",
        pointId: "pt-1",
        assetId: "rack-a01",
        title: "A01 outlet temperature critical",
        level: "S1",
        domain: "LC",
        status: "active",
        createdAt: "2026-05-30T01:00:00.000Z",
        description: "Liquid loop temperature exceeds internal demonstration threshold.",
        suggestedAction: "Inspect CDU and rack manifold."
      }
    ]
  });

  assert.equal(scene.hotspots.length, 1);
  assert.equal(scene.hotspots[0].severity, "P0");
  assert.equal(scene.racks.find((rack) => rack.id === "module-a01")?.risk, "critical");
});

test("hologram scene marks the power bus critical for P0 power capacity", () => {
  const scene = buildHologramSceneModel({
    ...baseOverview,
    capacities: [
      {
        id: "cap-pwr",
        domain: "PWR",
        name: "UPS N+1 margin",
        used: 96,
        total: 100,
        unit: "%",
        severity: "P0",
        evidence: "Reserve capacity below internal trial gate."
      }
    ]
  });

  assert.equal(scene.summary.capacityMw, 125);
  assert.equal(scene.summary.p0Risks, 1);
  assert.equal(scene.links.find((link) => link.id === "power-backbone-125mw")?.status, "critical");
});

test("hologram scene returns a safe default model without live telemetry", () => {
  const scene = buildHologramSceneModel(baseOverview);

  assert.ok(scene.racks.length >= 1);
  assert.equal(scene.hotspots.length, 0);
  assert.equal(scene.links.every((link) => link.status !== "critical"), true);
  assert.equal(scene.labels.some((label) => label.id === "fabric"), true);
});

test("hologram scene exposes device-layer alarm linkage", () => {
  const scene = buildHologramSceneModel({
    ...baseOverview,
    capacities: [
      {
        id: "cap-cooling",
        domain: "LC",
        name: "CDU loop delta-T",
        used: 97,
        total: 100,
        unit: "%",
        severity: "P0",
        evidence: "CDU loop is above commercial demo threshold."
      }
    ],
    alarms: [
      {
        id: "alarm-cdu-loop",
        pointId: "pt-cdu",
        assetId: "cdu-a",
        title: "CDU loop pressure critical",
        level: "S1",
        domain: "LC",
        status: "active",
        createdAt: "2026-05-30T01:00:00.000Z",
        description: "Liquid loop pressure exceeds safety threshold.",
        suggestedAction: "Inspect CDU loop and manifold."
      }
    ]
  });

  const coolingNode = scene.deviceNodes.find((node) => node.id === "cdu-yard-a");
  const controlNode = scene.deviceNodes.find((node) => node.id === "mission-control-a");
  assert.equal(scene.deviceNodes.length, 4);
  assert.equal(coolingNode?.status, "critical");
  assert.deepEqual(coolingNode?.domains, ["LC", "COOLING"]);
  assert.deepEqual(coolingNode?.linkedAlarmIds, ["alarm-cdu-loop"]);
  assert.equal(controlNode?.linkedAlarmIds.includes("alarm-cdu-loop"), true);
});

test("digital twin focus policy maps device context to alarms and work orders", () => {
  const device = {
    linkedAlarmIds: ["alarm-cdu-loop"],
    domains: ["LC", "COOLING"] as const
  };
  const context = buildTwinFocusContext(
    device,
    [
      {
        id: "alarm-cdu-loop",
        pointId: "pt-cdu",
        assetId: "cdu-a",
        title: "CDU loop pressure critical",
        level: "S1",
        domain: "LC",
        status: "active",
        createdAt: "2026-05-30T01:00:00.000Z",
        description: "Liquid loop pressure exceeds safety threshold.",
        suggestedAction: "Inspect CDU loop and manifold."
      },
      {
        id: "alarm-power",
        pointId: "pt-ups",
        assetId: "ups-a",
        title: "UPS load warning",
        level: "S2",
        domain: "PWR",
        status: "active",
        createdAt: "2026-05-30T01:00:00.000Z",
        description: "UPS load warning.",
        suggestedAction: "Inspect UPS."
      }
    ],
    [
      { ...baseWorkOrder, id: "wo-linked", alarmId: "alarm-cdu-loop", domain: "LC" },
      { ...baseWorkOrder, id: "wo-domain", alarmId: undefined, domain: "COOLING" },
      { ...baseWorkOrder, id: "wo-power", alarmId: "alarm-power", domain: "PWR" }
    ]
  );

  assert.deepEqual(context.alarmIds, ["alarm-cdu-loop"]);
  assert.deepEqual(context.domains, ["LC", "COOLING"]);
  assert.deepEqual(context.matchedAlarmIds, ["alarm-cdu-loop"]);
  assert.deepEqual(context.matchedWorkOrderIds, ["wo-linked", "wo-domain"]);
  assert.equal(context.primaryWorkOrderId, "wo-linked");
  assert.equal(context.primaryDomain, "LC");
});

test("digital twin focus policy prefers active work order for auto-open", () => {
  const context = buildTwinFocusContext(
    { linkedAlarmIds: ["alarm-cdu-loop"], domains: ["LC"] },
    [],
    [
      { ...baseWorkOrder, id: "wo-closed", alarmId: "alarm-cdu-loop", domain: "LC", status: "closed" },
      { ...baseWorkOrder, id: "wo-active", alarmId: undefined, domain: "LC", status: "pending_review" }
    ]
  );

  assert.deepEqual(context.matchedWorkOrderIds, ["wo-closed", "wo-active"]);
  assert.equal(context.primaryWorkOrderId, "wo-active");
});

test("digital twin focus policy falls back to closed work order when no active ticket exists", () => {
  const context = buildTwinFocusContext(
    { linkedAlarmIds: ["alarm-cdu-loop"], domains: ["LC"] },
    [],
    [{ ...baseWorkOrder, id: "wo-closed", alarmId: "alarm-cdu-loop", domain: "LC", status: "closed" }]
  );

  assert.equal(context.primaryWorkOrderId, "wo-closed");
});

test("sidebar navigation signals expose operational urgency per function", () => {
  const signals = buildNavigationSignals({
    releaseStatus: "warn",
    activeAlarms: 3,
    p0RiskCount: 2,
    openWorkOrderCount: 4,
    pendingRecommendationCount: 1,
    computeModuleCount: 5,
    lastSyncedAt: "2026-06-02T11:00:00.000Z",
    pue: 1.32,
    pueTarget: 1.18
  });

  assert.equal(signals.overview.value, "LIVE");
  assert.equal(signals.delivery.tone, "warn");
  assert.equal(signals.digitalTwin.tone, "critical");
  assert.equal(signals.capacityManagement.tone, "critical");
  assert.equal(signals.energyEfficiency.tone, "critical");
  assert.equal(signals.energyEfficiency.value, "PUE 1.32");
  assert.equal(signals.capacity.value, "2 P0");
  assert.equal(signals.risks.tone, "critical");
  assert.equal(signals.changes.tone, "critical");
  assert.equal(signals.ppm.tone, "critical");
  assert.equal(signals.alarms.value, "3");
  assert.equal(signals.control.tone, "action");
  assert.equal(signals.workOrders.value, "4");
  assert.equal(signals.infrastructure.value, "5 MOD");
});

test("command navigation items stay aligned with registered sections", () => {
  const sectionIds = new Set(flattenNavigationSections().map((section) => section.sectionId));
  const commandIds = commandNavItems.map((item) => item.sectionId);

  assert.equal(commandIds.includes("energy-efficiency"), true);
  assert.equal(commandIds.includes("capacity-management"), true);
  assert.equal(commandIds.includes("workorders"), true);
  assert.equal(commandIds.every((sectionId) => sectionIds.has(sectionId)), true);
  assert.equal(new Set(commandIds).size, commandIds.length);
});

test("ops workspaces reduce long-page navigation into focused delivery views", () => {
  const sectionIds = flattenNavigationSections().map((section) => section.sectionId);
  const workspaceSectionIds = opsWorkspaces.flatMap((workspace) => workspace.sections);
  const uniqueWorkspaceSections = new Set(workspaceSectionIds);

  assert.equal(opsWorkspaces.length, 4);
  assert.deepEqual([...uniqueWorkspaceSections].sort(), [...new Set(sectionIds)].sort());
  assert.equal(workspaceSectionIds.length, uniqueWorkspaceSections.size);
  assert.equal(findWorkspaceBySection("knowledge").id, "closure");
  assert.equal(findWorkspaceBySection("capacity-management").id, "resources");
  assert.equal(getWorkspaceNavigationSections("governance").map((section) => section.sectionId).includes("alarms"), true);
});

test("ops delivery scenarios guide users by role and task outcomes", () => {
  const sectionIds = new Set(flattenNavigationSections().map((section) => section.sectionId));
  const workspaceIds = new Set(opsWorkspaces.map((workspace) => workspace.id));

  assert.equal(opsDeliveryScenarios.length, 4);
  assert.equal(opsDeliveryScenarios.every((scenario) => workspaceIds.has(scenario.workspaceId)), true);
  assert.equal(opsDeliveryScenarios.every((scenario) => sectionIds.has(scenario.entrySection)), true);
  assert.equal(opsDeliveryScenarios.every((scenario) => scenario.steps.length >= 4), true);
  assert.equal(opsDeliveryScenarios.every((scenario) => scenario.steps.every((step) => sectionIds.has(step.sectionId) && step.outcome.length > 8)), true);
  assert.equal(findDeliveryScenarioBySection("alarms").id, "shift-response");
  assert.equal(findDeliveryScenarioBySection("knowledge").id, "acceptance-handoff");
  assert.equal(scenarioIncludesSection("executive-briefing", "reports"), true);
  assert.equal(findDeliveryScenarioBySection("reports", "executive-briefing").id, "executive-briefing");
  assert.equal(findDeliveryScenarioBySection("reports", "acceptance-handoff").id, "acceptance-handoff");
  assert.equal(findDeliveryScenarioBySection("workorders", "shift-response").id, "shift-response");
});

test("sidebar navigation group summaries roll up section health", () => {
  const signals = buildNavigationSignals({
    releaseStatus: "pass",
    activeAlarms: 2,
    p0RiskCount: 0,
    openWorkOrderCount: 3,
    pendingRecommendationCount: 1,
    computeModuleCount: 4,
    lastSyncedAt: "2026-06-02T11:00:00.000Z"
  });

  const summaries = buildNavigationGroupSummaries(sidebarGroups, signals);

  assert.equal(summaries["01"].tone, "ok");
  assert.equal(summaries["03"].tone, "critical");
  assert.equal(summaries["04"].tone, "action");
  assert.equal(summaries["04"].attentionCount, 2);
  assert.equal(summaries["05"].label.zh, "正常");
});

test("sidebar navigation signals mark unsynced topology as attention needed", () => {
  const signals = buildNavigationSignals({
    releaseStatus: "pass",
    activeAlarms: 0,
    p0RiskCount: 0,
    openWorkOrderCount: 0,
    pendingRecommendationCount: 0,
    computeModuleCount: 0,
    lastSyncedAt: null
  });

  assert.equal(signals.overview.tone, "warn");
  assert.equal(signals.monitoring.value, "INIT");
  assert.equal(signals.infrastructure.tone, "warn");
  assert.equal(signals.delivery.tone, "ok");
});

test("dashboard sync generates rule alarms and rack capacity risks without duplicates", () => {
  const state: SyncableDashboardState = {
    racks: [
      {
        id: "rack-sync-a01",
        roomId: "room-a1",
        name: "GPU-RACK-SYNC-A01",
        powerKw: 270,
        designPowerKw: 250,
        weightKg: 1900,
        liquidCooling: true,
        networkPortsUsed: 90,
        networkPortsTotal: 96
      }
    ],
    points: [
      {
        id: "pt-sync-power",
        assetId: "pdu-sync-a01",
        name: "GPU-RACK-SYNC-A01 单柜功率",
        unit: "kW",
        protocol: "Modbus",
        address: "PDU-SYNC.40001",
        sampleIntervalSec: 30,
        thresholds: { warning: 240, critical: 250 }
      }
    ],
    telemetry: [
      {
        id: "ts-sync-1",
        pointId: "pt-sync-power",
        timestamp: "2026-05-30T02:00:00.000Z",
        value: 270
      }
    ],
    alarms: [],
    capacities: []
  };

  const first = syncOperationalState(state, new Date("2026-05-30T02:10:00.000Z"));
  const second = syncOperationalState(state, new Date("2026-05-30T02:11:00.000Z"));

  assert.equal(first.addedAlarms, 1);
  assert.equal(first.addedCapacityRisks, 1);
  assert.equal(second.addedAlarms, 0);
  assert.equal(second.addedCapacityRisks, 0);
  assert.equal(state.alarms.length, 1);
  assert.equal(state.capacities.length, 1);
  assert.equal(state.alarms[0].level, "S1");
  assert.equal(state.capacities[0].severity, "P0");
});

test("import normalizers produce sync-ready rack and point records", () => {
  const idFactory = (prefix: string) => `${prefix}-fallback`;
  const racks = normalizeImportedRacks(
    [
      {
        id: "rack-import-test",
        roomId: "room-a1",
        rackName: "GPU-RACK-IMPORT",
        powerKw: "288",
        designPowerKw: "250",
        weightKg: "1880",
        liquidCooling: "true",
        networkPortsUsed: "92"
      }
    ],
    idFactory
  );
  const points = normalizeImportedPoints(
    [
      {
        id: "pt-import-test",
        assetId: "pdu-import",
        pointName: "GPU-RACK-IMPORT 单柜功率",
        unit: "kW",
        warning: "240",
        critical: "250"
      }
    ],
    idFactory
  );

  assert.equal(racks[0].name, "GPU-RACK-IMPORT");
  assert.equal(racks[0].powerKw, 288);
  assert.equal(racks[0].networkPortsTotal, 96);
  assert.equal(points[0].protocol, "Manual");
  assert.equal(points[0].thresholds.critical, 250);
});

test("import normalizers reject duplicate ids and unsafe thresholds", () => {
  const idFactory = (prefix: string) => `${prefix}-fallback`;
  assert.throws(
    () =>
      normalizeImportedRacks(
        [
          { id: "rack-duplicate", roomId: "room-a1", designPowerKw: 250 },
          { id: "rack-duplicate", roomId: "room-a1", designPowerKw: 250 }
        ],
        idFactory
      ),
    (error) => error instanceof ImportValidationError && error.details.duplicates instanceof Array
  );
  assert.throws(
    () =>
      normalizeImportedPoints(
        [
          {
            id: "pt-invalid-threshold",
            assetId: "pdu-a01",
            warning: 260,
            critical: 250
          }
        ],
        idFactory
      ),
    (error) => error instanceof ImportValidationError && error.details.ids instanceof Array
  );
});

test("infrastructure topology maps 125MW capacity into compute modules and backbone risks", () => {
  const topology = buildInfrastructureTopology({
    ...baseOverview,
    metrics: {
      ...baseOverview.metrics,
      itLoadMw: 88
    },
    capacities: [
      {
        id: "cap-pwr-test",
        domain: "PWR",
        name: "125MW power margin",
        used: 126,
        total: 125,
        unit: "MW",
        severity: "P0",
        evidence: "Power margin exceeded."
      }
    ]
  });

  assert.equal(topology.totalCapacityMw, 125);
  assert.equal(topology.summary.computeModules, 5);
  assert.equal(topology.modules.every((module) => module.capacityMw === 25), true);
  assert.equal(topology.links.find((link) => link.id === "power-backbone-125mw")?.risk, "critical");
  assert.ok(topology.summary.criticalModules >= 1);
});
