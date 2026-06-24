import type { CapacitySnapshot, DashboardOverview, Domain, Severity } from "./types";
import { managementKpi, type ManagementKpi } from "./operational-metric.ts";

export type EnergyStageId = "planning" | "collection" | "monitoring" | "analysis" | "optimization" | "evaluation" | "improvement";
export type EnergyActionType = "制冷优化" | "供配电优化" | "IT设备优化" | "照明优化" | "管理优化";
export type EnergyStatus = "planning" | "collecting" | "monitoring" | "analyzing" | "optimizing" | "evaluating" | "improving";

export interface EnergyLifecycleStage {
  id: EnergyStageId;
  index: number;
  title: string;
  description: string;
  outputs: string[];
  activeCount: number;
}

export interface EnergyIndicator {
  code: "PUE" | "DCiE" | "ITLoad" | "WUE" | "CUE";
  name: string;
  value: string;
  target: string;
  formula: string;
  status: "pass" | "warn" | "fail" | "unknown";
  quality: "measured" | "derived" | "estimated" | "unavailable";
  source: string;
}

export interface EnergyMixItem {
  name: string;
  percent: number;
  loadKw: number;
  note: string;
}

export interface EnergyOptimizationAction {
  id: string;
  title: string;
  type: EnergyActionType;
  domain: Domain;
  severity: Severity;
  status: EnergyStatus;
  stage: EnergyStageId;
  owner: string;
  expectedSavingPercent: number;
  trigger: string;
  measure: string;
  verification: string;
  linkedCapacityIds: string[];
  linkedAlarmIds: string[];
  linkedWorkOrderIds: string[];
}

export type EnergyKpi = ManagementKpi;

export interface EnergyEfficiencyOverview {
  summary: {
    pue: number;
    pueTarget: number;
    pueGap: number;
    dciePercent: number;
    itLoadRate: number;
    energySavingPotentialPercent: number;
    alertActions: number;
    optimizationActions: number;
    performanceScore: number;
  };
  lifecycle: EnergyLifecycleStage[];
  indicators: EnergyIndicator[];
  energyMix: EnergyMixItem[];
  actions: EnergyOptimizationAction[];
  roles: Array<{ role: string; responsibilities: string[] }>;
  kpis: EnergyKpi[];
  platforms: Array<{ name: string; purpose: string }>;
  guarantees: Array<{ title: string; description: string }>;
  pdca: Array<{ phase: "Plan" | "Do" | "Check" | "Act"; title: string; actions: string[] }>;
  values: string[];
  improvementActions: string[];
}

export function buildEnergyEfficiencyOverview(overview: DashboardOverview): EnergyEfficiencyOverview {
  const pue = roundTo(overview.metrics.pue, 2);
  const pueTarget = roundTo(overview.site.pueTarget, 2);
  const pueGap = roundTo(Math.max(0, pue - pueTarget), 2);
  const dciePercent = Math.round((1 / Math.max(pue, 1)) * 100);
  const itLoadRate = Math.min(100, Math.round((overview.metrics.itLoadMw / Math.max(overview.site.itCapacityMw, 1)) * 100));
  const energySavingPotentialPercent = Math.max(0, Math.round((pueGap / Math.max(pue, 1)) * 100));
  const actions = buildEnergyActions(overview, { pue, pueTarget, itLoadRate, energySavingPotentialPercent });
  const alertActions = actions.filter((action) => action.linkedAlarmIds.length > 0 || action.severity === "P0" || action.severity === "P1").length;
  const optimizationActions = actions.filter((action) => action.stage === "optimization" || action.stage === "improvement").length;
  const performanceScore = Math.max(60, Math.min(100, 100 - Math.round(pueGap * 120) - overview.metrics.activeAlarms * 2 - Math.max(0, 70 - itLoadRate)));

  return {
    summary: {
      pue,
      pueTarget,
      pueGap,
      dciePercent,
      itLoadRate,
      energySavingPotentialPercent,
      alertActions,
      optimizationActions,
      performanceScore
    },
    lifecycle: buildEnergyLifecycle(actions),
    indicators: buildEnergyIndicators({ pue, pueTarget, dciePercent, itLoadRate }),
    energyMix: buildEnergyMix(overview, pue),
    actions,
    roles: energyRoles,
    kpis: buildEnergyKpis({ pue, pueTarget, itLoadRate, energySavingPotentialPercent, performanceScore, overview }),
    platforms: energyPlatforms,
    guarantees: energyGuarantees,
    pdca: energyPdcaActions,
    values: energyValues,
    improvementActions: buildEnergyImprovementActions({ pue, pueTarget, itLoadRate, energySavingPotentialPercent, alertActions })
  };
}

