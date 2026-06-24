import { getDashboardOverview, getState, nowIso } from "./store";
import {
  buildControlExecutionAuditSummary,
  buildControlRollbackAuditSummary,
  renderControlExecutionAuditSummaryMarkdown,
  renderControlRollbackAuditSummaryMarkdown
} from "./control-evidence-summary.ts";
import { buildDeliveryActionPlan, renderDeliveryActionPlanMarkdown } from "./delivery-action-plan.ts";
import { buildDeliveryPackageManifest } from "./delivery-package.ts";
import { buildDeliveryQualityAssessment } from "./delivery-quality.ts";
import { buildEvidenceAuditSummary, renderEvidenceAuditSummaryMarkdown } from "./evidence-audit";
import { buildInfrastructureTopology } from "./infrastructure-topology.ts";
import { buildManagementSummary } from "./management-metrics";
import { buildMetricTrustSummary, renderMetricTrustSummary } from "./metric-trust.ts";
import { buildOperationalCorrelation } from "./operational-correlation";
import { buildReleaseAcceptanceChecklist } from "./release-acceptance.ts";
import { computeReleaseReadiness } from "./release-readiness.ts";
import type { Report } from "./types";

export function generateReport(type: Report["type"] = "daily"): Report {
  const overview = getDashboardOverview();
  const state = getState();
  const p0 = overview.capacities.filter((item) => item.severity === "P0");
  const activeAlarms = overview.alarms.filter((alarm) => alarm.status === "active");
  const openOrders = overview.workOrders.filter((order) => order.status !== "closed");
  const evidenceAuditSummary = buildEvidenceAuditSummary(overview.workOrders, state.auditLogs);
  const controlExecutionAuditSummary = buildControlExecutionAuditSummary(state.auditLogs);
  const controlRollbackAuditSummary = buildControlRollbackAuditSummary(state.auditLogs);
  const managementSummary = buildManagementSummary(overview);
  const metricTrustSummary = buildMetricTrustSummary(overview);
  const operationalCorrelation = buildOperationalCorrelation(overview);
  const releaseReadiness = computeReleaseReadiness();
  const deliveryPackage = buildDeliveryPackageManifest({
    overview,
    releaseReadiness,
    evidenceAuditSummary,
    latestReport: state.reports[0] ?? null,
    auditLogs: state.auditLogs,
    lastSyncedAt: null,
    computeModuleCount: buildInfrastructureTopology(overview).summary.computeModules
  });
  const deliveryQuality = buildDeliveryQualityAssessment({
    releaseReadiness,
    deliveryPackage,
    evidenceAuditSummary,
    managementSummary,
    correlationSummary: operationalCorrelation
  });
  const deliveryActionPlan = buildDeliveryActionPlan({
    deliveryQuality,
    acceptanceChecklist: buildReleaseAcceptanceChecklist(deliveryPackage)
  });

  const report: Report = {
    id: `report-${Date.now().toString(36)}`,
    type,
    title: `${overview.site.name} ${reportName(type)} - ${new Date().toLocaleDateString("zh-CN")}`,
    createdAt: nowIso(),
    summary: `当前PUE ${overview.metrics.pue}，IT负载 ${overview.metrics.itLoadMw}MW，活动告警 ${activeAlarms.length} 条，P0风险 ${p0.length} 项，未关闭工单 ${openOrders.length} 条。`,
    sections: [
      {
        title: "关键风险",
        body: p0.length
          ? p0.map((item) => `${item.name}: ${item.used}/${item.total}${item.unit}，${item.evidence}`).join("\n")
          : "暂无P0风险。"
      },
      {
        title: "告警与处置建议",
        body: activeAlarms.length
          ? activeAlarms
              .map((alarm) => `${alarm.level} ${alarm.title}: ${alarm.suggestedAction}；责任=${alarm.ownerTeam ?? "未定义"}；影响=${alarm.businessImpact ?? "未录入"}`)
              .join("\n")
          : "暂无活动告警。"
      },
      {
        title: "工单闭环",
        body: openOrders.length
          ? openOrders
              .map((order) => `${order.id} ${order.title}: ${order.closeCondition}；责任=${order.assignee}；复核=${order.reviewer ?? "未指定"}；管理节点=${order.managementCheckpoint ?? "未设置"}`)
              .join("\n")
          : "暂无未关闭工单。"
      },
      {
        title: "管理闭环摘要",
        body: [
          `管理评分：${managementSummary.score}/100`,
          `SLA超时：${managementSummary.activeSlaBreaches}，临期：${managementSummary.dueSoonItems}，升级项：${managementSummary.escalationItems}，审批项：${managementSummary.approvalItems}，责任覆盖率：${managementSummary.ownerCoveragePercent}%`,
          ...managementSummary.alarmSignals.slice(0, 3).map((signal) => `告警 ${signal.id}: ${signal.ownerTeam} · ${signal.slaStatus} · ${signal.businessImpact}`),
          ...managementSummary.workOrderSignals.slice(0, 3).map((signal) => `工单 ${signal.id}: ${signal.assignee}/${signal.reviewer} · 证据${signal.evidenceCompletionPercent}% · ${signal.nextAction}`)
        ].join("\n")
      },
      {
        title: "指标可信度与演示数据声明",
        body: renderMetricTrustSummary(metricTrustSummary)
      },
      {
        title: "交付质量加速器",
        body: [
          `质量评分：${deliveryQuality.score}/100，状态：${deliveryQuality.status}`,
          `维度：ready=${deliveryQuality.summary.ready}，attention=${deliveryQuality.summary.attention}，blocked=${deliveryQuality.summary.blocked}`,
          ...deliveryQuality.dimensions.map((dimension) => `${dimension.label}: ${dimension.score}/100 · ${dimension.evidence}`),
          "加速动作：",
          ...(deliveryQuality.accelerationActions.length ? deliveryQuality.accelerationActions : ["当前无阻断动作，保持门禁和发布包自动化。"])
        ].join("\n")
      },
      {
        title: "交付行动计划",
        body: renderDeliveryActionPlanMarkdown(deliveryActionPlan)
      },
      {
        title: "关联链路摘要",
        body: [
          `平均链路覆盖：${operationalCorrelation.averageCoveragePercent}%`,
          `孤立告警：${operationalCorrelation.orphanAlarms}，孤立工单：${operationalCorrelation.orphanWorkOrders}，已关联控制建议：${operationalCorrelation.linkedRecommendations}，复用案例：${operationalCorrelation.caseReuseCount}`,
          ...operationalCorrelation.flows
            .slice(0, 3)
            .map(
              (flow) =>
                `${flow.alarm.level} ${flow.title}: 容量${flow.capacities.length} / 工单${flow.workOrders.length} / 控制${flow.recommendations.length} / 案例${flow.cases.length}，下一步=${flow.nextAction}`
            )
        ].join("\n")
      },
      {
        title: "证据审计摘要",
        body: renderEvidenceAuditSummaryMarkdown(evidenceAuditSummary)
      },
      {
        title: "控制建议状态",
        body: overview.recommendations.map((item) => `${item.status} ${item.title}: ${item.recommendation}`).join("\n")
      },
      {
        title: "控制网关证据",
        body: renderControlExecutionAuditSummaryMarkdown(controlExecutionAuditSummary)
      },
      {
        title: "外部控制回滚 SOP",
        body: renderControlRollbackAuditSummaryMarkdown(controlRollbackAuditSummary)
      }
    ],
    archiveSyncStatus: "pending"
  };

  state.reports.unshift(report);
  return report;
}

function reportName(type: Report["type"]) {
  const names: Record<Report["type"], string> = {
    daily: "运维日报",
    weekly: "运维周报",
    risk: "风险报告",
    capacity: "容量报告",
    postmortem: "复盘报告"
  };
  return names[type];
}

export function renderReportMarkdown(report: Report) {
  return [
    `# ${report.title}`,
    "",
    `生成时间：${report.createdAt}`,
    "",
    "## 摘要",
    report.summary,
    "",
    ...report.sections.flatMap((section) => [`## ${section.title}`, section.body, ""])
  ].join("\n");
}
