import type { AlarmEvent, DashboardOverview, Domain, Severity, WorkOrder } from "./types";
import { managementKpi, type ManagementKpi } from "./operational-metric.ts";

export type EventSeverity = "P1" | "P2" | "P3" | "P4";
export type EventCategory = "基础设施类" | "网络类" | "系统类" | "应用类" | "安全类" | "其他类";
export type EventStageId = "detect" | "record" | "dispatch" | "recover" | "verify" | "review";
export type EventStatus = "active" | "responding" | "recovering" | "verifying" | "closed";

export interface EventLifecycleStage {
  id: EventStageId;
  index: number;
  title: string;
  description: string;
  evidence: string[];
  activeCount: number;
}

export interface EventSeverityPolicy {
  severity: EventSeverity;
  name: string;
  impact: string;
  responseTargetMinutes: number;
  resolutionTargetHours: number;
  escalation: string;
}

export interface EventRoleResponsibility {
  role: string;
  responsibilities: string[];
}

export type EventKpi = ManagementKpi;

export interface ManagedEvent {
  id: string;
  title: string;
  severity: EventSeverity;
  category: EventCategory;
  domain: Domain;
  status: EventStatus;
  stage: EventStageId;
  source: "alarm" | "work_order";
  owner: string;
  responseTargetMinutes: number;
  resolutionTargetHours: number;
  minutesOpen: number;
  overdue: boolean;
  escalation: string;
  nextAction: string;
  evidence: string[];
  linkedAlarmIds: string[];
  linkedWorkOrderIds: string[];
}

export interface EventManagementOverview {
  summary: {
    activeEvents: number;
    majorEvents: number;
    overdueEvents: number;
    verifyingEvents: number;
    firstResponseRate: number;
    resolutionRate: number;
  };
  lifecycle: EventLifecycleStage[];
  severityPolicies: EventSeverityPolicy[];
  categories: Array<{ category: EventCategory; count: number; description: string }>;
  roles: EventRoleResponsibility[];
  kpis: EventKpi[];
  supportSystems: Array<{ name: string; purpose: string; handoff: string }>;
  events: ManagedEvent[];
  improvementActions: string[];
}

export const eventSeverityPolicies: EventSeverityPolicy[] = [
  {
    severity: "P1",
    name: "紧急事件",
    impact: "核心业务中断，大范围业务受影响。",
    responseTargetMinutes: 15,
    resolutionTargetHours: 2,
    escalation: "自动升级至应急领导小组"
  },
  {
    severity: "P2",
    name: "高危事件",
    impact: "部分业务受影响，重要功能异常。",
    responseTargetMinutes: 30,
    resolutionTargetHours: 4,
    escalation: "视情况升级至二线/三线专家"
  },
  {
    severity: "P3",
    name: "一般事件",
    impact: "个别业务受影响，非核心功能异常。",
    responseTargetMinutes: 120,
    resolutionTargetHours: 8,
    escalation: "人工升级"
  },
  {
    severity: "P4",
    name: "低危事件",
    impact: "轻微影响，建议/咨询类。",
    responseTargetMinutes: 240,
    resolutionTargetHours: 72,
    escalation: "无需升级"
  }
];

export function buildEventManagementOverview(overview: DashboardOverview, now = new Date()): EventManagementOverview {
  const events = buildManagedEvents(overview, now);
  const activeEvents = events.filter((event) => event.status !== "closed");
  const majorEvents = activeEvents.filter((event) => event.severity === "P1").length;
  const overdueEvents = activeEvents.filter((event) => event.overdue).length;
  const verifyingEvents = activeEvents.filter((event) => event.stage === "verify").length;
  const respondedEvents = activeEvents.filter((event) => event.stage !== "detect" && event.stage !== "record").length;
  const resolutionReadyEvents = events.filter((event) => event.status === "closed" || event.stage === "verify").length;
  const firstResponseRate = activeEvents.length ? Math.round((respondedEvents / activeEvents.length) * 100) : 100;
  const resolutionRate = events.length ? Math.round((resolutionReadyEvents / events.length) * 100) : 100;

  return {
    summary: {
      activeEvents: activeEvents.length,
      majorEvents,
      overdueEvents,
      verifyingEvents,
      firstResponseRate,
      resolutionRate
    },
    lifecycle: buildLifecycle(events),
    severityPolicies: eventSeverityPolicies,
    categories: buildCategories(events),
    roles: eventRoles,
    kpis: buildEventKpis({ firstResponseRate, resolutionRate, majorEvents, overdueEvents }),
    supportSystems: eventSupportSystems,
    events,
    improvementActions: buildImprovementActions(events, overdueEvents, majorEvents, verifyingEvents)
  };
}