function buildEnergyActions(
  overview: DashboardOverview,
  input: { pue: number; pueTarget: number; itLoadRate: number; energySavingPotentialPercent: number }
): EnergyOptimizationAction[] {
  const actions = overview.capacities.map((capacity) => actionFromCapacity(capacity, overview));
  const representedTypes = new Set(actions.map((action) => action.type));
  const baselineActions = energyActionBaselines
    .filter((baseline) => !representedTypes.has(baseline.type))
    .map((baseline, index) => baselineEnergyAction(baseline, overview, input, index));

  return [...actions, ...baselineActions].sort((actionA, actionB) => severityRank(actionB.severity) - severityRank(actionA.severity) || actionB.expectedSavingPercent - actionA.expectedSavingPercent);
}

function actionFromCapacity(capacity: CapacitySnapshot, overview: DashboardOverview): EnergyOptimizationAction {
  const type = actionTypeFromDomain(capacity.domain);
  const stage = stageFromCapacity(capacity);
  const utilizationPercent = Math.round((capacity.used / Math.max(capacity.total, 1)) * 100);
  const alarmIds = capacity.relatedAlarmIds ?? [];
  const workOrderIds = capacity.relatedWorkOrderIds ?? [];

  return {
    id: `energy-action-${capacity.id}`,
    title: capacity.name,
    type,
    domain: capacity.domain,
    severity: capacity.severity,
    status: statusFromStage(stage),
    stage,
    owner: capacity.ownerTeam ?? ownerForAction(type),
    expectedSavingPercent: Math.max(3, Math.min(18, Math.round((utilizationPercent - 65) / 3) + severityRank(capacity.severity))),
    trigger: capacity.evidence,
    measure: capacity.mitigation ?? measureForAction(type),
    verification: verificationForAction(type, overview.metrics.pue, overview.site.pueTarget),
    linkedCapacityIds: [capacity.id],
    linkedAlarmIds: alarmIds,
    linkedWorkOrderIds: workOrderIds
  };
}

function baselineEnergyAction(
  baseline: (typeof energyActionBaselines)[number],
  overview: DashboardOverview,
  input: { pue: number; pueTarget: number; itLoadRate: number; energySavingPotentialPercent: number },
  index: number
): EnergyOptimizationAction {
  const pueExceeded = input.pue > input.pueTarget;
  const stage: EnergyStageId = pueExceeded ? (index % 2 === 0 ? "analysis" : "optimization") : index % 2 === 0 ? "monitoring" : "evaluation";
  const severity: Severity = pueExceeded && baseline.type === "制冷优化" ? "P1" : pueExceeded ? "P2" : "P3";

  return {
    id: `energy-action-baseline-${baseline.type}`,
    title: baseline.title,
    type: baseline.type,
    domain: baseline.domain,
    severity,
    status: statusFromStage(stage),
    stage,
    owner: ownerForAction(baseline.type),
    expectedSavingPercent: Math.max(2, input.energySavingPotentialPercent + baseline.savingBias),
    trigger: pueExceeded ? `PUE ${input.pue.toFixed(2)} 高于目标 ${input.pueTarget.toFixed(2)}。` : `PUE 达标，继续按 ${baseline.title} 维护节能收益。`,
    measure: baseline.measure,
    verification: baseline.verification,
    linkedCapacityIds: [],
    linkedAlarmIds: overview.alarms.filter((alarm) => alarm.domain === baseline.domain && alarm.status !== "closed").map((alarm) => alarm.id),
    linkedWorkOrderIds: overview.workOrders.filter((workOrder) => workOrder.domain === baseline.domain && workOrder.status !== "closed").map((workOrder) => workOrder.id)
  };
}

function buildEnergyLifecycle(actions: EnergyOptimizationAction[]): EnergyLifecycleStage[] {
  const stages: Array<Omit<EnergyLifecycleStage, "activeCount">> = [
    { id: "planning", index: 1, title: "能效规划", description: "设定能效目标、策略、基线与指标体系。", outputs: ["能效目标", "节能策略", "指标体系"] },
    { id: "collection", index: 2, title: "数据采集", description: "采集基础设施、IT设备、环境与业务数据并校验质量。", outputs: ["能耗数据", "设备数据", "质量校验"] },
    { id: "monitoring", index: 3, title: "能效监控", description: "实时监控 PUE、UEI、异常告警和趋势。", outputs: ["实时看板", "告警触发", "趋势分析"] },
    { id: "analysis", index: 4, title: "能效分析", description: "开展多维对标、结构分析和问题根因分析。", outputs: ["对标分析", "结构占比", "根因识别"] },
    { id: "optimization", index: 5, title: "能效优化", description: "制定并实施节能项目、策略调优和效果验证。", outputs: ["优化方案", "节能项目", "验证记录"] },
    { id: "evaluation", index: 6, title: "绩效评估", description: "评估目标达成、KPI、成本效益和经验总结。", outputs: ["绩效报告", "成本收益", "经验复盘"] },
    { id: "improvement", index: 7, title: "持续改进", description: "标准化固化、技术迭代和持续提升。", outputs: ["标准更新", "改进清单", "成熟度提升"] }
  ];

  return stages.map((stage) => ({ ...stage, activeCount: actions.filter((action) => action.stage === stage.id).length }));
}

