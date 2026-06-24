import type { ControlRecommendation, UserRole } from "./types";

export interface ControlExecutionEvidence {
  role: UserRole;
  actor: string;
  recommendationStatus: ControlRecommendation["status"];
  targetAssetId: string;
  rackId?: string;
  rackPowerBeforeKw?: number;
  rackPowerAfterKw?: number;
  assetLoadBeforeKw?: number;
  assetLoadAfterKw?: number;
  ticketId?: string;
  secondApprover?: string;
  safetyStatus: "pass" | "degraded" | "fail";
  safetyFindings: string[];
  rollbackPlan: string;
  adapterRequestId?: string;
  adapterStatus?: "accepted" | "rejected" | "failed" | "timeout";
  adapterMessage?: string;
  rollbackTriggered?: boolean;
}

export interface ControlExecutionRecord {
  status: "allowed" | "blocked";
  mode: "dry-run" | "external-adapter";
  message: string;
  evidence: ControlExecutionEvidence;
}

function formatKwChange(label: string, before?: number, after?: number) {
  if (before === undefined || after === undefined) return null;
  const delta = Number((after - before).toFixed(1));
  return `${label} ${before}kW → ${after}kW（${delta >= 0 ? "+" : ""}${delta}kW）`;
}

export function formatControlExecutionEvidence(record: ControlExecutionRecord) {
  const { evidence } = record;
  const lines = [
    `${record.mode} · safety=${evidence.safetyStatus} · ${record.status}`,
    `票据 ${evidence.ticketId ?? "未提供"} · 第二复核 ${evidence.secondApprover ?? "未提供"}`,
    `目标 ${evidence.targetAssetId}${evidence.rackId ? ` · 机柜 ${evidence.rackId}` : ""}`,
    formatKwChange("机柜功率", evidence.rackPowerBeforeKw, evidence.rackPowerAfterKw),
    formatKwChange("资产负载", evidence.assetLoadBeforeKw, evidence.assetLoadAfterKw),
    evidence.adapterStatus
      ? `Adapter ${evidence.adapterStatus} · ${evidence.adapterRequestId ?? "no-request-id"}${evidence.adapterMessage ? ` · ${evidence.adapterMessage}` : ""}`
      : null,
    evidence.rollbackTriggered ? "已触发或要求回滚 / Rollback required" : null,
    `回退预案：${evidence.rollbackPlan}`
  ].filter((line): line is string => Boolean(line));

  if (evidence.safetyFindings.length) {
    lines.push(`安全发现：${evidence.safetyFindings.join("；")}`);
  }

  return lines;
}
