import type { OpsWorkspaceId } from "./ops-workspace.ts";

export type OpsDeliveryScenarioId = "executive-briefing" | "shift-response" | "governance-review" | "acceptance-handoff";

export interface OpsDeliveryScenarioStep {
  label: string;
  sectionId: string;
  outcome: string;
}

export interface OpsDeliveryScenario {
  id: OpsDeliveryScenarioId;
  title: string;
  titleEn: string;
  audience: string;
  intent: string;
  primaryAction: string;
  workspaceId: OpsWorkspaceId;
  entrySection: string;
  steps: OpsDeliveryScenarioStep[];
}

export const opsDeliveryScenarios: OpsDeliveryScenario[] = [
  {
    id: "executive-briefing",
    title: "领导汇报",
    titleEn: "Executive Briefing",
    audience: "管理层 / 业主方",
    intent: "用最短路径说明系统态势、交付门禁和数字孪生价值。",
    primaryAction: "进入汇报视图",
    workspaceId: "command",
    entrySection: "overview",
    steps: [
      { label: "经营驾驶舱", sectionId: "overview", outcome: "先看 PUE、负载、告警、工单总览。" },
      { label: "交付门禁", sectionId: "delivery", outcome: "确认当前是否存在上线阻断。" },
      { label: "数字孪生", sectionId: "digital-twin", outcome: "展示 3D 定位和告警联动能力。" },
      { label: "报告归档", sectionId: "reports", outcome: "落到本地交付包和报告证据。" }
    ]
  },
  {
    id: "shift-response",
    title: "值班处置",
    titleEn: "Shift Response",
    audience: "值班工程师 / 一线运维",
    intent: "从告警进入工单、控制审批和处置证据，减少操作跳转成本。",
    primaryAction: "进入处置视图",
    workspaceId: "governance",
    entrySection: "alarms",
    steps: [
      { label: "遥测趋势", sectionId: "monitoring", outcome: "先确认点位波动和趋势。" },
      { label: "告警处置", sectionId: "alarms", outcome: "确认告警、派发工单、生成建议。" },
      { label: "工单复核", sectionId: "workorders", outcome: "补齐证据并提交复核。" },
      { label: "控制审批", sectionId: "control", outcome: "审批后模拟执行并留存审计。" }
    ]
  },
  {
    id: "governance-review",
    title: "管理评审",
    titleEn: "Governance Review",
    audience: "运维经理 / 质量负责人",
    intent: "围绕容量、能效、风险、事件、变更和 PPM 评估制度执行质量。",
    primaryAction: "进入评审视图",
    workspaceId: "resources",
    entrySection: "capacity-management",
    steps: [
      { label: "容量管理", sectionId: "capacity-management", outcome: "复核容量缺口和资源利用率。" },
      { label: "能效管理", sectionId: "energy-efficiency", outcome: "核对 PUE、DCiE 和节能动作。" },
      { label: "风险管理", sectionId: "risks", outcome: "检查高风险项和控制策略。" },
      { label: "PPM维护", sectionId: "ppm", outcome: "确认计划维护覆盖和问题改进。" }
    ]
  },
  {
    id: "acceptance-handoff",
    title: "交付验收",
    titleEn: "Acceptance Handoff",
    audience: "交付经理 / 审计与验收方",
    intent: "从证据、知识图谱、报告和审计证明系统可交付、可追溯。",
    primaryAction: "进入验收视图",
    workspaceId: "closure",
    entrySection: "workorders",
    steps: [
      { label: "工单证据", sectionId: "workorders", outcome: "验证关闭条件和证据齐套。" },
      { label: "知识体系", sectionId: "knowledge", outcome: "查看 50 张本地交付图谱资产。" },
      { label: "报告归档", sectionId: "reports", outcome: "导出交付包、SOP 和行动计划。" },
      { label: "安全审计", sectionId: "audit", outcome: "导出关键操作审计证据。" }
    ]
  }
];

const scenarioById = new Map(opsDeliveryScenarios.map((scenario) => [scenario.id, scenario]));

export function getDeliveryScenarioById(scenarioId: OpsDeliveryScenarioId): OpsDeliveryScenario {
  return scenarioById.get(scenarioId) ?? opsDeliveryScenarios[0];
}

export function scenarioIncludesSection(scenarioId: OpsDeliveryScenarioId, sectionId: string): boolean {
  return getDeliveryScenarioById(scenarioId).steps.some((step) => step.sectionId === sectionId);
}

export function findDeliveryScenarioBySection(sectionId: string, currentScenarioId?: OpsDeliveryScenarioId): OpsDeliveryScenario {
  if (currentScenarioId && scenarioIncludesSection(currentScenarioId, sectionId)) {
    return getDeliveryScenarioById(currentScenarioId);
  }

  return (
    opsDeliveryScenarios.find((scenario) => scenario.entrySection === sectionId) ??
    opsDeliveryScenarios.find((scenario) => scenario.steps.some((step) => step.sectionId === sectionId)) ??
    opsDeliveryScenarios[0]
  );
}