function buildEnergyIndicators(input: { pue: number; pueTarget: number; dciePercent: number; itLoadRate: number }): EnergyIndicator[] {
  return [
    { code: "PUE", name: "电源使用效率", value: input.pue.toFixed(2), target: `≤ ${input.pueTarget.toFixed(2)}`, formula: "总设施能耗 / IT设备能耗", status: input.pue <= input.pueTarget ? "pass" : input.pue <= input.pueTarget + 0.08 ? "warn" : "fail", quality: "measured", source: "站点当前能效快照" },
    { code: "DCiE", name: "数据中心基础设施效率", value: `${input.dciePercent}%`, target: "≥ 80%", formula: "IT设备能耗 / 总设施能耗", status: input.dciePercent >= 80 ? "pass" : input.dciePercent >= 75 ? "warn" : "fail", quality: "derived", source: "由 PUE 反算" },
    { code: "ITLoad", name: "IT负载率", value: `${input.itLoadRate}%`, target: "≥ 70%", formula: "实际IT功率 / IT设计功率", status: input.itLoadRate >= 70 ? "pass" : "warn", quality: "derived", source: "当前 IT 负载与园区规划容量" },
    { code: "WUE", name: "水资源利用效率", value: "暂无数据", target: "持续下降", formula: "数据中心用水量 / IT设备能耗", status: "unknown", quality: "unavailable", source: "用水计量未接入" },
    { code: "CUE", name: "碳使用效率", value: "暂无数据", target: "持续下降", formula: "碳排放量 / IT设备能耗", status: "unknown", quality: "unavailable", source: "碳因子与排放台账未接入" }
  ];
}

function buildEnergyMix(overview: DashboardOverview, pue: number): EnergyMixItem[] {
  const totalEnergyKw = Math.round(overview.metrics.itLoadMw * pue * 1000);
  const itEnergyKw = Math.round(overview.metrics.itLoadMw * 1000);
  const nonItEnergyKw = Math.max(0, totalEnergyKw - itEnergyKw);
  const coolingKw = Math.round(nonItEnergyKw * 0.5);
  const powerLossKw = Math.round(nonItEnergyKw * 0.28);
  const lightingKw = Math.round(nonItEnergyKw * 0.1);
  const otherKw = Math.max(0, totalEnergyKw - itEnergyKw - coolingKw - powerLossKw - lightingKw);

  return [
    { name: "IT设备", percent: percentOf(itEnergyKw, totalEnergyKw), loadKw: itEnergyKw, note: "服务器、存储、网络、安全设备等。" },
    { name: "制冷系统", percent: percentOf(coolingKw, totalEnergyKw), loadKw: coolingKw, note: "冷站、精密空调、冷冻水与气流组织。" },
    { name: "供配电损耗", percent: percentOf(powerLossKw, totalEnergyKw), loadKw: powerLossKw, note: "UPS、配电、PDU 与转换损耗。" },
    { name: "照明系统", percent: percentOf(lightingKw, totalEnergyKw), loadKw: lightingKw, note: "照明、弱电间与辅助空间。" },
    { name: "其他低压", percent: percentOf(otherKw, totalEnergyKw), loadKw: otherKw, note: "办公、安防、消防及辅助系统。" }
  ];
}

