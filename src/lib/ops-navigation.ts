export type LocalizedLabel = {
  zh: string;
  en: string;
};

export type OpsNavigationIcon =
  | "alert"
  | "archive"
  | "bell"
  | "clipboard"
  | "database"
  | "file"
  | "gauge"
  | "gitBranch"
  | "hardDriveUpload"
  | "shield"
  | "workflow";

export type OpsNavigationSignalKey =
  | "overview"
  | "delivery"
  | "digitalTwin"
  | "infrastructure"
  | "capacityManagement"
  | "capacity"
  | "energyEfficiency"
  | "monitoring"
  | "risks"
  | "events"
  | "changes"
  | "ppm"
  | "alarms"
  | "control"
  | "workOrders"
  | "cases"
  | "knowledge"
  | "reports"
  | "audit";

export type OpsNavigationSignalTone = "neutral" | "ok" | "warn" | "critical" | "action";

export interface OpsNavigationSignal {
  value: string;
  tone: OpsNavigationSignalTone;
  label: LocalizedLabel;
}

export interface OpsNavigationSignalInput {
  releaseStatus: "pass" | "warn" | "fail";
  activeAlarms: number;
  p0RiskCount: number;
  openWorkOrderCount: number;
  pendingRecommendationCount: number;
  computeModuleCount: number;
  lastSyncedAt: string | null;
  pue?: number;
  pueTarget?: number;
}

export interface OpsNavigationItem {
  href: string;
  label: LocalizedLabel;
  note: LocalizedLabel;
  icon: OpsNavigationIcon;
  signalKey: OpsNavigationSignalKey;
}

export interface OpsNavigationGroup {
  phase: string;
  title: LocalizedLabel;
  intent: LocalizedLabel;
  items: OpsNavigationItem[];
}

export interface OpsNavigationGroupSummary {
  phase: string;
  totalItems: number;
  attentionCount: number;
  tone: OpsNavigationSignalTone;
  label: LocalizedLabel;
}

export interface OpsDemoFlowStep {
  zh: string;
  en: string;
  sectionId: string;
}

export interface OpsCommandNavItem {
  label: string;
  sectionId: string;
}

export interface OpsNavigationSection extends OpsNavigationItem {
  phase: string;
  sectionId: string;
}

