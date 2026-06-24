import type { CapacitySnapshot, DashboardOverview, Domain, Severity } from "./types";
import { managementKpi, operationalMetric, type ManagementKpi, type OperationalMetric } from "./operational-metric.ts";

export type CapacityStageId = "demand" | "analysis" | "planning" | "implementation" | "monitoring" | "assessment" | "optimization";
export type CapacityDimension = "机房环境" | "供配电系统" | "制冷系统" | "IT设备" | "网络带宽" | "服务与应用";
export type CapacityDemandType = "业务增长需求" | "项目建设需求" | "技术升级需求" | "资源优化需求" | "合规与安全需求";
export type CapacityStatus = "collecting" | "analyzing" | "planning" | "implementing" | "monitoring" | "assessing" | "optimizing";

export interface CapacityLifecycleStage {
  id: CapacityStageId;
  index: number;
  title: string;
  description: string;
  outputs: string[];
  activeCount: number;
}

export interface CapacityDimensionPolicy {
  dimension: CapacityDimension;
  domain: Domain;
  scope: string;
  indicators: string[];
}

export interface CapacityBaselinePolicy {
  category: string;
  indicator: string;
  recommended: string;
  warning: string;
  critical: string;
}

export interface CapacityRoleResponsibility {
  role: string;
  responsibilities: string[];
}

export type CapacityKpi = ManagementKpi;

export interface ManagedCapacityPlan {
  id: string;
  title: string;
  dimension: CapacityDimension;
  demandType: CapacityDemandType;
  domain: Domain;
  severity: Severity;
  status: CapacityStatus;
  stage: CapacityStageId;
  owner: string;
  utilizationPercent: number;
  gapPercent: number;
  baseline: string;
  businessDriver: string;
  forecast: string;
  recommendation: string;
  targetDate: string;
  expectedBenefit: string;
  linkedCapacityIds: string[];
  linkedAlarmIds: string[];
  linkedWorkOrderIds: string[];
}

export interface CapacityManagementOverview {
  summary: {
    managedItems: number;
    capacityGaps: number;
    severeGaps: number;
    monitoredItems: number;
    planCompletionRate: number;
    forecastAccuracyRate: number;
    campusUtilizationRate: OperationalMetric<number>;
    monitoredRackUtilizationRate: OperationalMetric<number>;
    reportTimelinessRate: number;
  };
  lifecycle: CapacityLifecycleStage[];
  dimensions: CapacityDimensionPolicy[];
  demandTypes: Array<{ type: CapacityDemandType; description: string; examples: string[] }>;
  baselines: CapacityBaselinePolicy[];
  roles: CapacityRoleResponsibility[];
  kpis: CapacityKpi[];
  reports: Array<{ name: string; cycle: string; purpose: string }>;
  tools: Array<{ name: string; purpose: string; dataSource: string }>;
  keyControls: string[];
  pdca: Array<{ phase: "Plan" | "Do" | "Check" | "Act"; title: string; actions: string[] }>;
  values: string[];
  plans: ManagedCapacityPlan[];
  improvementActions: string[];
}

