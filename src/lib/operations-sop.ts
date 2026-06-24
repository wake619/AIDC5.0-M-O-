import type { ReleaseAcceptanceChecklist, ReleaseAcceptanceItem } from "./release-acceptance";

export type OperationsSopSeverity = "normal" | "watch" | "critical";

export interface OperationsSopSection {
  id: string;
  title: string;
  owner: string;
  severity: OperationsSopSeverity;
  checks: string[];
  escalation: string;
}

export interface OperationsSop {
  sopId: string;
  generatedAt: string;
  releaseStatus: ReleaseAcceptanceChecklist["summary"]["status"];
  commandWindow: string;
  sections: OperationsSopSection[];
}

function severityFromItems(items: ReleaseAcceptanceItem[]): OperationsSopSeverity {
  if (items.some((item) => item.status === "missing")) return "critical";
  if (items.some((item) => item.status === "attention")) return "watch";
  return "normal";
}

function checksForPhase(phase: ReleaseAcceptanceItem["phase"], items: ReleaseAcceptanceItem[]): string[] {
  const unresolvedItems = items.filter((item) => item.status !== "ready");
  const unresolvedCheck = unresolvedItems.length
    ? `未完成项：${unresolvedItems.map((item) => `${item.label}（${item.status}）`).join("；")}`
    : "所有关联交付项已 ready，可按标准窗口执行。";

  const sharedChecks = [
    unresolvedCheck,
    "每 30 分钟记录一次状态、证据链接、负责人和下一步动作。",
    "任何 P0/P1 风险升级时，先暂停演示/变更，再补齐审计记录。"
  ];

  const phaseSpecific: Record<ReleaseAcceptanceItem["phase"], string[]> = {
    preflight: ["确认页面数据同步时间、交付门禁状态和 125MW 拓扑模块均可解释。", "演示前 15 分钟执行一次刷新和报告导出预检查。"],
    demo: ["按“监控 → 3D 仿真 → 告警 → 工单 → 审批 → 报告”路径演示，不跳过证据闭环。", "3D 数字孪生节点必须能解释关联告警、工单和风险。"],
    handover: ["导出交付包 JSON、验收清单 Markdown、风险/容量报告和审计 CSV。", "本地交付归档随 GitHub 发布包一起提交，避免依赖外部知识库。"],
    risk: ["复核 manager 权限边界、工单关闭证据、审批执行审计链路。", "真实控制接口未接入前，所有执行动作保持模拟执行，不触达现场系统。"]
  };

  return [...phaseSpecific[phase], ...sharedChecks];
}

export function buildOperationsSop(checklist: ReleaseAcceptanceChecklist): OperationsSop {
  const phases: Array<ReleaseAcceptanceItem["phase"]> = ["preflight", "demo", "handover", "risk"];
  const phaseTitles: Record<ReleaseAcceptanceItem["phase"], string> = {
    preflight: "上线前门禁 / Preflight",
    demo: "演示值守 / Demo Command",
    handover: "交付归档 / Handover",
    risk: "安全审计 / Security Audit"
  };

  const sections = phases.map((phase) => {
    const items = checklist.items.filter((item) => item.phase === phase);
    const owner = items[0]?.owner ?? "项目负责人 / Project Lead";
    const severity = severityFromItems(items);
    return {
      id: `sop-${phase}`,
      title: phaseTitles[phase],
      owner,
      severity,
      checks: checksForPhase(phase, items),
      escalation:
        severity === "critical"
          ? "存在 missing 项，禁止对外声明可上线；由项目负责人组织阻断项清零。"
          : severity === "watch"
            ? "存在 attention 项，可内部演示但需在交付说明中列为已知风险。"
            : "按标准值班流程执行并保留导出证据。"
    };
  });

  return {
    sopId: `${checklist.checklistId}-ops-sop`,
    generatedAt: checklist.generatedAt,
    releaseStatus: checklist.summary.status,
    commandWindow: "T-60min 到 T+24h 内部上线值守窗口",
    sections
  };
}

export function renderOperationsSopMarkdown(sop: OperationsSop) {
  const lines = [
    "# AIDC Ops SaaS 发布前操作手册 / Operations SOP",
    "",
    `SOP ID：${sop.sopId}`,
    `生成时间：${sop.generatedAt}`,
    `交付状态：${sop.releaseStatus}`,
    `值守窗口：${sop.commandWindow}`,
    ""
  ];

  sop.sections.forEach((section) => {
    lines.push(`## ${section.title}`);
    lines.push(`- 负责人：${section.owner}`);
    lines.push(`- 等级：${section.severity}`);
    lines.push(`- 升级规则：${section.escalation}`);
    section.checks.forEach((check) => {
      lines.push(`- [ ] ${check}`);
    });
    lines.push("");
  });

  return lines.join("\n");
}
