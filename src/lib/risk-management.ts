import type { AlarmEvent, CapacitySnapshot, ControlRecommendation, DashboardOverview, Domain, Severity, WorkOrder } from "./types";
import { managementKpi, type ManagementKpi } from "./operational-metric.ts";

export type RiskCategory = "基础设施风险" | "安全风险" | "IT系统风险" | "环境风险" | "网络风险" | "供应链风险";
export type RiskStageId = "identify" | "analyze" | "evaluate" | "respond" | "monitor" | "review" | "improve";
export type RiskLevel = "极高" | "高" | "中" | "低" | "极低";
export type RiskStrategy = "规避风险" | "降低风险" | "转移风险" | "接受风险";
export type RiskStatus = "identified" | "analyzing" | "evaluating" | "responding" | "monitoring" | "reviewing" | "improving" | "closed";

export interface RiskLifecycleStage {
  id: RiskStageId;
  index: number;
  title: string;
  description: string;
  evidence: string[];
  activeCount: number;
}

export interface RiskLevelPolicy {
  level: RiskLevel;
  scoreRange: string;
  description: string;
  response: string;
}

export interface RiskStrategyPolicy {
  strategy: RiskStrategy;
  description: string;
  examples: string[];
}

export interface RiskRoleResponsibility {
  role: string;
  responsibilities: string[];
}

export type RiskKri = ManagementKpi;

export interface ManagedRisk {
  id: string;
  title: string;
  category: RiskCategory;
  domain: Domain;
  level: RiskLevel;
  likelihood: 1 | 2 | 3 | 4 | 5;
  impact: 1 | 2 | 3 | 4 | 5;
  score: number;
  stage: RiskStageId;
  status: RiskStatus;
  strategy: RiskStrategy;
  owner: string;
  source: "alarm" | "capacity" | "work_order" | "control_recommendation";
  scope: string;
  trigger: string;
  mitigation: string;
  monitoring: string;
  reviewCycle: string;
  accepted: boolean;
  linkedAlarmIds: string[];
  linkedCapacityIds: string[];
  linkedWorkOrderIds: string[];
  linkedRecommendationIds: string[];
}

export interface RiskMatrixCell {
  likelihood: number;
  impact: number;
  level: RiskLevel;
  count: number;
}

export interface RiskManagementOverview {
  summary: {
    totalRisks: number;
    highRisks: number;
    acceptedRisks: number;
    monitoredRisks: number;
    identificationCoverageRate: number;
    controlCompletionRate: number;
    reviewTimelinessRate: number;
  };
  lifecycle: RiskLifecycleStage[];
  matrix: RiskMatrixCell[];
  levelPolicies: RiskLevelPolicy[];
  strategyPolicies: RiskStrategyPolicy[];
  categories: Array<{ category: RiskCategory; count: number; scope: string }>;
  roles: RiskRoleResponsibility[];
  kris: RiskKri[];
  supportSystem: Array<{ name: string; purpose: string; evidence: string }>;
  methods: Array<{ name: string; purpose: string }>;
  governanceGuarantees: Array<{ name: string; description: string }>;
  values: string[];
  risks: ManagedRisk[];
  improvementActions: string[];
}