export function buildCapacityManagementOverview(overview: DashboardOverview): CapacityManagementOverview {
  const plans = buildCapacityPlans(overview);
  const activePlans = plans.filter((plan) => plan.status !== "optimizing");
  const capacityGaps = activePlans.filter((plan) => plan.gapPercent > 0).length;
  const severeGaps = activePlans.filter((plan) => plan.severity === "P0" || plan.severity === "P1").length;
  const monitoredItems = activePlans.filter((plan) => plan.stage === "monitoring" || plan.stage === "assessment").length;
  const planCompletionRate = plans.length ? Math.round((plans.filter((plan) => plan.stage !== "demand" && plan.stage !== "analysis").length / plans.length) * 100) : 100;
  const forecastAccuracyRate = Math.max(85, 98 - severeGaps * 3 - capacityGaps);
  const campusUtilizationValue = Math.round(overview.metrics.itLoadMw / Math.max(overview.site.itCapacityMw, 1) * 100);
  const monitoredRackCapacities = overview.capacities.filter(
    (capacity) => capacity.domain === "PWR" && /单柜|rack|pdu/i.test(capacity.name)
  );
  const monitoredRackUsed = monitoredRackCapacities.reduce((total, capacity) => total + capacity.used, 0);
  const monitoredRackTotal = monitoredRackCapacities.reduce((total, capacity) => total + capacity.total, 0);
  const monitoredRackValue = monitoredRackTotal > 0 ? Math.round(monitoredRackUsed / monitoredRackTotal * 100) : 0;
  const updatedAt = new Date().toISOString();
  const campusUtilizationRate = operationalMetric(campusUtilizationValue, {
    unit: "%",
    source: "站点规划容量与当前样本 IT 负载",
    scope: `${overview.site.name} 园区规划口径`,
    timeWindow: "当前快照",
    formula: "当前 IT 负载 MW / 园区规划 IT 容量 MW × 100%",
    quality: "derived",
    status: campusUtilizationValue >= 70 ? "pass" : "warn",
    updatedAt
  });
  const monitoredRackUtilizationRate = operationalMetric(monitoredRackValue, {
    unit: "%",
    source: "容量台账中的受监控机柜/末端配电项",
    scope: `${monitoredRackCapacities.length} 个受监控容量项`,
    timeWindow: "当前快照",
    formula: "受监控容量项 used 合计 / total 合计 × 100%",
    quality: monitoredRackCapacities.length ? "measured" : "unavailable",
    status: monitoredRackCapacities.length === 0 ? "unknown" : monitoredRackValue > 90 ? "fail" : monitoredRackValue > 80 ? "warn" : "pass",
    updatedAt
  });
  const reportTimelinessRate = capacityGaps > 0 ? 96 : 100;

  return {
    summary: {
      managedItems: activePlans.length,
      capacityGaps,
      severeGaps,
      monitoredItems,
      planCompletionRate,
      forecastAccuracyRate,
      campusUtilizationRate,
      monitoredRackUtilizationRate,
      reportTimelinessRate
    },
    lifecycle: buildCapacityLifecycle(plans),
    dimensions: capacityDimensions,
    demandTypes: capacityDemandTypes,
    baselines: capacityBaselines,
    roles: capacityRoles,
    kpis: buildCapacityKpis({
      planCompletionRate,
      forecastAccuracyRate,
      campusUtilizationRate,
      monitoredRackUtilizationRate,
      reportTimelinessRate,
      severeGaps,
      updatedAt
    }),
    reports: capacityReports,
    tools: capacityTools,
    keyControls: capacityKeyControls,
    pdca: capacityPdcaActions,
    values: capacityValues,
    plans,
    improvementActions: buildCapacityImprovementActions({
      capacityGaps,
      severeGaps,
      planCompletionRate,
      monitoredRackUtilizationRate: monitoredRackUtilizationRate.value
    })
  };
}

function buildCapacityPlans(overview: DashboardOverview): ManagedCapacityPlan[] {
  const capacityPlans = overview.capacities.map((capacity) => planFromCapacity(capacity));
  const representedDimensions = new Set(capacityPlans.map((plan) => plan.dimension));
  const baselinePlans = capacityDimensions
    .filter((dimension) => !representedDimensions.has(dimension.dimension))
    .slice(0, 4)
    .map((dimension, index) => baselinePlanFromDimension(dimension, overview, index));

  return [...capacityPlans, ...baselinePlans].sort(
    (planA, planB) => severityRank(planB.severity) - severityRank(planA.severity) || planB.utilizationPercent - planA.utilizationPercent
  );
}

