import type { AlarmEvent, CapacitySnapshot, DashboardOverview, Domain, Severity, WorkOrder } from "./types";
import { managementKpi, type ManagementKpi } from "./operational-metric.ts";

export type PpmMaintenanceType = "DI" | "PM" | "PdM" | "OH";
export type PpmLifecycleStageId = "strategy" | "assign" | "execute" | "verify" | "improve" | "analyze";
export type PpmMaintenanceLevel = "L1" | "L2" | "L3" | "L4";
export type PpmTaskStatus = "planned" | "assigned" | "executing" | "verifying" | "improving" | "completed" | "overdue";

export interface PpmLifecycleStage {
  id: PpmLifecycleStageId;
  index: number;
  title: string;
  description: string;
  outputs: string[];
  activeCount: number;
}

export interface PpmMaintenanceTypePolicy {
  type: PpmMaintenanceType;
  name: string;
  definition: string;
  typicalCycle: string;
  examples: string[];
}

export interface PpmLevelPolicy {
  level: PpmMaintenanceLevel;
  name: string;
  impact: string;
  responseTarget: string;
  resolutionTarget: string;
  frequency: string;
}

export interface PpmRoleResponsibility {
  role: string;
  responsibilities: string[];
}

export type PpmKpi = ManagementKpi;

export interface ManagedPpmTask {
  id: string;
  title: string;
  type: PpmMaintenanceType;
  level: PpmMaintenanceLevel;
  domain: Domain;
  status: PpmTaskStatus;
  stage: PpmLifecycleStageId;
  source: "alarm" | "capacity" | "work_order" | "baseline";
  owner: string;
  system: string;
  frequency: string;
  dueText: string;
  riskEvidence: string;
  sop: string;
  requiredRecords: string[];
  nextAction: string;
  linkedAlarmIds: string[];
  linkedCapacityIds: string[];
  linkedWorkOrderIds: string[];
}

export interface PpmMaintenanceOverview {
  summary: {
    plannedTasks: number;
    dueSoonTasks: number;
    overdueTasks: number;
    criticalTasks: number;
    planCompletionRate: number;
    maintenanceCompletionRate: number;
    equipmentAvailability: number;
  };
  lifecycle: PpmLifecycleStage[];
  typePolicies: PpmMaintenanceTypePolicy[];
  levelPolicies: PpmLevelPolicy[];
  roles: PpmRoleResponsibility[];
  kpis: PpmKpi[];
  coveredSystems: Array<{ name: string; domain: Domain; scope: string; keyAssets: string[] }>;
  records: Array<{ name: string; retention: string; purpose: string }>;
  supportSystems: Array<{ name: string; purpose: string; output: string }>;
  inputsOutputs: Array<{ input: string; output: string }>;
  pdca: Array<{ phase: "Plan" | "Do" | "Check" | "Act"; title: string; actions: string[] }>;
  tasks: ManagedPpmTask[];
  improvementActions: string[];
}

export function buildPpmMaintenanceOverview(overview: DashboardOverview, now = new Date()): PpmMaintenanceOverview {
  const tasks = buildPpmTasks(overview, now);
  const activeTasks = tasks.filter((task) => task.status !== "completed");
  const dueSoonTasks = activeTasks.filter((task) => task.status === "planned" || task.status === "assigned").length;
  const overdueTasks = activeTasks.filter((task) => task.status === "overdue").length;
  const criticalTasks = activeTasks.filter((task) => task.level === "L1" || task.level === "L2").length;
  const planCompletionRate = tasks.length ? Math.round((tasks.filter((task) => task.stage === "verify" || task.stage === "analyze").length / tasks.length) * 100) : 100;
  const maintenanceCompletionRate = Math.max(70, 100 - overdueTasks * 8 - criticalTasks * 3);
  const equipmentAvailability = Math.max(99, Number((99.95 - overdueTasks * 0.02 - overview.metrics.p0Risks * 0.03).toFixed(2)));

  return {
    summary: {
      plannedTasks: activeTasks.length,
      dueSoonTasks,
      overdueTasks,
      criticalTasks,
      planCompletionRate,
      maintenanceCompletionRate,
      equipmentAvailability
    },
    lifecycle: buildPpmLifecycle(tasks),
    typePolicies: ppmTypePolicies,
    levelPolicies: ppmLevelPolicies,
    roles: ppmRoles,
    kpis: buildPpmKpis({ planCompletionRate, maintenanceCompletionRate, equipmentAvailability, overdueTasks }),
    coveredSystems: ppmCoveredSystems,
    records: ppmRecords,
    supportSystems: ppmSupportSystems,
    inputsOutputs: ppmInputsOutputs,
    pdca: ppmPdcaActions,
    tasks,
    improvementActions: buildPpmImprovementActions({ overdueTasks, criticalTasks, planCompletionRate, maintenanceCompletionRate })
  };
}