export function buildRiskManagementOverview(overview: DashboardOverview): RiskManagementOverview {
  const risks = buildManagedRisks(overview);
  const activeRisks = risks.filter((risk) => risk.status !== "closed");
  const highRisks = activeRisks.filter((risk) => risk.level === "极高" || risk.level === "高").length;
  const acceptedRisks = activeRisks.filter((risk) => risk.accepted).length;
  const monitoredRisks = activeRisks.filter((risk) => risk.stage === "monitor" || risk.stage === "review").length;
  const identifiedSources = new Set(risks.map((risk) => `${risk.source}:${risk.domain}`)).size;
  const possibleSources = Math.max(identifiedSources, overview.capacities.length + overview.alarms.length + overview.workOrders.length + overview.recommendations.length);
  const identificationCoverageRate = possibleSources ? Math.min(100, Math.round((identifiedSources / possibleSources) * 100)) : 100;
  const controlCompletionRate = activeRisks.length ? Math.round((activeRisks.filter((risk) => risk.stage !== "identify" && risk.stage !== "analyze").length / activeRisks.length) * 100) : 100;
  const reviewTimelinessRate = activeRisks.length ? Math.max(80, 100 - highRisks * 4 - acceptedRisks * 2) : 100;

  return {
    summary: {
      totalRisks: activeRisks.length,
      highRisks,
      acceptedRisks,
      monitoredRisks,
      identificationCoverageRate,
      controlCompletionRate,
      reviewTimelinessRate
    },
    lifecycle: buildRiskLifecycle(activeRisks),
    matrix: buildRiskMatrix(activeRisks),
    levelPolicies: riskLevelPolicies,
    strategyPolicies: riskStrategyPolicies,
    categories: buildRiskCategories(activeRisks),
    roles: riskRoles,
    kris: buildRiskKris({ highRisks, identificationCoverageRate, controlCompletionRate, reviewTimelinessRate }),
    supportSystem: riskSupportSystem,
    methods: riskManagementMethods,
    governanceGuarantees: riskGovernanceGuarantees,
    values: riskManagementValues,
    risks,
    improvementActions: buildRiskImprovementActions({ highRisks, acceptedRisks, controlCompletionRate, reviewTimelinessRate })
  };
}

function buildManagedRisks(overview: DashboardOverview): ManagedRisk[] {
  const capacityRisks = overview.capacities.map((capacity) => riskFromCapacity(capacity));
  const alarmRisks = overview.alarms.filter((alarm) => alarm.status !== "closed").map((alarm) => riskFromAlarm(alarm));
  const workOrderRisks = overview.workOrders.filter((order) => order.status !== "closed").map((order) => riskFromWorkOrder(order));
  const recommendationRisks = overview.recommendations
    .filter((recommendation) => recommendation.status !== "rejected")
    .map((recommendation) => riskFromRecommendation(recommendation));

  return [...capacityRisks, ...alarmRisks, ...workOrderRisks, ...recommendationRisks].sort(
    (riskA, riskB) => riskB.score - riskA.score || levelRank(riskB.level) - levelRank(riskA.level)
  );
}

function riskFromCapacity(capacity: CapacitySnapshot): ManagedRisk {
  const likelihood = likelihoodFromSeverity(capacity.severity);
  const impact = impactFromSeverity(capacity.severity);
  const score = likelihood * impact;
  const level = levelFromScore(score);
  const stage: RiskStageId = capacity.mitigation ? "respond" : "evaluate";
  return {
    id: `risk-cap-${capacity.id}`,
    title: capacity.name,
    category: categoryFromDomain(capacity.domain),
    domain: capacity.domain,
    level,
    likelihood,
    impact,
    score,
    stage,
    status: statusFromStage(stage),
    strategy: strategyForRisk(level, Boolean(capacity.mitigation)),
    owner: capacity.ownerTeam ?? ownerForDomain(capacity.domain),
    source: "capacity",
    scope: capacity.evidence,
    trigger: `容量 ${capacity.used}/${capacity.total}${capacity.unit}`,
    mitigation: capacity.mitigation ?? "补充风险应对计划和责任人。",
    monitoring: "关键容量 KRI、趋势曲线、阈值预警。",
    reviewCycle: capacity.severity === "P0" ? "每日评审" : "每周评审",
    accepted: score <= 6,
    linkedAlarmIds: capacity.relatedAlarmIds ?? [],
    linkedCapacityIds: [capacity.id],
    linkedWorkOrderIds: capacity.relatedWorkOrderIds ?? [],
    linkedRecommendationIds: []
  };
}

