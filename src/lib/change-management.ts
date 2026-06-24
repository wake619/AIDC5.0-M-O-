import type { CapacitySnapshot, ControlRecommendation, DashboardOverview, Domain, Severity } from "./types";
import { managementKpi, type ManagementKpi } from "./operational-metric.ts";

export type ChangeClass = "S" | "N" | "M" | "E";
export type ChangeLifecycleStageId = "request" | "risk" | "approval" | "plan" | "implement" | "verify" | "close";
export type ChangeRiskLevel = "low" | "medium" | "high" | "emergency";
export type ChangeStatus = "requested" | "assessing" | "approving" | "planning" | "implementing" | "verifying" | "closed" | "rollback";

export interface ChangeLifecycleStage {
  id: ChangeLifecycleStageId;
  index: number;
  title: string;
  description: string;
  controls: string[];
  activeCount: number;
}

export interface ChangeClassificationPolicy {
  classId: ChangeClass;
  name: string;
  definition: string;
  example: string;
  approval: string;
}

export interface ChangeRiskDimension {
  name: string;
  description: string;
  weight: number;
}

export interface ChangeRoleResponsibility {
  role: string;
  responsibilities: string[];
}

export interface ChangeWindowPolicy {
  environment: string;
  window: string;
  rule: string;
}

export type ChangeKpi = ManagementKpi;

export interface ManagedChange {
  id: string;
  title: string;
  classId: ChangeClass;
  riskLevel: ChangeRiskLevel;
  riskScore: number;
  domain: Domain;
  status: ChangeStatus;
  stage: ChangeLifecycleStageId;
  source: "control_recommendation" | "capacity_risk";
  owner: string;
  target: string;
  impactScope: string;
  plannedWindow: string;
  rollbackReady: boolean;
  approvalRequired: string;
  nextAction: string;
  requiredRecords: string[];
  linkedRecommendationIds: string[];
  linkedCapacityIds: string[];
  linkedWorkOrderIds: string[];
}

export interface ChangeManagementOverview {
  summary: {
    activeChanges: number;
    approvalRequired: number;
    highRiskChanges: number;
    emergencyChanges: number;
    rollbackReadyPercent: number;
    successRate: number;
    onTimeRate: number;
  };
  lifecycle: ChangeLifecycleStage[];
  classifications: ChangeClassificationPolicy[];
  riskDimensions: ChangeRiskDimension[];
  roles: ChangeRoleResponsibility[];
  windows: ChangeWindowPolicy[];
  kpis: ChangeKpi[];
  supportSystems: Array<{ name: string; purpose: string; evidence: string }>;
  records: string[];
  controls: string[];
  changes: ManagedChange[];
  improvementActions: string[];
}

export const changeClassificationPolicies: ChangeClassificationPolicy[] = [
  { classId: "S", name: "标准变更", definition: "低风险、标准化、重复性变更。", example: "补丁更新、配置调整、设备巡检等。", approval: "变更经理审批" },
  { classId: "N", name: "常规变更", definition: "中等风险变更，有既定方案但需评估计划。", example: "系统升级、参数调整、设备更换等。", approval: "变更经理 + CAB 审批" },
  { classId: "M", name: "重大变更", definition: "高风险、重大变更，对业务有较大影响。", example: "架构变更、核心系统升级、数据迁移等。", approval: "CAB 审核 + 高层批准" },
  { classId: "E", name: "紧急变更", definition: "紧急故障相关变更，为恢复业务而执行。", example: "故障修复、紧急补丁、安全漏洞修复等。", approval: "变更经理批准后补 CAB 评估" }
];