function buildPpmTasks(overview: DashboardOverview, now: Date): ManagedPpmTask[] {
  const alarmTasks = overview.alarms
    .filter((alarm) => alarm.status !== "closed")
    .map((alarm) => taskFromAlarm(alarm, now));
  const capacityTasks = overview.capacities
    .filter((capacity) => capacity.severity === "P0" || capacity.severity === "P1" || capacity.severity === "P2")
    .map((capacity) => taskFromCapacity(capacity));
  const workOrderTasks = overview.workOrders
    .filter((order) => order.status !== "closed")
    .map((order) => taskFromWorkOrder(order, now));
  const representedDomains = new Set([...alarmTasks, ...capacityTasks, ...workOrderTasks].map((task) => task.domain));
  const baselineTasks = ppmCoveredSystems
    .filter((system) => !representedDomains.has(system.domain))
    .slice(0, 4)
    .map((system, index) => baselineTask(system, index));

  return [...alarmTasks, ...capacityTasks, ...workOrderTasks, ...baselineTasks].sort(
    (taskA, taskB) => levelRank(taskB.level) - levelRank(taskA.level) || stageRank(taskB.stage) - stageRank(taskA.stage)
  );
}

function taskFromAlarm(alarm: AlarmEvent, now: Date): ManagedPpmTask {
  const ageMinutes = Math.max(0, Math.floor((now.getTime() - Date.parse(alarm.createdAt)) / 60_000));
  const level = levelFromAlarm(alarm.level);
  const stage: PpmLifecycleStageId = alarm.status === "acknowledged" ? "execute" : "assign";
  return {
    id: `ppm-alarm-${alarm.id}`,
    title: `${alarm.title}巡检维护`,
    type: "DI",
    level,
    domain: alarm.domain,
    status: ageMinutes > targetMinutesForLevel(level) ? "overdue" : statusFromStage(stage),
    stage,
    source: "alarm",
    owner: alarm.ownerTeam ?? ownerForDomain(alarm.domain),
    system: systemNameForDomain(alarm.domain),
    frequency: frequencyForLevel(level),
    dueText: `${targetMinutesForLevel(level)}分钟内响应`,
    riskEvidence: alarm.description,
    sop: alarm.runbook ?? "设备维护 SOP",
    requiredRecords: ["巡检记录", "告警确认记录", "维护工单与记录"],
    nextAction: alarm.status === "active" ? "生成维护任务并通知责任人。" : "按 SOP 执行维护并记录现场结果。",
    linkedAlarmIds: [alarm.id],
    linkedCapacityIds: [],
    linkedWorkOrderIds: []
  };
}

function taskFromCapacity(capacity: CapacitySnapshot): ManagedPpmTask {
  const level = levelFromSeverity(capacity.severity);
  const type: PpmMaintenanceType = capacity.severity === "P0" || capacity.severity === "P1" ? "PdM" : "PM";
  return {
    id: `ppm-cap-${capacity.id}`,
    title: `${capacity.name}预测性维护`,
    type,
    level,
    domain: capacity.domain,
    status: statusFromStage(capacity.mitigation ? "improve" : "strategy"),
    stage: capacity.mitigation ? "improve" : "strategy",
    source: "capacity",
    owner: capacity.ownerTeam ?? ownerForDomain(capacity.domain),
    system: systemNameForDomain(capacity.domain),
    frequency: type === "PdM" ? "连续监测/定期分析" : "月度/季度 PM",
    dueText: capacity.targetDate ? `${capacity.targetDate} 前完成` : "纳入月度计划",
    riskEvidence: capacity.evidence,
    sop: "容量与健康度维护 SOP",
    requiredRecords: ["设备健康状态", "维护数据统计报表", "问题与改进报告"],
    nextAction: capacity.mitigation ? "跟踪纠正措施并更新维护策略。" : "补齐维护策略、资源和计划窗口。",
    linkedAlarmIds: capacity.relatedAlarmIds ?? [],
    linkedCapacityIds: [capacity.id],
    linkedWorkOrderIds: capacity.relatedWorkOrderIds ?? []
  };
}