function planFromCapacity(capacity: CapacitySnapshot): ManagedCapacityPlan {
  const utilizationPercent = Math.round((capacity.used / Math.max(capacity.total, 1)) * 100);
  const gapPercent = Math.max(0, utilizationPercent - 80);
  const dimension = dimensionFromDomain(capacity.domain);
  const stage = stageFromCapacity(capacity);
  return {
    id: `cap-plan-${capacity.id}`,
    title: capacity.name,
    dimension,
    demandType: demandTypeFromCapacity(capacity),
    domain: capacity.domain,
    severity: capacity.severity,
    status: statusFromStage(stage),
    stage,
    owner: capacity.ownerTeam ?? ownerForDomain(capacity.domain),
    utilizationPercent,
    gapPercent,
    baseline: baselineForDimension(dimension),
    businessDriver: capacity.budgetImpact ?? capacity.evidence,
    forecast: capacity.targetDate ? `${capacity.targetDate} 前完成容量闭合` : "纳入月度容量预测与评审",
    recommendation: capacity.mitigation ?? "制定容量规划方案、资源配置方案和成本收益分析。",
    targetDate: capacity.targetDate ?? "本周期评审",
    expectedBenefit: capacity.severity === "P0" || capacity.severity === "P1" ? "降低运营风险，保障业务连续性。" : "优化资源利用率，降低成本。",
    linkedCapacityIds: [capacity.id],
    linkedAlarmIds: capacity.relatedAlarmIds ?? [],
    linkedWorkOrderIds: capacity.relatedWorkOrderIds ?? []
  };
}

function baselinePlanFromDimension(dimension: CapacityDimensionPolicy, overview: DashboardOverview, index: number): ManagedCapacityPlan {
  const utilizationPercent = Math.min(90, Math.max(45, Math.round((overview.metrics.itLoadMw / Math.max(overview.site.itCapacityMw, 1)) * 100) + index * 4));
  const stage: CapacityStageId = index % 2 === 0 ? "monitoring" : "analysis";
  return {
    id: `cap-plan-baseline-${dimension.domain}-${index}`,
    title: `${dimension.dimension}容量基线维护`,
    dimension: dimension.dimension,
    demandType: index % 2 === 0 ? "资源优化需求" : "业务增长需求",
    domain: dimension.domain,
    severity: utilizationPercent >= 85 ? "P1" : utilizationPercent >= 75 ? "P2" : "P3",
    status: statusFromStage(stage),
    stage,
    owner: ownerForDomain(dimension.domain),
    utilizationPercent,
    gapPercent: Math.max(0, utilizationPercent - 80),
    baseline: baselineForDimension(dimension.dimension),
    businessDriver: dimension.scope,
    forecast: "纳入季度容量预测和滚动规划。",
    recommendation: "持续监控使用趋势，复核阈值和资源配额。",
    targetDate: "季度评审",
    expectedBenefit: "提升资源利用率并避免过度配置。",
    linkedCapacityIds: [],
    linkedAlarmIds: [],
    linkedWorkOrderIds: []
  };
}

function buildCapacityLifecycle(plans: ManagedCapacityPlan[]): CapacityLifecycleStage[] {
  const stages: Array<Omit<CapacityLifecycleStage, "activeCount">> = [
    { id: "demand", index: 1, title: "需求收集", description: "收集业务发展计划、项目需求、资源变更需求并确认范围。", outputs: ["需求清单", "业务驱动", "容量范围"] },
    { id: "analysis", index: 2, title: "容量分析", description: "分析历史趋势、资源使用、增长趋势并识别瓶颈与风险。", outputs: ["趋势分析", "瓶颈识别", "缺口判断"] },
    { id: "planning", index: 3, title: "容量规划", description: "制定容量规划方案、资源配置策略和容量规划报告。", outputs: ["规划方案", "预算估算", "容量报告"] },
    { id: "implementation", index: 4, title: "容量实施", description: "资源采购部署、配置上线、执行验证并更新容量基线。", outputs: ["实施记录", "配置变更", "容量基线"] },
    { id: "monitoring", index: 5, title: "容量监控", description: "实时监控资源使用，分析趋势和容量余量并可视化。", outputs: ["监控看板", "趋势曲线", "预警"] },
    { id: "assessment", index: 6, title: "容量评估", description: "定期评估容量预测、规划效果和资源利用效率。", outputs: ["评估报告", "优化建议", "机会识别"] },
    { id: "optimization", index: 7, title: "持续优化", description: "优化资源配置、回收闲置资源、沉淀经验并持续改进。", outputs: ["优化记录", "经验库", "成本收益"] }
  ];
  return stages.map((stage) => ({ ...stage, activeCount: plans.filter((plan) => plan.stage === stage.id).length }));
}