export const sidebarGroups: OpsNavigationGroup[] = [
  {
    phase: "01",
    title: { zh: "指挥总览", en: "Command" },
    intent: { zh: "先判断是否可演示、可上线", en: "Readiness and operating posture" },
    items: [
      { href: "#overview", label: { zh: "经营驾驶舱", en: "Mission Control" }, note: { zh: "关键指标", en: "Core Metrics" }, icon: "gauge", signalKey: "overview" },
      { href: "#delivery", label: { zh: "交付门禁", en: "Launch Gates" }, note: { zh: "上线阻断", en: "Go / No-Go" }, icon: "shield", signalKey: "delivery" }
    ]
  },
  {
    phase: "02",
    title: { zh: "基础设施", en: "Infrastructure" },
    intent: { zh: "125MW 模块、拓扑、容量闭合", en: "125MW modules and capacity closure" },
    items: [
      { href: "#digital-twin", label: { zh: "全息仿真", en: "Digital Twin" }, note: { zh: "3D模拟", en: "3D Hologram" }, icon: "database", signalKey: "digitalTwin" },
      { href: "#infrastructure", label: { zh: "基础设施拓扑", en: "Infrastructure" }, note: { zh: "125MW模块", en: "125MW Modules" }, icon: "hardDriveUpload", signalKey: "infrastructure" },
      { href: "#capacity-management", label: { zh: "容量管理", en: "Capacity Management" }, note: { zh: "规划/监控/优化", en: "Plan / Monitor / Optimize" }, icon: "gauge", signalKey: "capacityManagement" },
      { href: "#energy-efficiency", label: { zh: "能效管理", en: "Energy Efficiency" }, note: { zh: "PUE/节能/绩效", en: "PUE / Saving / KPI" }, icon: "gauge", signalKey: "energyEfficiency" },
      { href: "#capacity", label: { zh: "容量风险", en: "Capacity Risk" }, note: { zh: "P0/P1约束", en: "Critical Bounds" }, icon: "gitBranch", signalKey: "capacity" }
    ]
  },
  {
    phase: "03",
    title: { zh: "监控告警", en: "Observability" },
    intent: { zh: "实时点位、活动告警、规则触发", en: "Signals, alarms and rule triggers" },
    items: [
      { href: "#monitoring", label: { zh: "遥测趋势", en: "Telemetry" }, note: { zh: "点位波动", en: "Live Signals" }, icon: "bell", signalKey: "monitoring" },
      { href: "#risks", label: { zh: "风险管理", en: "Risk Management" }, note: { zh: "识别/评估/控制", en: "Identify / Assess / Control" }, icon: "shield", signalKey: "risks" },
      { href: "#events", label: { zh: "事件管理", en: "Event Management" }, note: { zh: "分级/响应/复盘", en: "Classify / Respond / Review" }, icon: "clipboard", signalKey: "events" },
      { href: "#changes", label: { zh: "变更管理", en: "Change Management" }, note: { zh: "评估/审批/验证", en: "Assess / Approve / Verify" }, icon: "gitBranch", signalKey: "changes" },
      { href: "#ppm", label: { zh: "PPM维护", en: "PPM Maintenance" }, note: { zh: "计划/巡检/绩效", en: "Plan / Inspect / KPI" }, icon: "workflow", signalKey: "ppm" },
      { href: "#alarms", label: { zh: "告警处置", en: "Alarm Response" }, note: { zh: "确认/派单", en: "Ack / Dispatch" }, icon: "alert", signalKey: "alarms" }
    ]
  },
  {
    phase: "04",
    title: { zh: "处置闭环", en: "Operations" },
    intent: { zh: "工单、审批、复盘形成闭环", en: "Tickets, approvals and lessons" },
    items: [
      { href: "#control", label: { zh: "控制审批", en: "Control Approval" }, note: { zh: "审批执行", en: "Approve / Execute" }, icon: "workflow", signalKey: "control" },
      { href: "#workorders", label: { zh: "工单复核", en: "Work Orders" }, note: { zh: "证据闭合", en: "Evidence Closure" }, icon: "clipboard", signalKey: "workOrders" },
      { href: "#cases", label: { zh: "案例库", en: "Case Library" }, note: { zh: "复盘沉淀", en: "Lessons Learned" }, icon: "archive", signalKey: "cases" }
    ]
  },
  {
    phase: "05",
    title: { zh: "交付证据", en: "Evidence" },
    intent: { zh: "报告、审计、归档可追溯", en: "Reports, audit and archive" },
    items: [
      { href: "#knowledge", label: { zh: "知识体系", en: "Knowledge Atlas" }, note: { zh: "50张图谱", en: "50 Visuals" }, icon: "archive", signalKey: "knowledge" },
      { href: "#reports", label: { zh: "报告归档", en: "Reports" }, note: { zh: "本地交付包", en: "Local Archive" }, icon: "file", signalKey: "reports" },
      { href: "#audit", label: { zh: "安全审计", en: "Audit Trail" }, note: { zh: "追溯导出", en: "Trace / Export" }, icon: "database", signalKey: "audit" }
    ]
  }
];

export const demoFlowSteps: OpsDemoFlowStep[] = [
  { zh: "监控", en: "Monitor", sectionId: "monitoring" },
  { zh: "仿真", en: "Twin", sectionId: "digital-twin" },
  { zh: "容量", en: "Capacity", sectionId: "capacity-management" },
  { zh: "能效", en: "Energy", sectionId: "energy-efficiency" },
  { zh: "风险", en: "Risk", sectionId: "risks" },
  { zh: "事件", en: "Event", sectionId: "events" },
  { zh: "变更", en: "Change", sectionId: "changes" },
  { zh: "维护", en: "PPM", sectionId: "ppm" },
  { zh: "告警", en: "Alarm", sectionId: "alarms" },
  { zh: "工单", en: "Ticket", sectionId: "workorders" },
  { zh: "复核", en: "Review", sectionId: "workorders" },
  { zh: "审批", en: "Approve", sectionId: "control" },
  { zh: "知识", en: "Knowledge", sectionId: "knowledge" },
  { zh: "报告", en: "Report", sectionId: "reports" },
  { zh: "审计", en: "Audit", sectionId: "audit" }
];