function riskFromAlarm(alarm: AlarmEvent): ManagedRisk {
  const likelihood = likelihoodFromAlarm(alarm.level);
  const impact = impactFromAlarm(alarm.level);
  const score = likelihood * impact;
  const level = levelFromScore(score);
  const stage: RiskStageId = alarm.status === "acknowledged" ? "respond" : "identify";
  return {
    id: `risk-alarm-${alarm.id}`,
    title: alarm.title,
    category: categoryFromDomain(alarm.domain),
    domain: alarm.domain,
    level,
    likelihood,
    impact,
    score,
    stage,
    status: statusFromStage(stage),
    strategy: strategyForRisk(level, alarm.status === "acknowledged"),
    owner: alarm.ownerTeam ?? ownerForDomain(alarm.domain),
    source: "alarm",
    scope: alarm.businessImpact ?? alarm.description,
    trigger: alarm.description,
    mitigation: alarm.suggestedAction,
    monitoring: alarm.runbook ?? "风险预警与告警趋势监控。",
    reviewCycle: alarm.level === "S1" ? "每日评审" : "每周评审",
    accepted: false,
    linkedAlarmIds: [alarm.id],
    linkedCapacityIds: alarm.relatedCapacityIds ?? [],
    linkedWorkOrderIds: [],
    linkedRecommendationIds: []
  };
}

function riskFromWorkOrder(order: WorkOrder): ManagedRisk {
  const likelihood = likelihoodFromSeverity(order.severity);
  const impact = impactFromSeverity(order.severity);
  const score = likelihood * impact;
  const level = levelFromScore(score);
  const stage: RiskStageId = order.status === "pending_review" ? "review" : order.status === "in_progress" ? "monitor" : "respond";
  return {
    id: `risk-wo-${order.id}`,
    title: order.title,
    category: categoryFromDomain(order.domain),
    domain: order.domain,
    level,
    likelihood,
    impact,
    score,
    stage,
    status: statusFromStage(stage),
    strategy: strategyForRisk(level, order.evidenceSubmitted.length >= order.evidenceRequired.length),
    owner: order.assignee,
    source: "work_order",
    scope: order.businessImpact ?? order.closeCondition,
    trigger: order.closeCondition,
    mitigation: order.managementCheckpoint ?? "按工单证据清单完成风险控制。",
    monitoring: "工单 SLA、证据齐套率、复核状态。",
    reviewCycle: order.severity === "P0" ? "每日评审" : "每周评审",
    accepted: false,
    linkedAlarmIds: order.alarmId ? [order.alarmId] : [],
    linkedCapacityIds: order.relatedCapacityIds ?? [],
    linkedWorkOrderIds: [order.id],
    linkedRecommendationIds: order.relatedRecommendationIds ?? []
  };
}

function riskFromRecommendation(recommendation: ControlRecommendation): ManagedRisk {
  const likelihood = likelihoodFromSeverity(recommendation.riskLevel);
  const impact = impactFromSeverity(recommendation.riskLevel);
  const score = likelihood * impact;
  const level = levelFromScore(score);
  const stage: RiskStageId = recommendation.status === "executed" ? "review" : recommendation.status === "approved" ? "monitor" : "respond";
  return {
    id: `risk-rec-${recommendation.id}`,
    title: recommendation.title,
    category: categoryFromDomain(recommendation.domain),
    domain: recommendation.domain,
    level,
    likelihood,
    impact,
    score,
    stage,
    status: statusFromStage(stage),
    strategy: strategyForRisk(level, recommendation.status === "approved" || recommendation.status === "executed"),
    owner: recommendation.approvedBy ?? ownerForDomain(recommendation.domain),
    source: "control_recommendation",
    scope: recommendation.impactScope,
    trigger: recommendation.recommendation,
    mitigation: recommendation.rollbackPlan,
    monitoring: recommendation.changeWindow ?? "关键风险指标 KRI 和控制执行记录。",
    reviewCycle: recommendation.riskLevel === "P0" ? "每日评审" : "每周评审",
    accepted: recommendation.riskLevel === "P3",
    linkedAlarmIds: recommendation.sourceAlarmId ? [recommendation.sourceAlarmId] : [],
    linkedCapacityIds: [],
    linkedWorkOrderIds: recommendation.relatedWorkOrderId ? [recommendation.relatedWorkOrderId] : [],
    linkedRecommendationIds: [recommendation.id]
  };
}