function buildCapacityKpis(input: {
  planCompletionRate: number;
  forecastAccuracyRate: number;
  campusUtilizationRate: OperationalMetric<number>;
  monitoredRackUtilizationRate: OperationalMetric<number>;
  reportTimelinessRate: number;
  severeGaps: number;
  updatedAt: string;
}): CapacityKpi[] {
  const derived = (label: string, value: string, target: string, formula: string, status: CapacityKpi["status"]) =>
    managementKpi(label, value, target, {
      unit: value.includes("%") ? "%" : "count",
      source: "容量管理台账推导",
      scope: "当前容量规划队列",
      timeWindow: "当前快照",
      formula,
      quality: "derived",
      status,
      updatedAt: input.updatedAt
    });
  const metricToKpi = (label: string, value: string, target: string, metric: OperationalMetric<number>): CapacityKpi => ({
    ...metric,
    label,
    value,
    target
  });
  return [
    derived("容量规划完成率", `${input.planCompletionRate}%`, "≥ 90%", "已进入规划后阶段的容量项 / 全部容量项", input.planCompletionRate >= 90 ? "pass" : input.planCompletionRate >= 80 ? "warn" : "fail"),
    derived("容量预测准确率", `${input.forecastAccuracyRate}%`, "≥ 85%", "基于缺口与高风险数量的试点估算", input.forecastAccuracyRate >= 85 ? "pass" : "fail"),
    metricToKpi("园区规划利用率", `${input.campusUtilizationRate.value}%`, "仅作规划参考", input.campusUtilizationRate),
    metricToKpi("受监控机柜利用率", input.monitoredRackUtilizationRate.quality === "unavailable" ? "暂无数据" : `${input.monitoredRackUtilizationRate.value}%`, "≤ 80%", input.monitoredRackUtilizationRate),
    derived("容量风险事件数", `${input.severeGaps}`, "= 0", "P0/P1 活动容量缺口数量", input.severeGaps === 0 ? "pass" : "warn"),
    derived("容量评估按时完成率", `${input.reportTimelinessRate}%`, "≥ 95%", "按当前容量缺口状态推导", input.reportTimelinessRate >= 95 ? "pass" : "warn"),
    managementKpi("成本优化率（年）", "暂无数据", "≥ 10%", {
      unit: "%",
      source: "财务成本台账未接入",
      scope: "年度容量优化",
      timeWindow: "年度",
      formula: "节约成本 / 基准成本",
      quality: "unavailable",
      status: "unknown",
      updatedAt: input.updatedAt
    })
  ];
}

function buildCapacityImprovementActions(input: { capacityGaps: number; severeGaps: number; planCompletionRate: number; monitoredRackUtilizationRate: number }) {
  return [
    input.capacityGaps > 0 ? `存在 ${input.capacityGaps} 个容量缺口，需输出短期扩容、长期扩容和资源优化方案。` : "暂无容量缺口，保持滚动预测与基线复核。",
    input.severeGaps > 0 ? `高风险容量项 ${input.severeGaps} 个，优先绑定工单、预算和审批路径。` : "高风险容量受控，可推进成本优化。",
    input.monitoredRackUtilizationRate > 90 ? "受监控机柜利用率超过安全阈值，应优先实施负载迁移和扩容。" : "受监控机柜容量处于可管理区间，继续监控局部瓶颈。",
    input.planCompletionRate < 90 ? "容量规划完成率不足，补齐需求收集、预测模型和规划报告。" : "容量规划进度可接受，进入评估与优化闭环。"
  ];
}

function stageFromCapacity(capacity: CapacitySnapshot): CapacityStageId {
  if (capacity.severity === "P0" && !capacity.mitigation) return "analysis";
  if (capacity.approvalRequired) return "planning";
  if (capacity.relatedWorkOrderIds?.length) return "implementation";
  if (capacity.mitigation) return "monitoring";
  if (capacity.severity === "P3") return "assessment";
  return "planning";
}

function statusFromStage(stage: CapacityStageId): CapacityStatus {
  if (stage === "demand") return "collecting";
  if (stage === "analysis") return "analyzing";
  if (stage === "planning") return "planning";
  if (stage === "implementation") return "implementing";
  if (stage === "monitoring") return "monitoring";
  if (stage === "assessment") return "assessing";
  return "optimizing";
}