export function buildChangeManagementOverview(overview: DashboardOverview): ChangeManagementOverview {
  const changes = buildManagedChanges(overview);
  const activeChanges = changes.filter((change) => change.status !== "closed");
  const approvalRequired = activeChanges.filter((change) => change.stage === "approval" || change.stage === "risk").length;
  const highRiskChanges = activeChanges.filter((change) => change.riskLevel === "high" || change.riskLevel === "emergency").length;
  const emergencyChanges = activeChanges.filter((change) => change.classId === "E").length;
  const rollbackReadyPercent = activeChanges.length
    ? Math.round((activeChanges.filter((change) => change.rollbackReady).length / activeChanges.length) * 100)
    : 100;
  const executedRecommendations = overview.recommendations.filter((recommendation) => recommendation.status === "executed");
  const successRate = executedRecommendations.length
    ? Math.round((executedRecommendations.filter((recommendation) => Boolean(recommendation.executionResult)).length / executedRecommendations.length) * 100)
    : 100;
  const onTimeRate = activeChanges.length
    ? Math.max(70, Math.round(100 - activeChanges.filter((change) => change.riskLevel === "emergency").length * 8 - approvalRequired * 3))
    : 100;

  return {
    summary: {
      activeChanges: activeChanges.length,
      approvalRequired,
      highRiskChanges,
      emergencyChanges,
      rollbackReadyPercent,
      successRate,
      onTimeRate
    },
    lifecycle: buildChangeLifecycle(changes),
    classifications: changeClassificationPolicies,
    riskDimensions: changeRiskDimensions,
    roles: changeRoles,
    windows: changeWindowPolicies,
    kpis: buildChangeKpis({ successRate, onTimeRate, rollbackReadyPercent, highRiskChanges }),
    supportSystems: changeSupportSystems,
    records: changeRecords,
    controls: changeKeyControls,
    changes,
    improvementActions: buildChangeImprovementActions(activeChanges, approvalRequired, rollbackReadyPercent, highRiskChanges)
  };
}

function buildManagedChanges(overview: DashboardOverview): ManagedChange[] {
  const recommendationChanges = overview.recommendations
    .filter((recommendation) => recommendation.status !== "rejected")
    .map((recommendation) => changeFromRecommendation(recommendation));
  const recommendationWorkOrderIds = new Set(overview.recommendations.flatMap((recommendation) => (recommendation.relatedWorkOrderId ? [recommendation.relatedWorkOrderId] : [])));
  const capacityChanges = overview.capacities
    .filter((capacity) => capacity.severity === "P0" || capacity.severity === "P1")
    .map((capacity) => changeFromCapacity(capacity, recommendationWorkOrderIds));

  return [...recommendationChanges, ...capacityChanges].sort(
    (changeA, changeB) => changeB.riskScore - changeA.riskScore || changeClassRank(changeB.classId) - changeClassRank(changeA.classId)
  );
}

function changeFromRecommendation(recommendation: ControlRecommendation): ManagedChange {
  const classId = classFromSeverity(recommendation.riskLevel, recommendation.status === "draft");
  const stage = stageFromRecommendation(recommendation);
  const rollbackReady = Boolean(recommendation.rollbackPlan.trim());
  const riskScore = riskScoreForSeverity(recommendation.riskLevel) + (rollbackReady ? 0 : 12) + (recommendation.approvedBy ? 0 : 8);

  return {
    id: `chg-${recommendation.id}`,
    title: recommendation.title,
    classId,
    riskLevel: riskLevelFromClass(classId),
    riskScore: Math.min(100, riskScore),
    domain: recommendation.domain,
    status: statusFromStage(stage),
    stage,
    source: "control_recommendation",
    owner: recommendation.approvedBy ?? domainOwner(recommendation.domain),
    target: recommendation.targetAssetId,
    impactScope: recommendation.impactScope,
    plannedWindow: recommendation.changeWindow ?? defaultWindowForClass(classId),
    rollbackReady,
    approvalRequired: recommendation.approvalPolicy ?? approvalForClass(classId),
    nextAction: nextActionForChange(stage, classId, rollbackReady),
    requiredRecords: recordsForStage(stage, classId),
    linkedRecommendationIds: [recommendation.id],
    linkedCapacityIds: [],
    linkedWorkOrderIds: recommendation.relatedWorkOrderId ? [recommendation.relatedWorkOrderId] : []
  };
}

