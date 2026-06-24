import { flattenNavigationSections } from "./ops-navigation.ts";

export type OpsWorkspaceId = "command" | "resources" | "governance" | "closure";

export interface OpsWorkspace {
  id: OpsWorkspaceId;
  title: string;
  titleEn: string;
  intent: string;
  guidance: string;
  defaultSection: string;
  sections: string[];
}

export const opsWorkspaces: OpsWorkspace[] = [
  {
    id: "command",
    title: "指挥总览",
    titleEn: "Command View",
    intent: "先看态势、门禁和数字孪生，避免进入细节前失焦。",
    guidance: "适合汇报开场、管理层快速判断、演示第一屏。",
    defaultSection: "overview",
    sections: ["overview", "delivery", "digital-twin"]
  },
  {
    id: "resources",
    title: "资源与效率",
    titleEn: "Resources & Efficiency",
    intent: "集中处理基础设施、容量、能效、遥测和容量风险。",
    guidance: "适合容量复核、能耗分析、资源瓶颈定位。",
    defaultSection: "capacity-management",
    sections: ["infrastructure", "capacity-management", "energy-efficiency", "monitoring", "capacity"]
  },
  {
    id: "governance",
    title: "治理与响应",
    titleEn: "Governance & Response",
    intent: "把风险、事件、变更、PPM 和告警响应放在同一处置视图。",
    guidance: "适合值班、故障响应、管理体系评审。",
    defaultSection: "alarms",
    sections: ["risks", "events", "changes", "ppm", "alarms"]
  },
  {
    id: "closure",
    title: "闭环与交付",
    titleEn: "Closure & Delivery",
    intent: "聚焦控制审批、工单证据、案例、知识图谱、报告和审计。",
    guidance: "适合交付验收、复盘归档、证据审计。",
    defaultSection: "workorders",
    sections: ["control", "workorders", "cases", "knowledge", "reports", "audit"]
  }
];

const workspaceBySection = new Map(opsWorkspaces.flatMap((workspace) => workspace.sections.map((sectionId) => [sectionId, workspace] as const)));

export function findWorkspaceBySection(sectionId: string): OpsWorkspace {
  return workspaceBySection.get(sectionId) ?? opsWorkspaces[0];
}

export function getWorkspaceById(workspaceId: OpsWorkspaceId): OpsWorkspace {
  return opsWorkspaces.find((workspace) => workspace.id === workspaceId) ?? opsWorkspaces[0];
}

export function workspaceContainsSection(workspaceId: OpsWorkspaceId, sectionId: string): boolean {
  return getWorkspaceById(workspaceId).sections.includes(sectionId);
}

export function getWorkspaceNavigationSections(workspaceId: OpsWorkspaceId) {
  const workspace = getWorkspaceById(workspaceId);
  const sectionOrder = new Map(workspace.sections.map((sectionId, index) => [sectionId, index]));
  return flattenNavigationSections()
    .filter((section) => sectionOrder.has(section.sectionId))
    .sort((sectionA, sectionB) => (sectionOrder.get(sectionA.sectionId) ?? 0) - (sectionOrder.get(sectionB.sectionId) ?? 0));
}