function dimensionFromDomain(domain: Domain): CapacityDimension {
  if (domain === "PWR") return "供配电系统";
  if (domain === "LC" || domain === "COOLING") return "制冷系统";
  if (domain === "BMS") return "服务与应用";
  if (domain === "STR") return "机房环境";
  return "网络带宽";
}

function demandTypeFromCapacity(capacity: CapacitySnapshot): CapacityDemandType {
  if (capacity.severity === "P0" || capacity.severity === "P1") return "业务增长需求";
  if (capacity.approvalRequired) return "项目建设需求";
  if (capacity.budgetImpact) return "资源优化需求";
  if (capacity.domain === "SAF") return "合规与安全需求";
  return "技术升级需求";
}

function baselineForDimension(dimension: CapacityDimension) {
  const baseline = capacityBaselines.find((item) => item.category === dimension);
  return baseline ? `${baseline.indicator} 推荐 ${baseline.recommended}，预警 ${baseline.warning}` : "资源使用率推荐 < 70%，预警 80%。";
}

function ownerForDomain(domain: Domain) {
  const owners: Record<Domain, string> = {
    PWR: "供配电容量管理员",
    STR: "机房环境容量管理员",
    LC: "制冷容量管理员",
    BMS: "系统容量管理员",
    SAF: "安全容量管理员",
    COOLING: "制冷容量管理员"
  };
  return owners[domain];
}

function severityRank(severity: Severity) {
  if (severity === "P0") return 4;
  if (severity === "P1") return 3;
  if (severity === "P2") return 2;
  return 1;
}

export const capacityDimensions: CapacityDimensionPolicy[] = [
  { dimension: "机房环境", domain: "STR", scope: "温度、湿度、气流、机位空间等。", indicators: ["温度", "湿度", "机位余量", "空间利用率"] },
  { dimension: "供配电系统", domain: "PWR", scope: "市电容量、UPS、配电、PDU、机柜用电等。", indicators: ["UPS负载率", "PDU负载率", "冗余容量"] },
  { dimension: "制冷系统", domain: "COOLING", scope: "冷量、CRAC/精密空调、冷站、冷冻水等。", indicators: ["空调负载率", "冷机COP", "冷量余量"] },
  { dimension: "IT设备", domain: "BMS", scope: "服务器、存储、网络、安全、备份等。", indicators: ["CPU使用率", "存储使用率", "虚拟化利用率"] },
  { dimension: "网络带宽", domain: "BMS", scope: "内网带宽、外网带宽、链路、端口等。", indicators: ["链路利用率", "端口余量", "带宽峰值"] },
  { dimension: "服务与应用", domain: "BMS", scope: "虚拟化资源、数据库、中间件、应用等。", indicators: ["服务容量", "实例余量", "业务峰值"] }
];

const capacityDemandTypes = [
  { type: "业务增长需求" as const, description: "业务扩张带来的容量需求。", examples: ["业务量增长", "用户增长", "训练任务增长"] },
  { type: "项目建设需求" as const, description: "新建/改造项目带来的容量需求。", examples: ["新机房", "新系统", "新增区域"] },
  { type: "技术升级需求" as const, description: "技术更新带来的容量需求。", examples: ["架构升级", "设备替换", "平台演进"] },
  { type: "资源优化需求" as const, description: "资源整合与优化带来的容量需求。", examples: ["闲置回收", "配额优化", "成本降低"] },
  { type: "合规与安全需求" as const, description: "合规和安全要求带来的容量需求。", examples: ["冗余要求", "审计要求", "安全隔离"] }
];