function taskFromWorkOrder(order: WorkOrder, now: Date): ManagedPpmTask {
  const level = levelFromSeverity(order.severity);
  const stage = stageFromWorkOrder(order);
  const overdue = Date.parse(order.dueAt) < now.getTime() && order.status !== "closed";
  return {
    id: `ppm-wo-${order.id}`,
    title: `${order.title}维护闭环`,
    type: order.severity === "P0" || order.severity === "P1" ? "PM" : "DI",
    level,
    domain: order.domain,
    status: overdue ? "overdue" : statusFromStage(stage),
    stage,
    source: "work_order",
    owner: order.assignee,
    system: systemNameForDomain(order.domain),
    frequency: frequencyForLevel(level),
    dueText: new Date(order.dueAt).toLocaleString("zh-CN"),
    riskEvidence: order.closeCondition,
    sop: order.managementCheckpoint ?? "维护作业 SOP",
    requiredRecords: [...order.evidenceRequired, "维护工单与记录"].filter(Boolean),
    nextAction: nextActionForWorkOrderStage(stage, overdue),
    linkedAlarmIds: order.alarmId ? [order.alarmId] : [],
    linkedCapacityIds: order.relatedCapacityIds ?? [],
    linkedWorkOrderIds: [order.id]
  };
}

function baselineTask(system: { name: string; domain: Domain; scope: string }, index: number): ManagedPpmTask {
  return {
    id: `ppm-baseline-${system.domain}`,
    title: `${system.name}计划性维护`,
    type: index % 2 === 0 ? "PM" : "DI",
    level: index === 0 ? "L2" : "L3",
    domain: system.domain,
    status: "planned",
    stage: "strategy",
    source: "baseline",
    owner: ownerForDomain(system.domain),
    system: system.name,
    frequency: index === 0 ? "每周巡检 / 月度 PM" : "月度巡检 / 季度 PM",
    dueText: "纳入本周期计划",
    riskEvidence: system.scope,
    sop: `${system.name}维护 SOP`,
    requiredRecords: ["设备台账与技术资料", "维护计划与 SOP", "维护历史记录"],
    nextAction: "确认设备分级、维护周期和资源安排。",
    linkedAlarmIds: [],
    linkedCapacityIds: [],
    linkedWorkOrderIds: []
  };
}

function buildPpmLifecycle(tasks: ManagedPpmTask[]): PpmLifecycleStage[] {
  const stages: Array<Omit<PpmLifecycleStage, "activeCount">> = [
    { id: "strategy", index: 1, title: "维护策略与计划制定", description: "设备分级与风险评估，制定年度/月度维护计划并评审发布。", outputs: ["维护策略", "周期计划", "资源安排"] },
    { id: "assign", index: 2, title: "任务分解与工单创建", description: "按设备/系统拆分任务，生成维护工单，设置优先级和时间窗。", outputs: ["维护工单", "责任人", "时间窗口"] },
    { id: "execute", index: 3, title: "维护执行与记录", description: "执行安全检查、按 SOP 维护、记录数据并恢复现场。", outputs: ["执行记录", "检测数据", "现场恢复"] },
    { id: "verify", index: 4, title: "结果验证与确认", description: "功能与性能验证，数据对比和趋势分析，确认维护结果。", outputs: ["验证记录", "客户/值班确认", "异常清单"] },
    { id: "improve", index: 5, title: "问题处理与改进", description: "识别问题根因，制定纠正措施，更新技术文档和 SOP。", outputs: ["根因分析", "纠正措施", "文档更新"] },
    { id: "analyze", index: 6, title: "数据分析与绩效评估", description: "统计维护数据，评估 KPI 和成本成效，推动持续改进。", outputs: ["KPI报表", "绩效评估", "改进计划"] }
  ];
  return stages.map((stage) => ({ ...stage, activeCount: tasks.filter((task) => task.stage === stage.id).length }));
}

