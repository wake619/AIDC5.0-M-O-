import type { AuditLog, DashboardOverview, Report } from "./types";
import { buildControlExecutionAuditSummary } from "./control-evidence-summary.ts";
import type { EvidenceAuditSummary } from "./evidence-audit";
import type { ReleaseReadinessGate, ReleaseReadinessSummary } from "./release-readiness-policy";
import { buildMetricTrustSummary } from "./metric-trust.ts";

export type DeliveryArtifactStatus = "ready" | "attention" | "missing";

export interface DeliveryPackageArtifact {
  id: string;
  label: string;
  status: DeliveryArtifactStatus;
  evidence: string;
  action: string;
}

export interface DeliveryPackageManifest {
  packageId: string;
  generatedAt: string;
  summary: {
    status: DeliveryArtifactStatus;
    ready: number;
    attention: number;
    missing: number;
  };
  artifacts: DeliveryPackageArtifact[];
}

interface DeliveryPackageInput {
  overview: DashboardOverview;
  releaseReadiness: { summary: ReleaseReadinessSummary; gates: ReleaseReadinessGate[] } | null;
  evidenceAuditSummary: EvidenceAuditSummary;
  latestReport: Report | null;
  auditLogs: AuditLog[];
  lastSyncedAt: string | null;
  computeModuleCount: number;
  generatedAt?: Date;
}

function packageStatus(statuses: DeliveryArtifactStatus[]): DeliveryArtifactStatus {
  if (statuses.includes("missing")) return "missing";
  if (statuses.includes("attention")) return "attention";
  return "ready";
}

function releaseStatusToArtifactStatus(status?: string): DeliveryArtifactStatus {
  if (status === "pass") return "ready";
  if (status === "warn") return "attention";
  return "missing";
}