function buildManagedEvents(overview: DashboardOverview, now: Date): ManagedEvent[] {
  const nowMs = now.getTime();
  const linkedWorkOrdersByAlarm = new Map<string, WorkOrder[]>();
  overview.workOrders.forEach((order) => {
    if (!order.alarmId) return;
    const items = linkedWorkOrdersByAlarm.get(order.alarmId) ?? [];
    items.push(order);
    linkedWorkOrdersByAlarm.set(order.alarmId, items);
  });

  const alarmEvents = overview.alarms
    .filter((alarm) => alarm.status !== "closed")
    .map((alarm) => eventFromAlarm(alarm, linkedWorkOrdersByAlarm.get(alarm.id) ?? [], nowMs));
  const workOrderEvents = overview.workOrders
    .filter((order) => order.status !== "closed" && (!order.alarmId || !overview.alarms.some((alarm) => alarm.id === order.alarmId && alarm.status !== "closed")))
    .map((order) => eventFromWorkOrder(order, nowMs));

  return [...alarmEvents, ...workOrderEvents].sort(
    (eventA, eventB) => severityRank(eventB.severity) - severityRank(eventA.severity) || Number(eventB.overdue) - Number(eventA.overdue)
  );
}

function eventFromAlarm(alarm: AlarmEvent, workOrders: WorkOrder[], nowMs: number): ManagedEvent {
  const severity = severityFromAlarm(alarm.level);
  const policy = policyForSeverity(severity);
  const minutesOpen = Math.max(0, Math.floor((nowMs - Date.parse(alarm.createdAt)) / 60_000));
  const primaryWorkOrder = workOrders.find((order) => order.status !== "closed") ?? workOrders[0];
  const stage = stageFromAlarmAndWorkOrders(alarm, workOrders);

  return {
    id: `evt-${alarm.id}`,
    title: alarm.title,
    severity,
    category: categoryFromDomain(alarm.domain),
    domain: alarm.domain,
    status: statusFromStage(stage),
    stage,
    source: "alarm",
    owner: alarm.ownerTeam ?? primaryWorkOrder?.assignee ?? "一线运维工程师",
    responseTargetMinutes: policy.responseTargetMinutes,
    resolutionTargetHours: policy.resolutionTargetHours,
    minutesOpen,
    overdue: minutesOpen > policy.responseTargetMinutes && stage === "dispatch",
    escalation: policy.escalation,
    nextAction: nextActionForStage(stage, Boolean(primaryWorkOrder)),
    evidence: [alarm.description, alarm.suggestedAction, ...(primaryWorkOrder?.evidenceSubmitted ?? [])].filter(Boolean),
    linkedAlarmIds: [alarm.id],
    linkedWorkOrderIds: workOrders.map((order) => order.id)
  };
}

function eventFromWorkOrder(order: WorkOrder, nowMs: number): ManagedEvent {
  const severity = severityFromWorkOrder(order.severity);
  const policy = policyForSeverity(severity);
  const minutesOpen = Math.max(0, Math.floor((nowMs - Date.parse(order.createdAt)) / 60_000));
  const minutesToDue = Math.ceil((Date.parse(order.dueAt) - nowMs) / 60_000);
  const stage = stageFromWorkOrder(order);

  return {
    id: `evt-${order.id}`,
    title: order.title,
    severity,
    category: categoryFromDomain(order.domain),
    domain: order.domain,
    status: statusFromStage(stage),
    stage,
    source: "work_order",
    owner: order.assignee,
    responseTargetMinutes: policy.responseTargetMinutes,
    resolutionTargetHours: policy.resolutionTargetHours,
    minutesOpen,
    overdue: minutesToDue < 0 && order.status !== "closed",
    escalation: policy.escalation,
    nextAction: nextActionForStage(stage, true),
    evidence: [order.closeCondition, ...order.evidenceSubmitted],
    linkedAlarmIds: order.alarmId ? [order.alarmId] : [],
    linkedWorkOrderIds: [order.id]
  };
}