function buildPpmKpis(input: { planCompletionRate: number; maintenanceCompletionRate: number; equipmentAvailability: number; overdueTasks: number }): PpmKpi[] {
  const updatedAt = new Date().toISOString();
  const derived = (label: string, value: string, target: string, status: PpmKpi["status"], formula: string, quality: PpmKpi["quality"] = "derived") =>
    managementKpi(label, value, target, {
      unit: value.includes("%") ? "%" : "duration",
      source: quality === "estimated" ? "试点规则估算" : "维护任务与工单状态推导",
      scope: "当前维护任务",
      timeWindow: "当前快照",
      formula,
      quality,
      status,
      updatedAt
    });
  return [
    derived("计划完成率", `${input.planCompletionRate}%`, "≥ 95%", input.planCompletionRate >= 95 ? "pass" : input.planCompletionRate >= 80 ? "warn" : "fail", "已进入验证/分析阶段任务 / 全部任务"),
    derived("维护有效率", `${input.maintenanceCompletionRate}%`, "≥ 98%", "unknown", "根据超期与关键任务数量估算", "estimated"),
    managementKpi("故障率", "暂无数据", "持续下降", { unit: "%", source: "历史故障基线未接入", scope: "维护覆盖设备", timeWindow: "月度", formula: "设备故障次数 / 设备运行时间", quality: "unavailable", status: "unknown", updatedAt }),
    managementKpi("重大故障率", "暂无数据", "≤ 0.5次/月", { unit: "count/month", source: "重大故障历史未接入", scope: "关键设备", timeWindow: "月度", formula: "重大故障次数 / 月", quality: "unavailable", status: "unknown", updatedAt }),
    managementKpi("平均修复时间 MTTR", "暂无数据", "≤ 2小时", { unit: "hour", source: "故障恢复时间戳未接入", scope: "维护故障工单", timeWindow: "月度", formula: "修复总时长 / 已修复故障数", quality: "unavailable", status: "unknown", updatedAt }),
    derived("设备可用率", `${input.equipmentAvailability}%`, "≥ 99.9%", "unknown", "根据超期任务与 P0 风险估算", "estimated")
  ];
}

function buildPpmImprovementActions(input: { overdueTasks: number; criticalTasks: number; planCompletionRate: number; maintenanceCompletionRate: number }) {
  return [
    input.overdueTasks > 0 ? `存在 ${input.overdueTasks} 个超期维护任务，优先补齐执行记录和复核确认。` : "维护时限受控，保持巡检节奏和记录抽查。",
    input.criticalTasks > 0 ? `关键维护任务 ${input.criticalTasks} 个，需绑定 SOP、备件和安全审核。` : "当前关键维护压力较低，可推进预防性维护标准化。",
    input.planCompletionRate < 95 || input.maintenanceCompletionRate < 98 ? "计划或有效率未达目标，调整周期、资源和维护策略。" : "PPM 指标达标，进入 PDCA 数据复盘和经验沉淀。"
  ];
}

function stageFromWorkOrder(order: WorkOrder): PpmLifecycleStageId {
  if (order.status === "open") return "assign";
  if (order.status === "in_progress") return "execute";
  if (order.status === "pending_review") return "verify";
  return "analyze";
}

function statusFromStage(stage: PpmLifecycleStageId): PpmTaskStatus {
  if (stage === "strategy") return "planned";
  if (stage === "assign") return "assigned";
  if (stage === "execute") return "executing";
  if (stage === "verify") return "verifying";
  if (stage === "improve") return "improving";
  return "completed";
}

function nextActionForWorkOrderStage(stage: PpmLifecycleStageId, overdue: boolean) {
  if (overdue) return "已超期，升级维护经理并补齐处理计划。";
  if (stage === "assign") return "确认责任人、备件和维护时间窗。";
  if (stage === "execute") return "按 SOP 执行维护并记录数据。";
  if (stage === "verify") return "完成性能验证和值班确认。";
  return "沉淀问题和经验，更新维护策略。";
}