function buildRiskLifecycle(risks: ManagedRisk[]): RiskLifecycleStage[] {
  const stages: Array<Omit<RiskLifecycleStage, "activeCount">> = [
    { id: "identify", index: 1, title: "风险识别", description: "资产梳理、威胁识别、脆弱性识别、历史事件分析，形成风险清单。", evidence: ["资产清单", "威胁清单", "风险清单"] },
    { id: "analyze", index: 2, title: "风险分析", description: "分析风险数据、影响范围、发生可能性和现有控制措施。", evidence: ["数据分析", "影响范围", "控制现状"] },
    { id: "evaluate", index: 3, title: "风险评估", description: "判定风险等级、排序优先级并输出评估结果。", evidence: ["风险矩阵", "等级判定", "评估报告"] },
    { id: "respond", index: 4, title: "风险应对", description: "规避、降低、转移或接受风险，制定应对计划。", evidence: ["应对策略", "控制措施", "责任人"] },
    { id: "monitor", index: 5, title: "风险监控", description: "监控关键风险指标、控制效果和预警状态。", evidence: ["KRI", "预警", "趋势"] },
    { id: "review", index: 6, title: "风险评审", description: "定期评审风险状态、更新记录并调整等级。", evidence: ["评审记录", "风险等级", "复核意见"] },
    { id: "improve", index: 7, title: "持续改进", description: "实施改进措施、优化控制策略、沉淀经验。", evidence: ["改进项", "流程优化", "经验库"] }
  ];
  return stages.map((stage) => ({ ...stage, activeCount: risks.filter((risk) => risk.stage === stage.id).length }));
}

function buildRiskMatrix(risks: ManagedRisk[]): RiskMatrixCell[] {
  const cells: RiskMatrixCell[] = [];
  for (let impact = 5; impact >= 1; impact -= 1) {
    for (let likelihood = 1; likelihood <= 5; likelihood += 1) {
      const score = likelihood * impact;
      cells.push({
        likelihood,
        impact,
        level: levelFromScore(score),
        count: risks.filter((risk) => risk.likelihood === likelihood && risk.impact === impact).length
      });
    }
  }
  return cells;
}

function buildRiskCategories(risks: ManagedRisk[]) {
  const scopes: Record<RiskCategory, string> = {
    基础设施风险: "供配电、制冷、消防、安防等。",
    安全风险: "信息安全、物理安全、人员安全等。",
    IT系统风险: "服务器、存储、虚拟化、中间件等。",
    环境风险: "温湿度、漏水、火灾、自然灾害等。",
    网络风险: "网络设备、链路、带宽、DNS 等。",
    供应链风险: "供应商、备件、外包服务等。"
  };
  return (Object.keys(scopes) as RiskCategory[]).map((category) => ({
    category,
    count: risks.filter((risk) => risk.category === category).length,
    scope: scopes[category]
  }));
}

function buildRiskKris(input: { highRisks: number; identificationCoverageRate: number; controlCompletionRate: number; reviewTimelinessRate: number }): RiskKri[] {
  const updatedAt = new Date().toISOString();
  const derived = (label: string, value: string, target: string, status: RiskKri["status"], formula: string) =>
    managementKpi(label, value, target, {
      unit: value.includes("%") ? "%" : "count",
      source: "风险台账与关联对象推导",
      scope: "当前活动风险",
      timeWindow: "当前快照",
      formula,
      quality: "derived",
      status,
      updatedAt
    });
  return [
    derived("重大风险数量", `${input.highRisks}`, "≤ 5个", input.highRisks <= 5 ? "pass" : input.highRisks <= 10 ? "warn" : "fail", "极高与高等级活动风险数量"),
    derived("高风险数量", `${input.highRisks}`, "≤ 10个", input.highRisks <= 10 ? "pass" : "fail", "极高与高等级活动风险数量"),
    derived("风险识别覆盖率", `${input.identificationCoverageRate}%`, "≥ 95%", input.identificationCoverageRate >= 95 ? "pass" : input.identificationCoverageRate >= 85 ? "warn" : "fail", "已识别来源域 / 可识别关联对象"),
    derived("风险评估及时率", `${input.reviewTimelinessRate}%`, "≥ 90%", input.reviewTimelinessRate >= 90 ? "pass" : "warn", "按高风险与已接受风险数量估算"),
    derived("风险处置完成率", `${input.controlCompletionRate}%`, "≥ 95%", input.controlCompletionRate >= 95 ? "pass" : input.controlCompletionRate >= 85 ? "warn" : "fail", "已进入评估后阶段 / 活动风险"),
    managementKpi("风险事件发生率", "暂无数据", "持续下降", {
      unit: "%",
      source: "历史风险事件基线未接入",
      scope: "风险事件趋势",
      timeWindow: "滚动月度",
      formula: "风险事件数 / 统计周期",
      quality: "unavailable",
      status: "unknown",
      updatedAt
    })
  ];
}