const capacityBaselines: CapacityBaselinePolicy[] = [
  { category: "机房环境", indicator: "温度(℃)", recommended: "18 - 27", warning: "28", critical: "30" },
  { category: "机房环境", indicator: "湿度(%)", recommended: "40% - 60%", warning: "65%", critical: "70%" },
  { category: "供配电系统", indicator: "UPS负载率", recommended: "< 70%", warning: "80%", critical: "90%" },
  { category: "供配电系统", indicator: "PDU负载率", recommended: "< 70%", warning: "80%", critical: "90%" },
  { category: "制冷系统", indicator: "空调负载率", recommended: "< 70%", warning: "80%", critical: "90%" },
  { category: "制冷系统", indicator: "冷机COP", recommended: "≥ 3.0", warning: "2.5", critical: "2.0" },
  { category: "IT设备", indicator: "服务器CPU使用率", recommended: "< 70%", warning: "80%", critical: "90%" },
  { category: "IT设备", indicator: "存储使用率", recommended: "< 70%", warning: "80%", critical: "90%" },
  { category: "网络带宽", indicator: "链路利用率", recommended: "< 70%", warning: "80%", critical: "90%" }
];

const capacityRoles: CapacityRoleResponsibility[] = [
  { role: "容量管理经理", responsibilities: ["制定容量策略与目标", "审批容量规划与方案", "监督容量管理执行"] },
  { role: "容量分析师", responsibilities: ["收集与分析容量数据", "进行容量预测与评估", "输出容量报告与建议"] },
  { role: "系统管理员", responsibilities: ["配置监控与数据采集", "维护设备与资源信息", "处理容量相关告警"] },
  { role: "业务部门", responsibilities: ["提供业务增长计划", "提出容量需求", "反馈容量使用情况"] },
  { role: "财务部门", responsibilities: ["参与成本效益评估", "支持预算与费用分析", "评估资源投资回报"] }
];

const capacityReports = [
  { name: "容量仪表盘（实时）", cycle: "实时", purpose: "展示核心容量指标和趋势。" },
  { name: "容量使用报告", cycle: "日/周/月", purpose: "展示容量使用情况和异常。" },
  { name: "容量预测报告", cycle: "季/年", purpose: "预测增长趋势和容量缺口。" },
  { name: "容量评估报告", cycle: "月/季", purpose: "评估规划效果和执行成效。" },
  { name: "容量规划建议报告", cycle: "按需", purpose: "输出扩容、优化和预算建议。" },
  { name: "容量优化与成本分析报告", cycle: "月/季", purpose: "识别成本优化和资源回收机会。" }
];

const capacityTools = [
  { name: "DCIM/基础设施管理平台", purpose: "基础设施容量和资产数据。", dataSource: "机房、供电、制冷、空间" },
  { name: "监控与告警平台", purpose: "实时采集容量指标。", dataSource: "指标、阈值、告警" },
  { name: "ITSM/工单管理系统", purpose: "承接容量工单和审批。", dataSource: "工单、变更、审批" },
  { name: "CMDB/配置管理数据库", purpose: "维护配置关系和资产基线。", dataSource: "配置项、依赖关系" },
  { name: "虚拟化/云管理平台", purpose: "管理计算、存储和虚拟化资源。", dataSource: "虚拟机、配额、集群" },
  { name: "网络管理系统", purpose: "采集链路、端口和带宽容量。", dataSource: "链路、端口、流量" },
  { name: "业务系统与需求系统", purpose: "收集业务预测和新增需求。", dataSource: "业务增长、项目计划" }
];

const capacityKeyControls = [
  "建立准确的容量数据资产，保证数据完整与一致。",
  "基于业务发展与历史数据，科学预测容量需求。",
  "制定合理的容量基线与阈值，及时识别风险。",
  "实现容量监控可视化，提升管理效率。",
  "持续优化资源配置，提升利用率、降低成本。",
  "建立容量评估与改进机制，形成闭环管理。"
];

const capacityPdcaActions: CapacityManagementOverview["pdca"] = [
  { phase: "Plan", title: "规划", actions: ["定期评审容量策略与目标", "分析容量趋势与风险", "优化容量标准与流程"] },
  { phase: "Do", title: "执行", actions: ["实施容量规划", "更新容量基线", "输出容量报告"] },
  { phase: "Check", title: "评估", actions: ["评估规划效果", "复核资源利用", "识别优化机会"] },
  { phase: "Act", title: "改进", actions: ["优化资源配置", "沉淀最佳实践", "提升管理成熟度"] }
];

const capacityValues = [
  "保障业务连续性",
  "优化资源利用",
  "降低运营风险",
  "提升管理效率",
  "支持战略决策",
  "实现可持续发展"
];