export function buildDeliveryPackageManifest(input: DeliveryPackageInput): DeliveryPackageManifest {
  const generatedAt = input.generatedAt ?? new Date();
  const readinessStatus = releaseStatusToArtifactStatus(input.releaseReadiness?.summary.status);
  const latestReportStatus: DeliveryArtifactStatus = input.latestReport ? "ready" : "missing";
  const evidenceStatus: DeliveryArtifactStatus =
    input.evidenceAuditSummary.incompleteEvidence === 0
      ? "ready"
      : input.evidenceAuditSummary.readyForReview > 0
        ? "attention"
        : "missing";
  const auditStatus: DeliveryArtifactStatus = input.auditLogs.length > 0 ? "ready" : "attention";
  const controlExecutionSummary = buildControlExecutionAuditSummary(input.auditLogs);
  const controlExecutionStatus: DeliveryArtifactStatus =
    controlExecutionSummary.withGatewayEvidence > 0 && controlExecutionSummary.fail === 0
      ? controlExecutionSummary.degraded > 0
        ? "attention"
        : "ready"
      : "attention";
  const syncStatus: DeliveryArtifactStatus = input.lastSyncedAt ? "ready" : "attention";
  const topologyStatus: DeliveryArtifactStatus =
    input.overview.site.itCapacityMw >= 125 && input.computeModuleCount > 0 ? "ready" : "attention";
  const archiveStatus: DeliveryArtifactStatus =
    input.latestReport?.archiveSyncStatus === "synced" ? "ready" : input.latestReport ? "attention" : "missing";
  const metricTrust = buildMetricTrustSummary(input.overview, generatedAt);
  const metricTrustStatus: DeliveryArtifactStatus =
    metricTrust.counts.unavailable === 0 && metricTrust.counts.estimated === 0 ? "ready" : "attention";

  const artifacts: DeliveryPackageArtifact[] = [
    {
      id: "release-readiness",
      label: "交付就绪门禁 / Launch Readiness Gates",
      status: readinessStatus,
      evidence: input.releaseReadiness
        ? `pass=${input.releaseReadiness.summary.pass}, warn=${input.releaseReadiness.summary.warn}, fail=${input.releaseReadiness.summary.fail}`
        : "尚未读取交付门禁。",
      action: readinessStatus === "ready" ? "可纳入交付包。" : "先处理 fail 项，warn 项需在交付说明中标注。"
    },
    {
      id: "latest-report",
      label: "报告中心 / Report Center",
      status: latestReportStatus,
      evidence: input.latestReport ? `${input.latestReport.title} · ${input.latestReport.type}` : "尚未生成日报/风险/容量报告。",
      action: input.latestReport ? "报告可归档或导出。" : "先生成风险报告或容量报告。"
    },
    {
      id: "evidence-closure",
      label: "工单证据闭环 / Evidence Closure",
      status: evidenceStatus,
      evidence: `平均完成度 ${input.evidenceAuditSummary.averageCompletionPercent}% · 缺失 ${input.evidenceAuditSummary.incompleteEvidence} · 可复核 ${input.evidenceAuditSummary.readyForReview}`,
      action: evidenceStatus === "ready" ? "工单证据可作为交付依据。" : "补齐缺失证据并提交复核。"
    },
    {
      id: "audit-trail",
      label: "安全审计 / Audit Trail",
      status: auditStatus,
      evidence: `${input.auditLogs.length} 条审计记录。`,
      action: auditStatus === "ready" ? "可导出 CSV 作为审计附件。" : "至少完成一次工单/审批/归档动作生成审计链路。"
    },
    {
      id: "control-execution-evidence",
      label: "控制执行证据 / Control Execution Evidence",
      status: controlExecutionStatus,
      evidence: `executions=${controlExecutionSummary.totalExecutions}, gatewayEvidence=${controlExecutionSummary.withGatewayEvidence}, pass=${controlExecutionSummary.pass}, degraded=${controlExecutionSummary.degraded}, fail=${controlExecutionSummary.fail}`,
      action: controlExecutionStatus === "ready" ? "可作为控制执行验收证据。" : "执行带控制票据和第二复核人的 dry-run，并保留网关回执。"
    },
    {
      id: "data-sync",
      label: "页面数据同步 / Data Sync",
      status: syncStatus,
      evidence: input.lastSyncedAt ? `最近同步 ${input.lastSyncedAt}` : "尚无页面同步时间。",
      action: input.lastSyncedAt ? "同步状态可纳入交付记录。" : "执行页面同步后再交付。"
    },
    {
      id: "digital-twin",
      label: "3D 数字孪生 / 3D Digital Twin",
      status: topologyStatus,
      evidence: `${input.overview.site.itCapacityMw}MW · ${input.computeModuleCount} compute modules · ${input.overview.metrics.activeAlarms} active alarms`,
      action: topologyStatus === "ready" ? "可作为旗舰演示模块。" : "先确认 125MW 拓扑和模块数量已加载。"
    },
    {
      id: "metric-trust",
      label: "指标可信度 / Metric Trust",
      status: metricTrustStatus,
      evidence: `可信指标 ${metricTrust.trustworthyPercent}% · 实测 ${metricTrust.counts.measured} · 计算 ${metricTrust.counts.derived} · 估算 ${metricTrust.counts.estimated} · 暂无数据 ${metricTrust.counts.unavailable}`,
      action: metricTrustStatus === "ready" ? "指标口径可纳入验收。" : "交付说明必须标注估算、演示与暂无数据指标，不得作为生产通过结论。"
    },
    {
      id: "delivery-archive",
      label: "本地交付归档 / Local Delivery Archive",
      status: archiveStatus,
      evidence: input.latestReport
        ? `${input.latestReport.archiveSyncStatus ?? "pending"}${input.latestReport.archiveUrl ? ` · ${input.latestReport.archiveUrl}` : ""}`
        : "缺少待归档报告。",
      action: archiveStatus === "ready" ? "归档索引可随 GitHub 发布包交付。" : "生成报告后执行本地归档，并提交到 GitHub 发布包。"
    }
  ];

  const statuses = artifacts.map((artifact) => artifact.status);

  return {
    packageId: `aidc-delivery-${generatedAt.toISOString().slice(0, 10)}`,
    generatedAt: generatedAt.toISOString(),
    summary: {
      status: packageStatus(statuses),
      ready: statuses.filter((status) => status === "ready").length,
      attention: statuses.filter((status) => status === "attention").length,
      missing: statuses.filter((status) => status === "missing").length
    },
    artifacts
  };
}