function buildLifecycle(events: ManagedEvent[]): EventLifecycleStage[] {
  const stages: Array<Omit<EventLifecycleStage, "activeCount">> = [
    { id: "detect", index: 1, title: "事件监测与识别", description: "监控系统告警、用户反馈、巡检发现、第三方通告。", evidence: ["监控告警", "用户反馈", "巡检记录"] },
    { id: "record", index: 2, title: "事件记录与分类", description: "记录事件信息、判断事件分类、确认事件级别。", evidence: ["事件编号", "分类标签", "影响范围"] },
    { id: "dispatch", index: 3, title: "事件分派与响应", description: "分派处理人员、建立事件沟通群、确认响应时间。", evidence: ["责任人", "响应时间", "通知记录"] },
    { id: "recover", index: 4, title: "事件处理与恢复", description: "分析根因、制定方案、实施处理、恢复业务服务。", evidence: ["根因分析", "处理措施", "恢复记录"] },
    { id: "verify", index: 5, title: "事件验证与关闭", description: "验证服务恢复、确认问题解决、用户或客户确认。", evidence: ["恢复验证", "用户确认", "关闭工单"] },
    { id: "review", index: 6, title: "事件复盘与改进", description: "事件复盘分析、输出问题报告、沉淀改进措施。", evidence: ["RCA", "改进项", "知识库"] }
  ];

  return stages.map((stage) => ({
    ...stage,
    activeCount: events.filter((event) => event.stage === stage.id).length
  }));
}

function buildCategories(events: ManagedEvent[]) {
  const descriptions: Record<EventCategory, string> = {
    基础设施类: "机房环境、供配电、制冷等。",
    网络类: "网络设备、链路、IP 等。",
    系统类: "服务器、存储、操作系统等。",
    应用类: "中间件、数据库、应用服务等。",
    安全类: "安全设备、攻击、漏洞等。",
    其他类: "第三方服务、外部依赖等。"
  };
  return (Object.keys(descriptions) as EventCategory[]).map((category) => ({
    category,
    count: events.filter((event) => event.category === category).length,
    description: descriptions[category]
  }));
}

function buildEventKpis(input: { firstResponseRate: number; resolutionRate: number; majorEvents: number; overdueEvents: number }): EventKpi[] {
  const updatedAt = new Date().toISOString();
  const derived = (label: string, value: string, target: string, status: EventKpi["status"], formula: string) =>
    managementKpi(label, value, target, {
      unit: value.includes("%") ? "%" : "score",
      source: "告警与工单当前状态推导",
      scope: "当前事件队列",
      timeWindow: "当前快照",
      formula,
      quality: "derived",
      status,
      updatedAt
    });
  return [
    derived("事件首次响应及时率", `${input.firstResponseRate}%`, "≥ 95%", input.firstResponseRate >= 95 ? "pass" : input.firstResponseRate >= 85 ? "warn" : "fail", "已进入处理阶段的活动事件 / 活动事件"),
    derived("事件解决及时率", `${input.resolutionRate}%`, "≥ 90%", input.resolutionRate >= 90 ? "pass" : input.resolutionRate >= 80 ? "warn" : "fail", "已关闭或待验证事件 / 全部事件"),
    input.majorEvents === 0
      ? managementKpi("重大事件解决及时率", "暂无样本", "≥ 95%", { unit: "%", source: "当前无重大事件样本", scope: "P1 事件", timeWindow: "当前快照", formula: "时限内解决重大事件 / 重大事件", quality: "unavailable", status: "unknown", updatedAt })
      : derived("重大事件解决及时率", input.overdueEvents === 0 ? "95%" : "80%", "≥ 95%", input.overdueEvents === 0 ? "warn" : "fail", "根据当前重大事件超时状态估算"),
    managementKpi("事件重复发生率", "暂无数据", "≤ 5%", { unit: "%", source: "历史事件指纹未接入", scope: "滚动事件趋势", timeWindow: "月度", formula: "重复事件 / 全部事件", quality: "unavailable", status: "unknown", updatedAt }),
    managementKpi("用户满意度", "暂无数据", "≥ 90分", { unit: "score", source: "用户反馈未接入", scope: "事件服务评价", timeWindow: "月度", formula: "有效评价平均分", quality: "unavailable", status: "unknown", updatedAt })
  ];
}

function buildImprovementActions(events: ManagedEvent[], overdueEvents: number, majorEvents: number, verifyingEvents: number) {
  const actions = [
    overdueEvents > 0 ? `优先处理 ${overdueEvents} 个超时事件，补齐响应记录与升级路径。` : "保持响应时限，定期抽查事件记录完整性。",
    majorEvents > 0 ? `重大事件 ${majorEvents} 个，启动应急小组并记录 RCA。` : "当前无 P1 重大事件，继续监测业务连续性。",
    verifyingEvents > 0 ? `待验证关闭 ${verifyingEvents} 个，确认用户/客户恢复反馈。` : "无待验证事件，可进入复盘和知识库沉淀。"
  ];
  if (events.some((event) => event.linkedWorkOrderIds.length === 0)) {
    actions.push("存在未转工单事件，应创建工单并分派责任人。");
  }
  return actions;
}

