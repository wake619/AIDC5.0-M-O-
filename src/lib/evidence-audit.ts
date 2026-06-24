import type { AuditLog, WorkOrder } from "./types";
import { buildEvidenceClosureSummary } from "./work-order-policy.ts";

export interface EvidenceAuditSummary {
  totalWorkOrders: number;
  openWorkOrders: number;
  readyForReview: number;
  closedWorkOrders: number;
  incompleteEvidence: number;
  averageCompletionPercent: number;
  evidenceUpdateEvents: number;
  reviewEvents: number;
  closeEvents: number;
  missingEvidence: Array<{
    id: string;
    title: string;
    missing: string[];
    completionPercent: number;
  }>;
}

export function buildEvidenceAuditSummary(workOrders: WorkOrder[], auditLogs: AuditLog[] = []): EvidenceAuditSummary {
  const evidenceSummaries = workOrders.map((order) => ({
    order,
    summary: buildEvidenceClosureSummary(order)
  }));
  const totalWorkOrders = workOrders.length;
  const averageCompletionPercent =
    totalWorkOrders === 0
      ? 100
      : Math.round(evidenceSummaries.reduce((sum, item) => sum + item.summary.completionPercent, 0) / totalWorkOrders);

  return {
    totalWorkOrders,
    openWorkOrders: workOrders.filter((order) => order.status !== "closed").length,
    readyForReview: evidenceSummaries.filter(({ order, summary }) => order.status !== "closed" && summary.isComplete).length,
    closedWorkOrders: workOrders.filter((order) => order.status === "closed").length,
    incompleteEvidence: evidenceSummaries.filter((item) => !item.summary.isComplete).length,
    averageCompletionPercent,
    evidenceUpdateEvents: auditLogs.filter((log) => log.action === "work_order.evidence_update").length,
    reviewEvents: auditLogs.filter(
      (log) => log.action === "work_order.status_update" && (log.detail as { to?: unknown }).to === "pending_review"
    ).length,
    closeEvents: auditLogs.filter((log) => log.action === "work_order.close").length,
    missingEvidence: evidenceSummaries
      .filter((item) => !item.summary.isComplete)
      .map(({ order, summary }) => ({
        id: order.id,
        title: order.title,
        missing: summary.missing,
        completionPercent: summary.completionPercent
      }))
  };
}

export function renderEvidenceAuditSummaryMarkdown(summary: EvidenceAuditSummary) {
  const lines = [
    `工单总数 ${summary.totalWorkOrders}，未关闭 ${summary.openWorkOrders}，可复核 ${summary.readyForReview}，已关闭 ${summary.closedWorkOrders}。`,
    `平均证据完成度 ${summary.averageCompletionPercent}%，证据更新 ${summary.evidenceUpdateEvents} 次，提交复核 ${summary.reviewEvents} 次，关闭 ${summary.closeEvents} 次。`
  ];

  if (summary.missingEvidence.length > 0) {
    lines.push(
      "缺失证据：",
      ...summary.missingEvidence.map((item) => `- ${item.id} ${item.title}: ${item.completionPercent}% · 缺少 ${item.missing.join("、")}`)
    );
  } else {
    lines.push("所有工单证据已齐套。");
  }

  return lines.join("\n");
}
