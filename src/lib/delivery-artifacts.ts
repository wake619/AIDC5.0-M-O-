import { buildControlRollbackSop, renderControlRollbackSopMarkdown, type ControlRollbackSop } from "./control-rollback-sop.ts";
import { buildDeliveryActionPlan, renderDeliveryActionPlanMarkdown, type DeliveryActionPlan } from "./delivery-action-plan.ts";
import { buildDeliveryPackageManifest, type DeliveryPackageManifest } from "./delivery-package.ts";
import { buildDeliveryQualityAssessment, type DeliveryQualityAssessment } from "./delivery-quality.ts";
import { buildEvidenceAuditSummary } from "./evidence-audit.ts";
import { buildManagementSummary } from "./management-metrics.ts";
import { buildOperationalCorrelation } from "./operational-correlation.ts";
import { buildOperationsSop, renderOperationsSopMarkdown, type OperationsSop } from "./operations-sop.ts";
import { buildReleaseAcceptanceChecklist, renderReleaseAcceptanceMarkdown, type ReleaseAcceptanceChecklist } from "./release-acceptance.ts";
import type { ReleaseReadinessGate, ReleaseReadinessSummary } from "./release-readiness-policy";
import type { AuditLog, DashboardOverview, Report } from "./types";

export interface DeliveryArtifactsInput {
  overview: DashboardOverview;
  releaseReadiness: { summary: ReleaseReadinessSummary; gates: ReleaseReadinessGate[] } | null;
  latestReport: Report | null;
  auditLogs: AuditLog[];
  lastSyncedAt: string | null;
  computeModuleCount: number;
  generatedAt?: Date;
}

export interface DeliveryArtifacts {
  manifest: DeliveryPackageManifest;
  deliveryQuality: DeliveryQualityAssessment;
  actionPlan: DeliveryActionPlan;
  acceptanceChecklist: ReleaseAcceptanceChecklist;
  operationsSop: OperationsSop;
  controlRollbackSop: ControlRollbackSop;
  markdown: {
    acceptance: string;
    actionPlan: string;
    sop: string;
    rollbackSop: string;
  };
}

export function buildDeliveryArtifacts(input: DeliveryArtifactsInput): DeliveryArtifacts {
  const evidenceAuditSummary = buildEvidenceAuditSummary(input.overview.workOrders, input.auditLogs);
  const generatedAt = input.generatedAt ?? new Date();
  const manifest = buildDeliveryPackageManifest({
    overview: input.overview,
    releaseReadiness: input.releaseReadiness,
    evidenceAuditSummary,
    latestReport: input.latestReport,
    auditLogs: input.auditLogs,
    lastSyncedAt: input.lastSyncedAt,
    computeModuleCount: input.computeModuleCount,
    generatedAt
  });
  const acceptanceChecklist = buildReleaseAcceptanceChecklist(manifest);
  const deliveryQuality = buildDeliveryQualityAssessment({
    releaseReadiness: input.releaseReadiness,
    deliveryPackage: manifest,
    evidenceAuditSummary,
    managementSummary: buildManagementSummary(input.overview, generatedAt),
    correlationSummary: buildOperationalCorrelation(input.overview)
  });
  const actionPlan = buildDeliveryActionPlan({
    deliveryQuality,
    acceptanceChecklist,
    generatedAt: generatedAt.toISOString()
  });
  const operationsSop = buildOperationsSop(acceptanceChecklist);
  const controlRollbackSop = buildControlRollbackSop(manifest);

  return {
    manifest,
    deliveryQuality,
    actionPlan,
    acceptanceChecklist,
    operationsSop,
    controlRollbackSop,
    markdown: {
      acceptance: renderReleaseAcceptanceMarkdown(acceptanceChecklist),
      actionPlan: renderDeliveryActionPlanMarkdown(actionPlan),
      sop: renderOperationsSopMarkdown(operationsSop),
      rollbackSop: renderControlRollbackSopMarkdown(controlRollbackSop)
    }
  };
}
