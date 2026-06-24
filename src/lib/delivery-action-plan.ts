import type { DeliveryQualityAssessment, DeliveryQualityStatus } from "./delivery-quality";
import type { ReleaseAcceptanceChecklist } from "./release-acceptance";

export type DeliveryActionPriority = "P0" | "P1" | "P2";

export interface DeliveryActionItem {
  id: string;
  priority: DeliveryActionPriority;
  source: "quality" | "acceptance" | "stabilization";
  title: string;
  owner: string;
  status: DeliveryQualityStatus;
  dueInHours: number;
  dueAt: string;
  evidence: string;
  action: string;
}

export interface DeliveryActionPlan {
  generatedAt: string;
  status: DeliveryQualityStatus;
  summary: {
    total: number;
    p0: number;
    p1: number;
    p2: number;
    blocked: number;
    attention: number;
    ready: number;
  };
  items: DeliveryActionItem[];
}

interface DeliveryActionPlanInput {
  deliveryQuality: DeliveryQualityAssessment;
  acceptanceChecklist: ReleaseAcceptanceChecklist;
  generatedAt?: string;
}

const ownerByDimension: Record<string, string> = {
  readiness: "项目负责人 / Project Lead",
  package: "交付负责人 / Delivery Owner",
  evidence: "运维负责人 / Operations Manager",
  management: "运维负责人 / Operations Manager",
  correlation: "系统架构负责人 / Solution Architect"
};

export function buildDeliveryActionPlan(input: DeliveryActionPlanInput): DeliveryActionPlan {
  const generatedAt = input.generatedAt ?? input.acceptanceChecklist.generatedAt;
  const generatedDate = new Date(generatedAt);
  const items = [
    ...input.deliveryQuality.dimensions
      .filter((dimension) => dimension.status !== "ready")
      .map<DeliveryActionItem>((dimension) => {
        const priority = priorityForStatus(dimension.status);
        return {
          id: `quality-${dimension.id}`,
          priority,
          source: "quality",
          title: dimension.label,
          owner: ownerByDimension[dimension.id] ?? "交付负责人 / Delivery Owner",
          status: dimension.status,
          dueInHours: dueHoursForPriority(priority),
          dueAt: dueAt(generatedDate, priority),
          evidence: dimension.evidence,
          action: dimension.action
        };
      }),
    ...input.acceptanceChecklist.items
      .filter((item) => item.status !== "ready")
      .map<DeliveryActionItem>((item) => {
        const priority = item.status === "missing" ? "P0" : "P1";
        return {
          id: `acceptance-${item.id}`,
          priority,
          source: "acceptance",
          title: item.label,
          owner: item.owner,
          status: item.status === "missing" ? "blocked" : "attention",
          dueInHours: dueHoursForPriority(priority),
          dueAt: dueAt(generatedDate, priority),
          evidence: item.evidence,
          action: item.action
        };
      })
  ];

  const normalizedItems = (items.length > 0 ? dedupeItems(items) : [buildStabilizationItem(generatedDate)])
    .sort((a, b) => priorityRank(a.priority) - priorityRank(b.priority) || Date.parse(a.dueAt) - Date.parse(b.dueAt));

  return {
    generatedAt,
    status: input.deliveryQuality.status,
    summary: {
      total: normalizedItems.length,
      p0: normalizedItems.filter((item) => item.priority === "P0").length,
      p1: normalizedItems.filter((item) => item.priority === "P1").length,
      p2: normalizedItems.filter((item) => item.priority === "P2").length,
      blocked: normalizedItems.filter((item) => item.status === "blocked").length,
      attention: normalizedItems.filter((item) => item.status === "attention").length,
      ready: normalizedItems.filter((item) => item.status === "ready").length
    },
    items: normalizedItems
  };
}

export function renderDeliveryActionPlanMarkdown(plan: DeliveryActionPlan) {
  const lines = [
    "# AIDC 交付行动计划",
    "",
    `生成时间：${plan.generatedAt}`,
    `状态：${plan.status}`,
    `汇总：total=${plan.summary.total}, P0=${plan.summary.p0}, P1=${plan.summary.p1}, P2=${plan.summary.p2}, blocked=${plan.summary.blocked}, attention=${plan.summary.attention}`,
    ""
  ];

  plan.items.forEach((item) => {
    lines.push(`## ${item.priority} · ${item.title}`);
    lines.push(`- 负责人：${item.owner}`);
    lines.push(`- 截止时间：${item.dueAt}（${item.dueInHours}h）`);
    lines.push(`- 来源：${item.source}`);
    lines.push(`- 状态：${item.status}`);
    lines.push(`- 证据：${item.evidence}`);
    lines.push(`- 动作：${item.action}`);
    lines.push("");
  });

  return lines.join("\n");
}

function buildStabilizationItem(generatedDate: Date): DeliveryActionItem {
  return {
    id: "stabilization-daily-review",
    priority: "P2",
    source: "stabilization",
    title: "交付稳定性复核",
    owner: "交付负责人 / Delivery Owner",
    status: "ready",
    dueInHours: 72,
    dueAt: dueAt(generatedDate, "P2"),
    evidence: "交付质量维度均为 ready。",
    action: "维持每日门禁复跑、审计导出和发布包校验。"
  };
}

function dedupeItems(items: DeliveryActionItem[]) {
  const seen = new Set<string>();
  return items.filter((item) => {
    const key = `${item.owner}:${item.title}:${item.action}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function priorityForStatus(status: DeliveryQualityStatus): DeliveryActionPriority {
  if (status === "blocked") return "P0";
  if (status === "attention") return "P1";
  return "P2";
}

function dueHoursForPriority(priority: DeliveryActionPriority) {
  if (priority === "P0") return 24;
  if (priority === "P1") return 48;
  return 72;
}

function dueAt(base: Date, priority: DeliveryActionPriority) {
  return new Date(base.getTime() + dueHoursForPriority(priority) * 60 * 60 * 1000).toISOString();
}

function priorityRank(priority: DeliveryActionPriority) {
  if (priority === "P0") return 0;
  if (priority === "P1") return 1;
  return 2;
}