function changeFromCapacity(capacity: CapacitySnapshot, relatedIds: Set<string>): ManagedChange {
  const classId = capacity.severity === "P0" ? "E" : "M";
  const rollbackReady = Boolean(capacity.mitigation);
  const stage: ChangeLifecycleStageId = capacity.approvalRequired ? "approval" : "risk";
  const riskScore = riskScoreForSeverity(capacity.severity) + Math.round((capacity.used / Math.max(capacity.total, 1)) * 10) + (rollbackReady ? 0 : 10);

  return {
    id: `chg-cap-${capacity.id}`,
    title: `${capacity.name}容量变更`,
    classId,
    riskLevel: riskLevelFromClass(classId),
    riskScore: Math.min(100, riskScore),
    domain: capacity.domain,
    status: statusFromStage(stage),
    stage,
    source: "capacity_risk",
    owner: capacity.ownerTeam ?? domainOwner(capacity.domain),
    target: capacity.id,
    impactScope: capacity.evidence,
    plannedWindow: capacity.targetDate ? `${capacity.targetDate} 前完成` : defaultWindowForClass(classId),
    rollbackReady,
    approvalRequired: capacity.approvalRequired ?? approvalForClass(classId),
    nextAction: capacity.relatedWorkOrderIds?.some((workOrderId) => relatedIds.has(workOrderId))
      ? "复核既有关联控制建议并补齐变更审批记录。"
      : "提交 RFC，完成风险评估、回退方案和审批。",
    requiredRecords: recordsForStage(stage, classId),
    linkedRecommendationIds: [],
    linkedCapacityIds: [capacity.id],
    linkedWorkOrderIds: capacity.relatedWorkOrderIds ?? []
  };
}

function buildChangeLifecycle(changes: ManagedChange[]): ChangeLifecycleStage[] {
  const stages: Array<Omit<ChangeLifecycleStage, "activeCount">> = [
    { id: "request", index: 1, title: "变更申请", description: "填写变更申请单、描述内容/原因、明确窗口并提交材料。", controls: ["RFC", "变更原因", "变更类型"] },
    { id: "risk", index: 2, title: "风险评估", description: "评估影响范围、风险等级、回退可行性和技术方案。", controls: ["风险报告", "影响分析", "技术评审"] },
    { id: "approval", index: 3, title: "变更审批", description: "选择审批人，确认风险与影响，批准、驳回或延期。", controls: ["审批记录", "CAB", "授权边界"] },
    { id: "plan", index: 4, title: "变更计划", description: "确定实施时间窗口，分配资源，通知相关方。", controls: ["实施计划", "通知记录", "资源确认"] },
    { id: "implement", index: 5, title: "变更实施", description: "按计划执行，记录过程，实时监控状态并处理异常。", controls: ["执行记录", "监控截图", "异常处理"] },
    { id: "verify", index: 6, title: "变更验证", description: "功能验证、业务确认、性能安全检查，确认效果。", controls: ["验证报告", "业务确认", "安全检查"] },
    { id: "close", index: 7, title: "变更关闭", description: "更新配置和文档，归档变更记录，总结经验。", controls: ["CMDB更新", "总结报告", "经验库"] }
  ];

  return stages.map((stage) => ({ ...stage, activeCount: changes.filter((change) => change.stage === stage.id).length }));
}

function buildChangeKpis(input: { successRate: number; onTimeRate: number; rollbackReadyPercent: number; highRiskChanges: number }): ChangeKpi[] {
  const updatedAt = new Date().toISOString();
  const derived = (label: string, value: string, target: string, status: ChangeKpi["status"], formula: string, quality: ChangeKpi["quality"] = "derived") =>
    managementKpi(label, value, target, {
      unit: value.includes("%") ? "%" : "count",
      source: quality === "estimated" ? "试点规则估算" : "控制建议与容量变更台账推导",
      scope: "当前变更队列",
      timeWindow: "当前快照",
      formula,
      quality,
      status,
      updatedAt
    });
  return [
    derived("变更成功率", `${input.successRate}%`, "≥ 95%", input.successRate >= 95 ? "pass" : input.successRate >= 85 ? "warn" : "fail", "有执行结果的控制建议 / 已执行控制建议"),
    derived("变更按时完成率", `${input.onTimeRate}%`, "≥ 90%", "unknown", "基于紧急变更和审批积压估算", "estimated"),
    derived("回退方案就绪率", `${input.rollbackReadyPercent}%`, "= 100%", input.rollbackReadyPercent === 100 ? "pass" : input.rollbackReadyPercent >= 85 ? "warn" : "fail", "具备回退方案的活动变更 / 活动变更"),
    managementKpi("变更导致故障率", "暂无数据", "≤ 2%", { unit: "%", source: "变更与故障因果记录未接入", scope: "已实施变更", timeWindow: "月度", formula: "变更导致故障 / 已实施变更", quality: "unavailable", status: "unknown", updatedAt }),
    managementKpi("变更评估及时率", "暂无数据", "= 100%", { unit: "%", source: "评估完成时间未接入", scope: "待评估变更", timeWindow: "月度", formula: "时限内评估 / 全部评估", quality: "unavailable", status: "unknown", updatedAt })
  ];
}

