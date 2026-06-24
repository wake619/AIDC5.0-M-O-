import { formatControlExecutionEvidence, type ControlExecutionEvidence, type ControlExecutionRecord } from "./control-execution-evidence.ts";
import type { AuditLog } from "./types";

export interface ControlExecutionAuditSummary {
  totalExecutions: number;
  withGatewayEvidence: number;
  pass: number;
  degraded: number;
  fail: number;
  latestExecutedAt: string | null;
  latestEvidenceLines: string[];
}

type RollbackAdapterStatus = "rejected" | "failed" | "timeout";

export interface ControlRollbackAuditSummary {
  totalRollbackTriggers: number;
  latestTriggeredAt: string | null;
  latestEvidenceLines: string[];
  adapterStatuses: Record<RollbackAdapterStatus, number>;
  recommendedActions: string[];
}

function isControlExecutionEvidence(value: unknown): value is ControlExecutionEvidence {
  if (!value || typeof value !== "object") return false;
  const candidate = value as Partial<ControlExecutionEvidence>;
  return (
    typeof candidate.actor === "string" &&
    typeof candidate.targetAssetId === "string" &&
    typeof candidate.rollbackPlan === "string" &&
    (candidate.safetyStatus === "pass" || candidate.safetyStatus === "degraded" || candidate.safetyStatus === "fail") &&
    Array.isArray(candidate.safetyFindings)
  );
}

function controlExecutionRecordFromAudit(log: AuditLog): ControlExecutionRecord | null {
  if (log.action !== "control.recommendation.execute") return null;
  const evidence = log.detail.evidence;
  if (!isControlExecutionEvidence(evidence)) return null;
  const mode = log.detail.gateway === "external-adapter" ? "external-adapter" : "dry-run";
  return {
    status: evidence.safetyStatus === "fail" ? "blocked" : "allowed",
    mode,
    message: typeof log.detail.result === "string" ? log.detail.result : "Control execution audited.",
    evidence
  };
}

export function buildControlExecutionAuditSummary(auditLogs: AuditLog[]): ControlExecutionAuditSummary {
  const executionLogs = auditLogs.filter((log) => log.action === "control.recommendation.execute");
  const records = executionLogs
    .map((log) => ({ log, record: controlExecutionRecordFromAudit(log) }))
    .filter((item): item is { log: AuditLog; record: ControlExecutionRecord } => item.record !== null)
    .sort((a, b) => Date.parse(b.log.createdAt) - Date.parse(a.log.createdAt));

  const latest = records[0]?.record ?? null;

  return {
    totalExecutions: executionLogs.length,
    withGatewayEvidence: records.length,
    pass: records.filter((item) => item.record.evidence.safetyStatus === "pass").length,
    degraded: records.filter((item) => item.record.evidence.safetyStatus === "degraded").length,
    fail: records.filter((item) => item.record.evidence.safetyStatus === "fail").length,
    latestExecutedAt: records[0]?.log.createdAt ?? null,
    latestEvidenceLines: latest ? formatControlExecutionEvidence(latest) : []
  };
}

function isRollbackAdapterStatus(status?: string): status is RollbackAdapterStatus {
  return status === "rejected" || status === "failed" || status === "timeout";
}

function isRollbackRecord(record: ControlExecutionRecord) {
  return record.mode === "external-adapter" && (record.evidence.rollbackTriggered === true || isRollbackAdapterStatus(record.evidence.adapterStatus));
}

export function buildControlRollbackAuditSummary(auditLogs: AuditLog[]): ControlRollbackAuditSummary {
  const rollbackRecords = auditLogs
    .map((log) => ({ log, record: controlExecutionRecordFromAudit(log) }))
    .filter((item): item is { log: AuditLog; record: ControlExecutionRecord } => item.record !== null && isRollbackRecord(item.record))
    .sort((a, b) => Date.parse(b.log.createdAt) - Date.parse(a.log.createdAt));
  const latest = rollbackRecords[0] ?? null;
  const adapterStatuses: Record<RollbackAdapterStatus, number> = { rejected: 0, failed: 0, timeout: 0 };

  rollbackRecords.forEach(({ record }) => {
    if (isRollbackAdapterStatus(record.evidence.adapterStatus)) adapterStatuses[record.evidence.adapterStatus] += 1;
  });

  return {
    totalRollbackTriggers: rollbackRecords.length,
    latestTriggeredAt: latest?.log.createdAt ?? null,
    latestEvidenceLines: latest ? formatControlExecutionEvidence(latest.record) : [],
    adapterStatuses,
    recommendedActions: [
      "冻结同一资产、机柜、供电或液冷链路的后续控制窗口。",
      "按 rollbackPlan 恢复任务调度、泵组频率或负载策略，并复核现场遥测。",
      "归档控制网关证据、HMAC 签名、防重放校验、Adapter 回执和审计 CSV。"
    ]
  };
}

export function renderControlExecutionAuditSummaryMarkdown(summary: ControlExecutionAuditSummary) {
  const lines = [
    `控制执行审计：total=${summary.totalExecutions}, gatewayEvidence=${summary.withGatewayEvidence}, pass=${summary.pass}, degraded=${summary.degraded}, fail=${summary.fail}`
  ];

  if (summary.latestExecutedAt && summary.latestEvidenceLines.length) {
    lines.push(`最近执行：${summary.latestExecutedAt}`);
    lines.push(...summary.latestEvidenceLines.map((line) => `- ${line}`));
  } else if (summary.totalExecutions > 0) {
    lines.push("存在控制执行审计，但缺少结构化网关证据。");
  } else {
    lines.push("尚无控制执行审计；交付演示前需完成一次带票据和双人复核的 dry-run。");
  }

  return lines.join("\n");
}

export function renderControlRollbackAuditSummaryMarkdown(summary: ControlRollbackAuditSummary) {
  const lines = [
    `外部控制回滚触发：total=${summary.totalRollbackTriggers}, rejected=${summary.adapterStatuses.rejected}, failed=${summary.adapterStatuses.failed}, timeout=${summary.adapterStatuses.timeout}`
  ];

  if (summary.latestTriggeredAt && summary.latestEvidenceLines.length) {
    lines.push(`最近触发：${summary.latestTriggeredAt}`);
    lines.push(...summary.latestEvidenceLines.map((line) => `- ${line}`));
    lines.push("处置要求：");
    lines.push(...summary.recommendedActions.map((action) => `- ${action}`));
  } else {
    lines.push("未发现 external-adapter rejected/failed/timeout 或 rollbackTriggered 记录；真实 Adapter 上线前仍需随交付包附带回滚 SOP。");
  }

  return lines.join("\n");
}
