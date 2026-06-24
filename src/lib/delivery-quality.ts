import type { DeliveryPackageManifest } from "./delivery-package.ts";
import type { EvidenceAuditSummary } from "./evidence-audit.ts";
import type { ManagementSummary } from "./management-metrics.ts";
import type { OperationalCorrelationSummary } from "./operational-correlation.ts";
import type { ReleaseReadinessGate, ReleaseReadinessSummary } from "./release-readiness-policy.ts";

export type DeliveryQualityStatus = "ready" | "attention" | "blocked";

export interface DeliveryQualityDimension {
  id: string;
  label: string;
  score: number;
  status: DeliveryQualityStatus;
  evidence: string;
  action: string;
}

export interface DeliveryQualityAssessment {
  score: number;
  status: DeliveryQualityStatus;
  dimensions: DeliveryQualityDimension[];
  accelerationActions: string[];
  summary: {
    ready: number;
    attention: number;
    blocked: number;
  };
}

interface DeliveryQualityInput {
  releaseReadiness: { summary: ReleaseReadinessSummary; gates: ReleaseReadinessGate[] } | null;
  deliveryPackage: DeliveryPackageManifest;
  evidenceAuditSummary: EvidenceAuditSummary;
  managementSummary: ManagementSummary;
  correlationSummary: OperationalCorrelationSummary;
}

const weights: Record<string, number> = {
  readiness: 0.24,
  package: 0.2,
  evidence: 0.2,
  management: 0.2,
  correlation: 0.16
};

export function buildDeliveryQualityAssessment(input: DeliveryQualityInput): DeliveryQualityAssessment {
  const dimensions = [
    readinessDimension(input.releaseReadiness),
    packageDimension(input.deliveryPackage),
    evidenceDimension(input.evidenceAuditSummary),
    managementDimension(input.managementSummary),
    correlationDimension(input.correlationSummary)
  ];
  const score = clampScore(
    dimensions.reduce((sum, dimension) => sum + dimension.score * (weights[dimension.id] ?? 0), 0)
  );
  const status = score >= 85 && dimensions.every((dimension) => dimension.status === "ready")
    ? "ready"
    : score >= 70 && dimensions.filter((dimension) => dimension.status === "blocked").length === 0
      ? "attention"
      : "blocked";

  const summary = {
    ready: dimensions.filter((dimension) => dimension.status === "ready").length,
    attention: dimensions.filter((dimension) => dimension.status === "attention").length,
    blocked: dimensions.filter((dimension) => dimension.status === "blocked").length
  };

  return {
    score,
    status,
    dimensions,
    summary,
    accelerationActions: dimensions
      .filter((dimension) => dimension.status !== "ready")
      .sort((a, b) => a.score - b.score)
      .slice(0, 4)
      .map((dimension) => `${dimension.label}: ${dimension.action}`)
  };
}

function readinessDimension(readiness: DeliveryQualityInput["releaseReadiness"]): DeliveryQualityDimension {
  if (!readiness) {
    return {
      id: "readiness",
      label: "交付门禁",
      score: 0,
      status: "blocked",
      evidence: "尚未读取交付就绪门禁。",
      action: "先刷新交付门禁，确认 fail/warn 项。"
    };
  }

  const score = clampScore(100 - readiness.summary.fail * 35 - readiness.summary.warn * 9);
  return {
    id: "readiness",
    label: "交付门禁",
    score,
    status: statusFromScore(score, readiness.summary.fail > 0),
    evidence: `pass=${readiness.summary.pass}, warn=${readiness.summary.warn}, fail=${readiness.summary.fail}`,
    action: readiness.summary.fail > 0 ? "优先清零 fail 项，再处理 warn 项。" : "保持门禁自动校验，交付说明标注 warn 项。"
  };
}

function packageDimension(deliveryPackage: DeliveryPackageManifest): DeliveryQualityDimension {
  const total = deliveryPackage.artifacts.length || 1;
  const score = clampScore(((deliveryPackage.summary.ready * 100) + (deliveryPackage.summary.attention * 65)) / total);
  return {
    id: "package",
    label: "交付包完整度",
    score,
    status: statusFromScore(score, deliveryPackage.summary.missing > 0),
    evidence: `ready=${deliveryPackage.summary.ready}, attention=${deliveryPackage.summary.attention}, missing=${deliveryPackage.summary.missing}`,
    action: deliveryPackage.summary.missing > 0 ? "补齐缺失 artifact，重新生成发布包。" : "将交付包随 GitHub Actions artifact 固化。"
  };
}

function evidenceDimension(evidence: EvidenceAuditSummary): DeliveryQualityDimension {
  const score = clampScore(evidence.averageCompletionPercent - evidence.incompleteEvidence * 8 + evidence.readyForReview * 2);
  return {
    id: "evidence",
    label: "证据闭环",
    score,
    status: statusFromScore(score, evidence.incompleteEvidence > 0 && evidence.readyForReview === 0),
    evidence: `平均完成度 ${evidence.averageCompletionPercent}% · 缺失 ${evidence.incompleteEvidence} · 可复核 ${evidence.readyForReview}`,
    action: evidence.incompleteEvidence > 0 ? "补齐缺失证据，至少提交一张工单复核。" : "导出审计 CSV 并纳入交付附件。"
  };
}

function managementDimension(management: ManagementSummary): DeliveryQualityDimension {
  const hasBlockingSla = management.activeSlaBreaches > 0;
  return {
    id: "management",
    label: "管理闭环",
    score: management.score,
    status: statusFromScore(management.score, hasBlockingSla),
    evidence: `SLA超时=${management.activeSlaBreaches}, 临期=${management.dueSoonItems}, 责任覆盖=${management.ownerCoveragePercent}%`,
    action: hasBlockingSla ? "先处理 SLA 超时项，明确复核人与升级路径。" : "维持每日管理检查点和审批队列清理。"
  };
}

function correlationDimension(correlation: OperationalCorrelationSummary): DeliveryQualityDimension {
  const orphanCount = correlation.orphanAlarms + correlation.orphanWorkOrders;
  const score = clampScore(correlation.averageCoveragePercent - orphanCount * 12);
  return {
    id: "correlation",
    label: "关联链路",
    score,
    status: statusFromScore(score, orphanCount > 1),
    evidence: `平均覆盖 ${correlation.averageCoveragePercent}% · 孤立告警 ${correlation.orphanAlarms} · 孤立工单 ${correlation.orphanWorkOrders}`,
    action: orphanCount > 0 ? "绑定孤立告警/工单到容量风险、控制建议或案例库。" : "保持链路随新增告警自动复核。"
  };
}

function statusFromScore(score: number, blocked: boolean): DeliveryQualityStatus {
  if (blocked || score < 70) return "blocked";
  if (score < 85) return "attention";
  return "ready";
}

function clampScore(value: number) {
  return Math.max(0, Math.min(100, Math.round(value)));
}