export const commandNavItems: OpsCommandNavItem[] = [
  { label: "首页", sectionId: "overview" },
  { label: "基础设施监控", sectionId: "infrastructure" },
  { label: "容量管理", sectionId: "capacity-management" },
  { label: "能效管理", sectionId: "energy-efficiency" },
  { label: "风险管理", sectionId: "risks" },
  { label: "事件管理", sectionId: "events" },
  { label: "变更管理", sectionId: "changes" },
  { label: "PPM维护", sectionId: "ppm" },
  { label: "智能运维", sectionId: "alarms" },
  { label: "工单管理", sectionId: "workorders" },
  { label: "知识体系", sectionId: "knowledge" },
  { label: "报表中心", sectionId: "reports" }
];

export function flattenNavigationSections(groups: OpsNavigationGroup[] = sidebarGroups): OpsNavigationSection[] {
  return groups.flatMap((group) => group.items.map((item) => ({ ...item, phase: group.phase, sectionId: item.href.slice(1) })));
}

const signalSeverity: Record<OpsNavigationSignalTone, number> = {
  neutral: 0,
  ok: 0,
  warn: 1,
  action: 2,
  critical: 3
};

export function buildNavigationGroupSummaries(
  groups: OpsNavigationGroup[],
  signals: Record<OpsNavigationSignalKey, OpsNavigationSignal>
): Record<string, OpsNavigationGroupSummary> {
  return Object.fromEntries(
    groups.map((group) => {
      const groupSignals = group.items.map((item) => signals[item.signalKey]);
      const attentionCount = groupSignals.filter((signal) => signalSeverity[signal.tone] > 0).length;
      const highestTone = groupSignals.reduce<OpsNavigationSignalTone>(
        (currentTone, signal) => (signalSeverity[signal.tone] > signalSeverity[currentTone] ? signal.tone : currentTone),
        "ok"
      );
      const label =
        highestTone === "critical"
          ? { zh: "风险优先", en: "Critical" }
          : highestTone === "action"
            ? { zh: "待处理", en: "Action" }
            : highestTone === "warn"
              ? { zh: "需关注", en: "Watch" }
              : { zh: "正常", en: "Nominal" };

      return [
        group.phase,
        {
          phase: group.phase,
          totalItems: group.items.length,
          attentionCount,
          tone: highestTone,
          label
        }
      ];
    })
  );
}