function levelFromAlarm(level: AlarmEvent["level"]): PpmMaintenanceLevel {
  if (level === "S1") return "L1";
  if (level === "S2") return "L2";
  if (level === "S3") return "L3";
  return "L4";
}

function levelFromSeverity(severity: Severity): PpmMaintenanceLevel {
  if (severity === "P0") return "L1";
  if (severity === "P1") return "L2";
  if (severity === "P2") return "L3";
  return "L4";
}

function targetMinutesForLevel(level: PpmMaintenanceLevel) {
  if (level === "L1") return 15;
  if (level === "L2") return 30;
  if (level === "L3") return 120;
  return 240;
}

function frequencyForLevel(level: PpmMaintenanceLevel) {
  if (level === "L1") return "每日巡检 / 每周 PM";
  if (level === "L2") return "每周巡检 / 月度 PM";
  if (level === "L3") return "月度巡检 / 季度 PM";
  return "季度巡检 / 年度 PM";
}

function levelRank(level: PpmMaintenanceLevel) {
  if (level === "L1") return 4;
  if (level === "L2") return 3;
  if (level === "L3") return 2;
  return 1;
}

function stageRank(stage: PpmLifecycleStageId) {
  const ranks: Record<PpmLifecycleStageId, number> = {
    strategy: 1,
    assign: 2,
    execute: 3,
    verify: 4,
    improve: 5,
    analyze: 6
  };
  return ranks[stage];
}

function ownerForDomain(domain: Domain) {
  const owners: Record<Domain, string> = {
    PWR: "供配电维护组",
    STR: "机房环境维护组",
    LC: "制冷/液冷维护组",
    BMS: "监控平台维护组",
    SAF: "安防与合规组",
    COOLING: "制冷系统维护组"
  };
  return owners[domain];
}

function systemNameForDomain(domain: Domain) {
  const systems: Record<Domain, string> = {
    PWR: "供配电系统",
    STR: "机房环境",
    LC: "制冷系统",
    BMS: "监控与通信",
    SAF: "安防系统",
    COOLING: "制冷系统"
  };
  return systems[domain];
}

export const ppmTypePolicies: PpmMaintenanceTypePolicy[] = [
  { type: "DI", name: "日常巡检", definition: "例行巡查与状态检查。", typicalCycle: "每日/每班次", examples: ["外观检查", "运行状态", "告警确认", "环境巡查"] },
  { type: "PM", name: "预防性维护", definition: "按计划进行的预防性维护。", typicalCycle: "周/月/季/年", examples: ["清洁", "紧固", "测试", "校准", "参数检查"] },
  { type: "PdM", name: "预测性维护", definition: "基于数据监测的预测维护。", typicalCycle: "连续监测/定期分析", examples: ["振动", "温度", "电流", "能耗趋势分析"] },
  { type: "OH", name: "年度大修", definition: "深度维护与部件更换。", typicalCycle: "每年/按需", examples: ["全面检修", "部件更换", "系统校验", "性能恢复"] }
];

const ppmLevelPolicies: PpmLevelPolicy[] = [
  { level: "L1", name: "一级（关键）", impact: "核心设备/业务关键", responseTarget: "≤ 15分钟", resolutionTarget: "≤ 2小时", frequency: "每日巡检 / 每周 PM" },
  { level: "L2", name: "二级（重要）", impact: "重要设备/系统", responseTarget: "≤ 30分钟", resolutionTarget: "≤ 4小时", frequency: "每周巡检 / 月度 PM" },
  { level: "L3", name: "三级（一般）", impact: "一般设备/系统", responseTarget: "≤ 2小时", resolutionTarget: "≤ 8小时", frequency: "月度巡检 / 季度 PM" },
  { level: "L4", name: "四级（次要）", impact: "辅助设备/非关键", responseTarget: "≤ 4小时", resolutionTarget: "≤ 24小时", frequency: "季度巡检 / 年度 PM" }
];