function buildChangeImprovementActions(activeChanges: ManagedChange[], approvalRequired: number, rollbackReadyPercent: number, highRiskChanges: number) {
  return [
    approvalRequired > 0 ? `存在 ${approvalRequired} 个待评估/审批变更，先完成授权边界和 CAB 记录。` : "审批队列清空，保持变更记录抽查。",
    rollbackReadyPercent < 100 ? "仍有变更缺少可执行回退方案，禁止进入生产窗口。" : "回退方案齐套，可进入实施窗口排期。",
    highRiskChanges > 0 ? `高风险变更 ${highRiskChanges} 个，需绑定监控、验证报告和二次复核。` : "当前无高风险变更，按标准变更模板沉淀。"
  ];
}

function stageFromRecommendation(recommendation: ControlRecommendation): ChangeLifecycleStageId {
  if (recommendation.status === "executed") return recommendation.executionResult ? "close" : "verify";
  if (recommendation.status === "approved") return recommendation.changeWindow ? "plan" : "approval";
  if (recommendation.riskLevel === "P0" || recommendation.riskLevel === "P1") return "risk";
  return "approval";
}

function statusFromStage(stage: ChangeLifecycleStageId): ChangeStatus {
  if (stage === "request") return "requested";
  if (stage === "risk") return "assessing";
  if (stage === "approval") return "approving";
  if (stage === "plan") return "planning";
  if (stage === "implement") return "implementing";
  if (stage === "verify") return "verifying";
  return "closed";
}

function nextActionForChange(stage: ChangeLifecycleStageId, classId: ChangeClass, rollbackReady: boolean) {
  if (!rollbackReady && stage !== "close") return "补齐回退方案后再进入审批或实施。";
  if (stage === "request") return "补齐 RFC、影响范围和变更窗口。";
  if (stage === "risk") return classId === "E" ? "紧急授权并补 CAB 评估。" : "完成风险评估和技术评审。";
  if (stage === "approval") return "由变更经理/CAB 完成审批记录。";
  if (stage === "plan") return "锁定实施窗口、资源和通知对象。";
  if (stage === "implement") return "按计划执行并实时监控。";
  if (stage === "verify") return "完成功能、业务、性能和安全验证。";
  return "更新 CMDB、归档记录并沉淀经验库。";
}

function recordsForStage(stage: ChangeLifecycleStageId, classId: ChangeClass) {
  const records = ["变更申请单 RFC", "审批记录", "实施操作记录", "验证测试报告"];
  if (stage === "risk" || classId === "M" || classId === "E") records.splice(1, 0, "风险评估报告", "回退操作记录");
  if (stage === "close") records.push("变更总结报告", "变更经验库");
  return records;
}

function classFromSeverity(severity: Severity, urgentDraft: boolean): ChangeClass {
  if (severity === "P0") return urgentDraft ? "E" : "M";
  if (severity === "P1") return "M";
  if (severity === "P2") return "N";
  return "S";
}

function riskLevelFromClass(classId: ChangeClass): ChangeRiskLevel {
  if (classId === "E") return "emergency";
  if (classId === "M") return "high";
  if (classId === "N") return "medium";
  return "low";
}

function riskScoreForSeverity(severity: Severity) {
  if (severity === "P0") return 82;
  if (severity === "P1") return 68;
  if (severity === "P2") return 46;
  return 24;
}

function changeClassRank(classId: ChangeClass) {
  if (classId === "E") return 4;
  if (classId === "M") return 3;
  if (classId === "N") return 2;
  return 1;
}

function approvalForClass(classId: ChangeClass) {
  return changeClassificationPolicies.find((policy) => policy.classId === classId)?.approval ?? "变更经理审批";
}

