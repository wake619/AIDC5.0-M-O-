import type { WorkOrder, WorkOrderStatus } from "./types";

const allStatuses: WorkOrderStatus[] = ["open", "in_progress", "pending_review", "closed"];

export function canTransition(from: WorkOrderStatus, to: WorkOrderStatus) {
  if (from === to) return true;
  if (from === "closed") return false;

  switch (from) {
    case "open":
      return to === "in_progress";
    case "in_progress":
      return to === "pending_review";
    case "pending_review":
      return to === "closed" || to === "in_progress";
    default:
      return false;
  }
}

export function allowedNextStatuses(from: WorkOrderStatus): WorkOrderStatus[] {
  return allStatuses.filter((status) => status !== from && canTransition(from, status));
}

export function normalizeEvidence(submitted: string[], required: string[]) {
  const requiredSet = new Set(required);
  const cleaned = submitted.map((item) => item.trim()).filter(Boolean);
  return Array.from(new Set(cleaned)).filter((item) => requiredSet.has(item));
}

export function missingEvidence(workOrder: Pick<WorkOrder, "evidenceRequired" | "evidenceSubmitted">) {
  return workOrder.evidenceRequired.filter((item) => !workOrder.evidenceSubmitted.includes(item));
}

export function missingEvidenceFromSubmission(workOrder: Pick<WorkOrder, "evidenceRequired">, submitted: string[]) {
  const normalized = normalizeEvidence(submitted, workOrder.evidenceRequired);
  return workOrder.evidenceRequired.filter((item) => !normalized.includes(item));
}

export function validateEvidence(workOrder: Pick<WorkOrder, "evidenceRequired" | "evidenceSubmitted">) {
  const missing = missingEvidence(workOrder);
  return {
    ok: missing.length === 0,
    missing
  };
}

export function buildEvidenceClosureSummary(
  workOrder: Pick<WorkOrder, "evidenceRequired" | "evidenceSubmitted">,
  submitted: string[] = workOrder.evidenceSubmitted
) {
  const normalized = normalizeEvidence(submitted, workOrder.evidenceRequired);
  const missing = workOrder.evidenceRequired.filter((item) => !normalized.includes(item));
  const requiredCount = workOrder.evidenceRequired.length;
  const submittedCount = normalized.length;
  const completionPercent = requiredCount === 0 ? 100 : Math.round((submittedCount / requiredCount) * 100);

  return {
    requiredCount,
    submittedCount,
    missing,
    completionPercent,
    isComplete: missing.length === 0
  };
}