const ppmRoles: PpmRoleResponsibility[] = [
  { role: "运维经理", responsibilities: ["批准维护策略与计划", "资源审批与协调", "维护绩效评估与改进"] },
  { role: "维护工程师", responsibilities: ["执行维护任务", "记录维护过程与结果", "反馈问题与建议"] },
  { role: "值班人员", responsibilities: ["日常巡检与状态监控", "发现问题及时上报", "配合维护执行"] },
  { role: "设备管理工程师", responsibilities: ["设备台账管理", "技术支持与方案制定", "备件管理与优化"] },
  { role: "质量管理工程师", responsibilities: ["维护过程监督与审核", "数据分析与评估", "持续改进推动"] },
  { role: "安全管理人员", responsibilities: ["维护作业安全审核", "安全措施监督", "安全培训与宣贯"] }
];

const ppmCoveredSystems: Array<{ name: string; domain: Domain; scope: string; keyAssets: string[] }> = [
  { name: "供配电系统", domain: "PWR", scope: "变压器、配电柜、UPS、蓄电池、发电机、ATS。", keyAssets: ["变压器", "UPS", "蓄电池", "发电机"] },
  { name: "制冷系统", domain: "COOLING", scope: "精密空调、冷水机组、冷却塔、泵组。", keyAssets: ["冷机", "泵组", "冷却塔", "空调"] },
  { name: "机房环境", domain: "STR", scope: "温湿度控制、新风系统、环境监控。", keyAssets: ["温湿度", "新风", "环境监控"] },
  { name: "网络与通信", domain: "BMS", scope: "网络设备、布线系统、通信链路。", keyAssets: ["交换机", "链路", "通信模块"] },
  { name: "安防系统", domain: "SAF", scope: "门禁、视频监控、入侵报警。", keyAssets: ["门禁", "摄像头", "报警器"] },
  { name: "消防系统", domain: "SAF", scope: "气体灭火、火灾报警、消防联动。", keyAssets: ["灭火系统", "探测器", "消防联动"] },
  { name: "辅助系统", domain: "BMS", scope: "照明、供水、给排水、弱电。", keyAssets: ["照明", "给排水", "弱电"] }
];

const ppmRecords = [
  { name: "维护记录电子化", retention: "≥ 3年", purpose: "统一存储与可追溯。" },
  { name: "设备维护履历", retention: "≥ 3年", purpose: "设备健康与寿命分析。" },
  { name: "数据备份与安全管理", retention: "≥ 3年", purpose: "防止维护证据丢失。" },
  { name: "问题与改进报告", retention: "≥ 3年", purpose: "支撑根因分析和持续改进。" },
  { name: "知识库与经验沉淀", retention: "长期", purpose: "复用 SOP 和维护经验。" }
];

const ppmSupportSystems = [
  { name: "CMMS 维护管理系统", purpose: "维护计划、工单、记录管理", output: "维护工单与履历" },
  { name: "监控告警系统", purpose: "动环/IT 监控与异常发现", output: "告警与趋势数据" },
  { name: "移动巡检 APP", purpose: "现场执行和记录", output: "巡检照片与签名" },
  { name: "备件管理系统", purpose: "备件库存和领用", output: "备件记录" },
  { name: "BI 报表分析平台", purpose: "KPI 与成本趋势分析", output: "绩效报表" }
];

const ppmInputsOutputs = [
  { input: "设备台账与技术资料", output: "维护工单与记录" },
  { input: "运行监控数据与告警", output: "设备健康状态" },
  { input: "维护策略与 SOP", output: "问题与改进报告" },
  { input: "备件库存信息", output: "维护数据统计报表" },
  { input: "维护历史记录", output: "知识库与经验沉淀" }
];

const ppmPdcaActions: PpmMaintenanceOverview["pdca"] = [
  { phase: "Plan", title: "计划", actions: ["制定目标与计划", "识别风险与机会", "优化策略与资源"] },
  { phase: "Do", title: "执行", actions: ["执行维护计划", "记录维护数据", "确保 SOP 执行"] },
  { phase: "Check", title: "检查", actions: ["监控效果与绩效", "分析数据与问题", "评估目标达成"] },
  { phase: "Act", title: "改进", actions: ["制定改进措施", "优化流程与标准", "经验沉淀与分享"] }
];