function defaultWindowForClass(classId: ChangeClass) {
  if (classId === "E") return "紧急窗口，需补充审批和复盘";
  if (classId === "M") return "生产环境：周日 00:00 - 06:00";
  if (classId === "N") return "预生产：周六 22:00 - 02:00";
  return "工作日 09:00 - 18:00";
}

function domainOwner(domain: Domain) {
  const owners: Record<Domain, string> = {
    PWR: "供配电变更经理",
    STR: "结构与空间管理员",
    LC: "液冷系统工程师",
    BMS: "BMS/监控平台管理员",
    SAF: "安全合规负责人",
    COOLING: "制冷系统工程师"
  };
  return owners[domain];
}

const changeRiskDimensions: ChangeRiskDimension[] = [
  { name: "影响范围", description: "涉及的系统、设备、业务和用户数量。", weight: 18 },
  { name: "业务影响", description: "对业务连续性、可用性、性能的影响程度。", weight: 18 },
  { name: "实施复杂度", description: "变更操作复杂度与技术难度。", weight: 14 },
  { name: "回退难度", description: "回退方案可行性与恢复时间。", weight: 14 },
  { name: "实施时间", description: "窗口及是否在维护窗口内。", weight: 10 },
  { name: "依赖关系", description: "与其他系统、变更和供应商的依赖。", weight: 10 },
  { name: "安全风险", description: "对安全策略、合规性和数据安全的影响。", weight: 10 },
  { name: "历史记录", description: "类似变更历史成功率与问题记录。", weight: 6 }
];

const changeRoles: ChangeRoleResponsibility[] = [
  { role: "变更申请人", responsibilities: ["提交变更申请", "提供变更方案与资料", "配合影响分析"] },
  { role: "变更经理", responsibilities: ["审核变更申请", "组织评估与审批", "协调窗口与计划"] },
  { role: "变更评审委员会 CAB", responsibilities: ["评估风险与影响", "审批重大/高风险变更", "提出改进建议"] },
  { role: "实施工程师", responsibilities: ["执行变更实施操作", "记录实施过程", "确保操作符合规范"] },
  { role: "验证工程师", responsibilities: ["执行变更验证测试", "确认变更结果", "输出验证报告"] },
  { role: "配置管理员", responsibilities: ["更新 CMDB 信息", "提供配置基线支持", "确认配置文档准确性"] },
  { role: "变更监督/审计", responsibilities: ["监督流程合规性", "审计变更记录", "提出改进建议"] }
];

const changeWindowPolicies: ChangeWindowPolicy[] = [
  { environment: "生产环境", window: "每周日 00:00 - 06:00", rule: "标准窗口外的紧急变更需特殊审批。" },
  { environment: "预生产环境", window: "每周六 22:00 - 02:00", rule: "用于高风险变更预演与验证。" },
  { environment: "测试环境", window: "工作日 20:00 - 24:00", rule: "允许充分测试，但需保留执行记录。" },
  { environment: "开发环境", window: "工作日 09:00 - 18:00", rule: "低风险验证和配置准备。" }
];

const changeSupportSystems = [
  { name: "ITSM/变更管理平台", purpose: "变更申请、评估、审批和流转", evidence: "RFC 与审批记录" },
  { name: "CMDB 配置数据库", purpose: "配置项关系和基线管理", evidence: "配置更新记录" },
  { name: "自动化运维工具", purpose: "标准化执行和可重复操作", evidence: "执行日志与回退脚本" },
  { name: "监控与告警系统", purpose: "实施过程监控和验证", evidence: "指标截图和告警状态" },
  { name: "文档与知识库", purpose: "方案、SOP、经验沉淀", evidence: "变更总结和经验库" },
  { name: "审计与合规系统", purpose: "权限、操作、证据追溯", evidence: "审计记录" }
];

const changeRecords = ["变更申请单 RFC", "风险评估报告", "审批记录", "实施操作记录", "回退操作记录", "验证测试报告", "变更总结报告", "变更经验库"];

const changeKeyControls = [
  "所有变更必须提交申请、评估和审批。",
  "高风险变更必须有回退方案并验证。",
  "变更实施全过程记录与监控。",
  "变更后必须验证并确认效果。",
  "配置项与文档必须及时更新。",
  "变更记录至少保存 3 年备查。"
];