function buildEnergyKpis(input: { pue: number; pueTarget: number; itLoadRate: number; energySavingPotentialPercent: number; performanceScore: number; overview: DashboardOverview }): EnergyKpi[] {
  const pueWarnLine = input.pueTarget + 0.08;
  const updatedAt = new Date().toISOString();
  const kpi = (
    label: string,
    value: string,
    target: string,
    quality: EnergyKpi["quality"],
    status: EnergyKpi["status"],
    source: string,
    formula: string
  ) => managementKpi(label, value, target, {
    unit: value.includes("%") ? "%" : "index",
    source,
    scope: "能效管理当前站点",
    timeWindow: "当前快照",
    formula,
    quality,
    status,
    updatedAt
  });

  return [
    kpi("PUE（总）", input.pue.toFixed(2), `≤ ${input.pueTarget.toFixed(2)}`, "measured", input.pue <= input.pueTarget ? "pass" : input.pue <= pueWarnLine ? "warn" : "fail", "站点当前能效快照", "总设施能耗 / IT设备能耗"),
    kpi("PUE（分区）", "暂无数据", `≤ ${(input.pueTarget + 0.07).toFixed(2)}`, "unavailable", "unknown", "分区计量未接入", "分区总能耗 / 分区 IT 能耗"),
    kpi("能源利用率（ECUE）", "暂无数据", "≥ 85%", "unavailable", "unknown", "ECUE 计量口径未接入", "有效能源 / 输入能源"),
    kpi("节能项目完成率", "暂无数据", "≥ 95%", "unavailable", "unknown", "节能项目台账未接入", "已完成节能项目 / 计划项目"),
    kpi("单位IT能耗成本", "暂无数据", "持续下降", "unavailable", "unknown", "电费与成本台账未接入", "能源成本 / IT 负载"),
    kpi("能效告警响应率", "暂无数据", "≥ 98%", "unavailable", "unknown", "告警响应时间记录未接入", "时限内响应 / 能效告警"),
    kpi("绩效评分", `${input.performanceScore}`, "≥ 85", "estimated", "unknown", "试点规则估算", "PUE 差距、告警数与规划负载综合评分")
  ];
}

function buildEnergyImprovementActions(input: { pue: number; pueTarget: number; itLoadRate: number; energySavingPotentialPercent: number; alertActions: number }) {
  return [
    input.pue > input.pueTarget ? `PUE 高于目标 ${input.pueTarget.toFixed(2)}，优先启动制冷、供配电和IT负载三类能效优化。` : "PUE 达成目标，继续固化基线并开展月度趋势复核。",
    input.energySavingPotentialPercent > 0 ? `预计节能潜力 ${input.energySavingPotentialPercent}%，需形成优化方案、实施记录和效果验证。` : "节能空间较小，聚焦稳定性、寿命和成本精细化。",
    input.itLoadRate < 70 ? "IT负载率低于目标，需结合容量管理识别低利用资源并回收复用。" : "IT负载率达标，继续监控热点、负载漂移和局部能耗异常。",
    input.alertActions > 0 ? `存在 ${input.alertActions} 个能效关联告警/高风险项，需绑定工单和复核人。` : "暂无高风险能效动作，保持PDCA持续改进。"
  ];
}

function stageFromCapacity(capacity: CapacitySnapshot): EnergyStageId {
  if (capacity.severity === "P0" && !capacity.mitigation) return "analysis";
  if (capacity.relatedWorkOrderIds?.length) return "optimization";
  if (capacity.relatedAlarmIds?.length) return "monitoring";
  if (capacity.mitigation) return "evaluation";
  if (capacity.approvalRequired) return "planning";
  return "collection";
}

function statusFromStage(stage: EnergyStageId): EnergyStatus {
  if (stage === "planning") return "planning";
  if (stage === "collection") return "collecting";
  if (stage === "monitoring") return "monitoring";
  if (stage === "analysis") return "analyzing";
  if (stage === "optimization") return "optimizing";
  if (stage === "evaluation") return "evaluating";
  return "improving";
}

function actionTypeFromDomain(domain: Domain): EnergyActionType {
  if (domain === "COOLING" || domain === "LC" || domain === "STR") return "制冷优化";
  if (domain === "PWR") return "供配电优化";
  if (domain === "BMS") return "IT设备优化";
  if (domain === "SAF") return "管理优化";
  return "管理优化";
}

function ownerForAction(type: EnergyActionType) {
  const owners: Record<EnergyActionType, string> = {
    制冷优化: "设施工程师",
    供配电优化: "供配电工程师",
    IT设备优化: "IT运维团队",
    照明优化: "设施运维团队",
    管理优化: "能效管理负责人"
  };
  return owners[type];
}

function measureForAction(type: EnergyActionType) {
  const measures: Record<EnergyActionType, string> = {
    制冷优化: "优化冷冻水温、空调群控、冷热通道和气流组织。",
    供配电优化: "复核UPS负载、谐波、功率因数和配电损耗。",
    IT设备优化: "整合低利用服务器，优化虚拟化和工作负载调度。",
    照明优化: "启用LED、分区控制、感应照明和低峰策略。",
    管理优化: "完善能效目标、考核、成本分摊和持续改进机制。"
  };
  return measures[type];
}