function buildRiskImprovementActions(input: { highRisks: number; acceptedRisks: number; controlCompletionRate: number; reviewTimelinessRate: number }) {
  return [
    input.highRisks > 0 ? `高等级风险 ${input.highRisks} 个，需明确责任人、控制措施和评审周期。` : "高等级风险受控，保持 KRI 监控。",
    input.controlCompletionRate < 95 ? "风险处置完成率未达目标，应补齐应对计划和证据闭环。" : "风险处置闭环良好，继续优化控制策略。",
    input.acceptedRisks > 0 ? `已接受风险 ${input.acceptedRisks} 个，需纳入定期评审和监控。` : "无已接受风险积压，可推进持续改进复盘。",
    input.reviewTimelinessRate < 90 ? "风险评审及时率不足，调整评审节奏并固化周/月报。" : "评审节奏满足要求，沉淀风险经验库。"
  ];
}

function statusFromStage(stage: RiskStageId): RiskStatus {
  if (stage === "identify") return "identified";
  if (stage === "analyze") return "analyzing";
  if (stage === "evaluate") return "evaluating";
  if (stage === "respond") return "responding";
  if (stage === "monitor") return "monitoring";
  if (stage === "review") return "reviewing";
  return "improving";
}

function likelihoodFromSeverity(severity: Severity): 1 | 2 | 3 | 4 | 5 {
  if (severity === "P0") return 5;
  if (severity === "P1") return 4;
  if (severity === "P2") return 3;
  return 2;
}

function impactFromSeverity(severity: Severity): 1 | 2 | 3 | 4 | 5 {
  if (severity === "P0") return 5;
  if (severity === "P1") return 4;
  if (severity === "P2") return 3;
  return 2;
}

function likelihoodFromAlarm(level: AlarmEvent["level"]): 1 | 2 | 3 | 4 | 5 {
  if (level === "S1") return 5;
  if (level === "S2") return 4;
  if (level === "S3") return 3;
  return 2;
}

function impactFromAlarm(level: AlarmEvent["level"]): 1 | 2 | 3 | 4 | 5 {
  if (level === "S1") return 5;
  if (level === "S2") return 4;
  if (level === "S3") return 3;
  return 2;
}

function levelFromScore(score: number): RiskLevel {
  if (score >= 20) return "极高";
  if (score >= 12) return "高";
  if (score >= 6) return "中";
  if (score >= 3) return "低";
  return "极低";
}

function strategyForRisk(level: RiskLevel, controlled: boolean): RiskStrategy {
  if (level === "极高") return "规避风险";
  if (level === "高") return controlled ? "降低风险" : "规避风险";
  if (level === "中") return controlled ? "转移风险" : "降低风险";
  return "接受风险";
}

function levelRank(level: RiskLevel) {
  if (level === "极高") return 5;
  if (level === "高") return 4;
  if (level === "中") return 3;
  if (level === "低") return 2;
  return 1;
}

function categoryFromDomain(domain: Domain): RiskCategory {
  if (domain === "PWR" || domain === "LC" || domain === "COOLING") return "基础设施风险";
  if (domain === "SAF") return "安全风险";
  if (domain === "BMS") return "IT系统风险";
  if (domain === "STR") return "环境风险";
  return "供应链风险";
}

