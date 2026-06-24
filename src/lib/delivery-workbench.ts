import type { DeliveryActionPlan } from "./delivery-action-plan";
import type { DeliveryPackageArtifact, DeliveryPackageManifest } from "./delivery-package";
import type { OperationsSop, OperationsSopSection } from "./operations-sop";
import type { ReleaseAcceptanceChecklist, ReleaseAcceptanceItem } from "./release-acceptance";

export type DeliveryDetailTone = "ready" | "attention" | "missing";

export interface DeliveryDetail {
  id: string;
  title: string;
  source: string;
  status: string;
  tone: DeliveryDetailTone;
  owner: string;
  evidence: string;
  action: string;
  meta: string;
  checks: string[];
  targetSection: string;
  targetLabel: string;
}

export function buildDeliveryDetails(manifest: DeliveryPackageManifest, checklist: ReleaseAcceptanceChecklist, sop: OperationsSop, actionPlan: DeliveryActionPlan): DeliveryDetail[] {
  return [
    ...manifest.artifacts.map(artifactDetail),
    ...actionPlan.items.map((item): DeliveryDetail => ({
      id: detailId("action", item.id),
      title: item.title,
      source: "ACTION / 行动项",
      status: item.status,
      tone: item.status === "blocked" ? "missing" : item.status === "attention" ? "attention" : "ready",
      owner: item.owner,
      evidence: item.evidence,
      action: item.action,
      meta: `${item.priority} · ${item.source} · ${new Date(item.dueAt).toLocaleString("zh-CN")}`,
      checks: [`${item.dueInHours} 小时内完成`, "完成后重新生成交付质量评估", "必要时导出行动计划作为责任闭环附件"],
      targetSection: actionTargetSection(item.id),
      targetLabel: actionTargetLabel(item.id)
    })),
    ...checklist.items.map(acceptanceDetail),
    ...sop.sections.map(sopDetail)
  ];
}

export function detailId(source: string, id: string) {
  return `${source}:${id}`;
}

function artifactDetail(artifact: DeliveryPackageArtifact): DeliveryDetail {
  return {
    id: detailId("artifact", artifact.id),
    title: artifact.label,
    source: "ARTIFACT / 交付物",
    status: artifact.status,
    tone: artifact.status,
    owner: ownerForArtifact(artifact.id),
    evidence: artifact.evidence,
    action: artifact.action,
    meta: `artifact=${artifact.id}`,
    checks: [],
    targetSection: artifactTargetSection(artifact.id),
    targetLabel: artifactTargetLabel(artifact.id)
  };
}

function acceptanceDetail(item: ReleaseAcceptanceItem): DeliveryDetail {
  return {
    id: detailId("acceptance", item.id),
    title: item.label,
    source: "ACCEPTANCE / 验收项",
    status: item.status,
    tone: item.status,
    owner: item.owner,
    evidence: item.evidence,
    action: item.action,
    meta: `phase=${item.phase}`,
    checks: ["确认责任人", "确认证据位置", "确认状态可解释", "交付前重新导出验收清单"],
    targetSection: acceptanceTargetSection(item),
    targetLabel: acceptanceTargetLabel(item)
  };
}

function sopDetail(section: OperationsSopSection): DeliveryDetail {
  return {
    id: detailId("sop", section.id),
    title: section.title,
    source: "SOP / 值班流程",
    status: section.severity,
    tone: section.severity === "critical" ? "missing" : section.severity === "watch" ? "attention" : "ready",
    owner: section.owner,
    evidence: section.escalation,
    action: section.severity === "normal" ? "按标准值班流程执行，并保留导出证据。" : "先处理未完成项，再进入对外交付或演示窗口。",
    meta: `window=${section.id}`,
    checks: section.checks,
    targetSection: sopTargetSection(section.id),
    targetLabel: sopTargetLabel(section.id)
  };
}

function ownerForArtifact(id: string) {
  if (id.includes("audit") || id.includes("control")) return "安全与审计 / Security & Audit";
  if (id.includes("report") || id.includes("archive")) return "交付负责人 / Delivery Owner";
  if (id.includes("evidence") || id.includes("twin")) return "运维负责人 / Operations Manager";
  return "项目负责人 / Project Lead";
}

function artifactTargetSection(id: string) {
  if (id === "release-readiness") return "delivery";
  if (id === "evidence-closure") return "workorders";
  if (id === "audit-trail") return "audit";
  if (id === "control-execution-evidence") return "control";
  if (id === "digital-twin") return "digital-twin";
  if (id === "data-sync") return "overview";
  return "reports";
}

function artifactTargetLabel(id: string) {
  const labels: Record<string, string> = {
    "release-readiness": "交付门禁",
    "evidence-closure": "工单闭环",
    "audit-trail": "审计日志",
    "control-execution-evidence": "控制审批",
    "digital-twin": "3D孪生",
    "data-sync": "首页同步"
  };
  return labels[id] ?? "报表中心";
}

function actionTargetSection(id: string) {
  if (id.includes("readiness")) return "delivery";
  if (id.includes("evidence") || id.includes("management")) return "workorders";
  if (id.includes("correlation")) return "alarms";
  if (id.includes("package") || id.includes("report") || id.includes("archive")) return "reports";
  return "delivery";
}

function actionTargetLabel(id: string) {
  const section = actionTargetSection(id);
  const labels: Record<string, string> = {
    delivery: "交付门禁",
    workorders: "工单闭环",
    alarms: "告警中心",
    reports: "报表中心"
  };
  return labels[section] ?? "交付门禁";
}

function acceptanceTargetSection(item: ReleaseAcceptanceItem) {
  if (item.id.includes("audit") || item.phase === "risk") return "audit";
  if (item.id.includes("control")) return "control";
  if (item.id.includes("evidence")) return "workorders";
  if (item.id.includes("twin")) return "digital-twin";
  if (item.phase === "preflight") return "delivery";
  return "reports";
}

function acceptanceTargetLabel(item: ReleaseAcceptanceItem) {
  const section = acceptanceTargetSection(item);
  const labels: Record<string, string> = {
    audit: "审计日志",
    control: "控制审批",
    workorders: "工单闭环",
    "digital-twin": "3D孪生",
    delivery: "交付门禁",
    reports: "报表中心"
  };
  return labels[section] ?? "报表中心";
}

function sopTargetSection(id: string) {
  if (id.includes("demo")) return "digital-twin";
  if (id.includes("handover")) return "reports";
  if (id.includes("risk")) return "audit";
  return "delivery";
}

function sopTargetLabel(id: string) {
  const section = sopTargetSection(id);
  const labels: Record<string, string> = {
    "digital-twin": "3D孪生",
    reports: "报表中心",
    audit: "审计日志",
    delivery: "交付门禁"
  };
  return labels[section] ?? "交付门禁";
}