const eventRoles: EventRoleResponsibility[] = [
  { role: "事件报告人", responsibilities: ["发现并报告事件", "提供事件详细信息", "配合事件处理"] },
  { role: "一线运维工程师", responsibilities: ["接收并响应事件", "初步分析与处理", "及时反馈处理进展"] },
  { role: "二/三线专家", responsibilities: ["深入分析问题", "制定解决方案", "指导实施处理"] },
  { role: "事件管理人", responsibilities: ["事件流程管理", "沟通协调与跟踪", "记录与报告输出"] },
  { role: "应急领导小组", responsibilities: ["重大事件决策", "资源协调与调度", "对外沟通与通报"] },
  { role: "变更/问题管理", responsibilities: ["关联问题管理", "跟踪改进措施", "预防复发"] }
];

const eventSupportSystems = [
  { name: "监控告警系统", purpose: "实时监控与告警产生", handoff: "生成事件来源与影响证据" },
  { name: "IT服务管理系统", purpose: "事件记录与流程流转", handoff: "承接分派、处理、关闭" },
  { name: "知识库系统", purpose: "知识沉淀与经验共享", handoff: "复盘后沉淀 RCA 和 SOP" },
  { name: "自动化运维平台", purpose: "自动化处理与效率提升", handoff: "执行标准化恢复动作" },
  { name: "报表分析平台", purpose: "数据统计与趋势分析", handoff: "输出 KPI 与持续改进建议" }
];

function stageFromAlarmAndWorkOrders(alarm: AlarmEvent, workOrders: WorkOrder[]): EventStageId {
  if (workOrders.some((order) => order.status === "pending_review")) return "verify";
  if (workOrders.some((order) => order.status === "in_progress")) return "recover";
  if (workOrders.some((order) => order.status === "open")) return "dispatch";
  if (alarm.status === "acknowledged") return "record";
  return "detect";
}

function stageFromWorkOrder(order: WorkOrder): EventStageId {
  if (order.status === "pending_review") return "verify";
  if (order.status === "in_progress") return "recover";
  if (order.status === "open") return "dispatch";
  return "review";
}

function statusFromStage(stage: EventStageId): EventStatus {
  if (stage === "detect" || stage === "record") return "active";
  if (stage === "dispatch") return "responding";
  if (stage === "recover") return "recovering";
  if (stage === "verify") return "verifying";
  return "closed";
}

function nextActionForStage(stage: EventStageId, hasWorkOrder: boolean) {
  if (!hasWorkOrder) return "创建工单并分派一线运维工程师。";
  if (stage === "detect") return "记录事件并判断分级。";
  if (stage === "record") return "确认事件类别、影响范围和升级路径。";
  if (stage === "dispatch") return "确认响应时间并进入处理恢复。";
  if (stage === "recover") return "补齐根因、处理措施和恢复证据。";
  if (stage === "verify") return "验证业务恢复，用户确认后关闭。";
  return "开展复盘，更新知识库和预防措施。";
}

function severityFromAlarm(level: AlarmEvent["level"]): EventSeverity {
  if (level === "S1") return "P1";
  if (level === "S2") return "P2";
  if (level === "S3") return "P3";
  return "P4";
}

function severityFromWorkOrder(severity: Severity): EventSeverity {
  if (severity === "P0") return "P1";
  if (severity === "P1") return "P2";
  if (severity === "P2") return "P3";
  return "P4";
}

function policyForSeverity(severity: EventSeverity) {
  return eventSeverityPolicies.find((policy) => policy.severity === severity) ?? eventSeverityPolicies[3];
}

function categoryFromDomain(domain: Domain): EventCategory {
  if (domain === "PWR" || domain === "LC" || domain === "COOLING") return "基础设施类";
  if (domain === "BMS") return "系统类";
  if (domain === "SAF") return "安全类";
  if (domain === "STR") return "基础设施类";
  return "其他类";
}

function severityRank(severity: EventSeverity) {
  return severity === "P1" ? 4 : severity === "P2" ? 3 : severity === "P3" ? 2 : 1;
}