function ownerForDomain(domain: Domain) {
  const owners: Record<Domain, string> = {
    PWR: "供配电风险管理员",
    STR: "环境风险管理员",
    LC: "液冷风险管理员",
    BMS: "IT系统风险管理员",
    SAF: "安全风险管理员",
    COOLING: "制冷风险管理员"
  };
  return owners[domain];
}

const riskLevelPolicies: RiskLevelPolicy[] = [
  { level: "极高", scoreRange: "20-25", description: "可能性高、影响极大。", response: "立即处理，重点管控。" },
  { level: "高", scoreRange: "12-19", description: "可能性较高、影响较大。", response: "制定计划，优先处理。" },
  { level: "中", scoreRange: "6-11", description: "可能性一般、影响中等。", response: "关注监控，适时处理。" },
  { level: "低", scoreRange: "3-5", description: "可能性较低、影响较小。", response: "例行监控，低成本控制。" },
  { level: "极低", scoreRange: "1-2", description: "可能性很低、影响很小。", response: "接受风险，定期复查。" }
];

const riskStrategyPolicies: RiskStrategyPolicy[] = [
  { strategy: "规避风险", description: "终止或更改可能导致风险的活动。", examples: ["停用高危路径", "暂停高风险窗口"] },
  { strategy: "降低风险", description: "采取措施降低风险发生概率或影响。", examples: ["增加冗余", "优化阈值", "补充巡检"] },
  { strategy: "转移风险", description: "通过保险、外包等方式转移风险。", examples: ["维保合同", "供应商 SLA"] },
  { strategy: "接受风险", description: "风险在可接受范围内，持续监控。", examples: ["低风险登记", "定期复查"] }
];

const riskRoles: RiskRoleResponsibility[] = [
  { role: "运维经理", responsibilities: ["制定策略", "审批重大风险决策"] },
  { role: "风险管理员", responsibilities: ["组织风险管理流程", "跟踪风险状态"] },
  { role: "系统管理员", responsibilities: ["识别与评估系统风险", "实施控制"] },
  { role: "专业工程师", responsibilities: ["执行风险控制措施", "上报风险"] },
  { role: "内部审计", responsibilities: ["审核风险管理有效性", "提出改进建议"] }
];

const riskSupportSystem = [
  { name: "组织保障", purpose: "建立风险管理组织架构，明确职责分工。", evidence: "责任矩阵" },
  { name: "流程保障", purpose: "规范风险管理流程与操作标准。", evidence: "风险流程与 SOP" },
  { name: "制度保障", purpose: "完善风险管理制度与相关规范。", evidence: "制度文档" },
  { name: "技术保障", purpose: "风险管理工具与监控平台支持。", evidence: "KRI 看板" },
  { name: "文化保障", purpose: "强化风险意识，推动全员参与。", evidence: "培训与宣贯记录" }
];

const riskManagementMethods = [
  { name: "风险清单 RIL", purpose: "统一登记风险、责任人和应对状态。" },
  { name: "风险矩阵", purpose: "按可能性和影响评定风险等级。" },
  { name: "故障树分析 FTA", purpose: "定位关键故障路径和根因。" },
  { name: "失效模式分析 FMEA", purpose: "识别潜在失效模式和影响。" },
  { name: "关键风险指标 KRI", purpose: "监测风险趋势与预警阈值。" },
  { name: "风险仪表盘", purpose: "展示风险分布、等级和闭环状态。" }
];

const riskGovernanceGuarantees = [
  { name: "组织保障", description: "建立风险管理组织架构，明确职责分工。" },
  { name: "流程保障", description: "规范风险管理流程与操作标准。" },
  { name: "制度保障", description: "完善风险管理制度与相关规范。" },
  { name: "技术保障", description: "风险管理工具与监控平台支持。" },
  { name: "文化保障", description: "强化风险意识，推动全员参与。" }
];

const riskManagementValues = [
  "降低风险发生概率和影响",
  "提升业务连续性与可用性",
  "保障人员与资产安全",
  "满足合规要求与审计要求",
  "提升组织风险管理能力",
  "保障业务稳定运行"
];