export function buildNavigationSignals(input: OpsNavigationSignalInput): Record<OpsNavigationSignalKey, OpsNavigationSignal> {
  const synced = Boolean(input.lastSyncedAt);
  const alarmTone: OpsNavigationSignalTone = input.activeAlarms > 0 ? "critical" : "ok";
  const capacityTone: OpsNavigationSignalTone = input.p0RiskCount > 0 ? "critical" : "ok";
  const workOrderTone: OpsNavigationSignalTone = input.openWorkOrderCount > 0 ? "action" : "ok";
  const controlTone: OpsNavigationSignalTone = input.pendingRecommendationCount > 0 ? "action" : "ok";
  const riskTone: OpsNavigationSignalTone = input.p0RiskCount > 0 || input.activeAlarms > 0 ? "critical" : input.pendingRecommendationCount > 0 ? "action" : "ok";
  const changeTone: OpsNavigationSignalTone = input.p0RiskCount > 0 ? "critical" : input.pendingRecommendationCount > 0 ? "action" : "ok";
  const ppmTone: OpsNavigationSignalTone = input.p0RiskCount > 0 ? "critical" : input.openWorkOrderCount > 0 ? "action" : "ok";
  const releaseTone: OpsNavigationSignalTone = input.releaseStatus === "fail" ? "critical" : input.releaseStatus === "warn" ? "warn" : "ok";
  const hasPue = typeof input.pue === "number";
  const hasPueTarget = typeof input.pueTarget === "number";
  const energyTone: OpsNavigationSignalTone =
    hasPue && hasPueTarget ? (input.pue! > input.pueTarget! + 0.08 ? "critical" : input.pue! > input.pueTarget! ? "warn" : "ok") : synced ? "ok" : "warn";

  return {
    overview: {
      value: synced ? "LIVE" : "WAIT",
      tone: synced ? "ok" : "warn",
      label: { zh: synced ? "已同步" : "待同步", en: synced ? "Synced" : "Pending Sync" }
    },
    delivery: {
      value: input.releaseStatus.toUpperCase(),
      tone: releaseTone,
      label: { zh: "交付门禁", en: "Readiness" }
    },
    digitalTwin: {
      value: input.p0RiskCount > 0 ? `${input.p0RiskCount} P0` : `${input.activeAlarms} ALM`,
      tone: input.p0RiskCount > 0 || input.activeAlarms > 0 ? "critical" : "ok",
      label: { zh: "风险映射", en: "Risk Map" }
    },
    infrastructure: {
      value: `${input.computeModuleCount || 0} MOD`,
      tone: input.computeModuleCount > 0 ? "ok" : "warn",
      label: { zh: "模块数", en: "Modules" }
    },
    capacity: {
      value: `${input.p0RiskCount} P0`,
      tone: capacityTone,
      label: { zh: "容量风险", en: "Capacity Risk" }
    },
    capacityManagement: {
      value: input.p0RiskCount > 0 ? `${input.p0RiskCount} GAP` : `${input.computeModuleCount || 0} MOD`,
      tone: input.p0RiskCount > 0 ? "critical" : input.computeModuleCount > 0 ? "ok" : "warn",
      label: { zh: "容量规划", en: "Capacity Plan" }
    },
    energyEfficiency: {
      value: hasPue ? `PUE ${input.pue!.toFixed(2)}` : "PUE",
      tone: energyTone,
      label: { zh: "能效", en: "Energy" }
    },
    monitoring: {
      value: synced ? "SYNC" : "INIT",
      tone: synced ? "ok" : "warn",
      label: { zh: "遥测状态", en: "Telemetry State" }
    },
    risks: {
      value: `${input.p0RiskCount + input.activeAlarms + input.pendingRecommendationCount}`,
      tone: riskTone,
      label: { zh: "风险台账", en: "Risk Register" }
    },
    events: {
      value: `${input.activeAlarms + input.openWorkOrderCount}`,
      tone: input.activeAlarms > 0 ? "critical" : input.openWorkOrderCount > 0 ? "action" : "ok",
      label: { zh: "事件队列", en: "Event Queue" }
    },
    changes: {
      value: `${input.pendingRecommendationCount + input.p0RiskCount}`,
      tone: changeTone,
      label: { zh: "变更治理", en: "Change Queue" }
    },
    ppm: {
      value: `${input.openWorkOrderCount + input.p0RiskCount}`,
      tone: ppmTone,
      label: { zh: "维护任务", en: "PPM Tasks" }
    },
    alarms: {
      value: `${input.activeAlarms}`,
      tone: alarmTone,
      label: { zh: "活动告警", en: "Active Alarms" }
    },
    control: {
      value: `${input.pendingRecommendationCount}`,
      tone: controlTone,
      label: { zh: "待审批", en: "Pending Approval" }
    },
    workOrders: {
      value: `${input.openWorkOrderCount}`,
      tone: workOrderTone,
      label: { zh: "未关闭", en: "Open Tickets" }
    },
    cases: {
      value: "KB",
      tone: "neutral",
      label: { zh: "知识库", en: "Knowledge Base" }
    },
    knowledge: {
      value: "50",
      tone: "neutral",
      label: { zh: "图谱资产", en: "Atlas" }
    },
    reports: {
      value: "DOC",
      tone: "neutral",
      label: { zh: "报告", en: "Reports" }
    },
    audit: {
      value: "CSV",
      tone: "neutral",
      label: { zh: "可导出", en: "Exportable" }
    }
  };
}