function verificationForAction(type: EnergyActionType, pue: number, pueTarget: number) {
  return `${type}完成后复核 PUE ${pue.toFixed(2)} → 目标 ${pueTarget.toFixed(2)}，并沉淀趋势、告警和成本证据。`;
}

function percentOf(value: number, total: number) {
  return total <= 0 ? 0 : Math.round((value / total) * 100);
}

function roundTo(value: number, digits: number) {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

function severityRank(severity: Severity) {
  if (severity === "P0") return 4;
  if (severity === "P1") return 3;
  if (severity === "P2") return 2;
  return 1;
}

const energyActionBaselines = [
  { type: "制冷优化" as const, domain: "COOLING" as const, title: "冷站与空调群控优化", measure: "优化冷冻水温、末端负载分配、冷热通道封闭和气流组织。", verification: "对比优化前后 PUE、冷机COP、冷量余量和温湿度合规率。", savingBias: 5 },
  { type: "供配电优化" as const, domain: "PWR" as const, title: "UPS与配电损耗治理", measure: "提升UPS负载区间，治理谐波和低功率因数，复核PDU负载。", verification: "对比配电损耗、UPS负载率、PDU负载率和电能质量记录。", savingBias: 3 },
  { type: "IT设备优化" as const, domain: "BMS" as const, title: "低利用IT资源整合", measure: "识别低利用服务器和虚拟化资源，合并负载并下电闲置设备。", verification: "对比IT负载率、业务性能、资产下电清单和容量余量。", savingBias: 4 },
  { type: "照明优化" as const, domain: "STR" as const, title: "照明与辅助负载节能", measure: "优化LED照明、感应控制、分区策略和巡检用电。", verification: "对比照明能耗、巡检记录和空间使用策略。", savingBias: 2 },
  { type: "管理优化" as const, domain: "SAF" as const, title: "能效指标与成本治理", measure: "建立能效KPI、责任分工、成本分摊和月度复盘机制。", verification: "核验月报、绩效评分、节能项目闭环和责任人确认。", savingBias: 2 }
];

const energyRoles = [
  { role: "能效管理负责人", responsibilities: ["制定能效目标与策略", "组织能效评估", "推动节能项目落地"] },
  { role: "数据中心经理", responsibilities: ["推动执行方案", "监督能效达成", "协调跨团队资源"] },
  { role: "设施工程师", responsibilities: ["采集基础设施数据", "实施制冷与供配电优化", "验证效果"] },
  { role: "IT运维团队", responsibilities: ["提供IT负载数据", "推进低利用资源整合", "保障业务性能"] },
  { role: "财务部", responsibilities: ["评估能耗成本", "核算节能收益", "支持预算决策"] },
  { role: "采购部", responsibilities: ["节能设备选型", "供应商绩效管理", "合同节能条款管理"] }
];

const energyPlatforms = [
  { name: "能效监控平台", purpose: "实时监控 PUE、UEI、能耗趋势和异常告警。" },
  { name: "DCIM/BMS", purpose: "采集电力、制冷、环境和设备运行数据。" },
  { name: "数据平台/BI", purpose: "沉淀能耗数据、对标分析和绩效报表。" },
  { name: "ITSM/工单系统", purpose: "承接优化动作、复核证据和审批闭环。" },
  { name: "移动端应用", purpose: "支持巡检、告警响应和现场确认。" }
];

const energyGuarantees = [
  { title: "组织保障", description: "建立能效管理组织，明确职责分工。" },
  { title: "流程保障", description: "规范能效管理流程与执行标准。" },
  { title: "数据保障", description: "构建统一数据平台，保证数据质量。" },
  { title: "技术保障", description: "能效监控平台与节能技术支撑。" },
  { title: "制度保障", description: "完善制度与考核，确保有效落地。" },
  { title: "文化保障", description: "倡导节能文化，全员参与降本增效。" }
];

const energyPdcaActions: EnergyEfficiencyOverview["pdca"] = [
  { phase: "Plan", title: "计划制定", actions: ["评审能效目标与策略", "识别节能机会", "制定优化计划"] },
  { phase: "Do", title: "执行实施", actions: ["落实优化方案", "记录实施数据", "确保SOP执行"] },
  { phase: "Check", title: "检查评估", actions: ["评估目标达成", "分析数据与问题", "验证节能效果"] },
  { phase: "Act", title: "改进优化", actions: ["固化最佳实践", "更新标准流程", "持续提升绩效"] }
];

const energyValues = [
  "降低PUE",
  "降低运营成本",
  "延长设备寿命",
  "提升可用性",
  "绿色低碳运营",
  "数据驱动决策",
  "精细化运营"
];
