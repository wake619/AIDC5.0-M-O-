import type { CapacityStageId } from "./capacity-management";
import type { ChangeLifecycleStageId } from "./change-management";
import type { EnergyStageId } from "./energy-efficiency-management";
import type { EventStageId } from "./event-management";
import type { PpmLifecycleStageId } from "./ppm-maintenance";
import type { RiskStageId } from "./risk-management";

export type ManagementProcessModule = "capacity" | "energy" | "risk" | "event" | "change" | "ppm";

type ManagementProcessStageMap = {
  capacity: CapacityStageId;
  energy: EnergyStageId;
  risk: RiskStageId;
  event: EventStageId;
  change: ChangeLifecycleStageId;
  ppm: PpmLifecycleStageId;
};

export type ManagementProcessTargetSection =
  | "alarms"
  | "capacity"
  | "capacity-management"
  | "changes"
  | "control"
  | "monitoring"
  | "reports"
  | "workorders";

export interface ManagementProcessLink<M extends ManagementProcessModule = ManagementProcessModule> {
  module: M;
  stageId: ManagementProcessStageMap[M];
  targetSection: ManagementProcessTargetSection;
  label: string;
  reason: string;
}

type ManagementProcessLinkMatrix = {
  [Module in ManagementProcessModule]: Record<
    ManagementProcessStageMap[Module],
    Omit<ManagementProcessLink<Module>, "module" | "stageId">
  >;
};

export const managementProcessModules: ManagementProcessModule[] = ["capacity", "energy", "risk", "event", "change", "ppm"];

export const managementProcessLinkMatrix: ManagementProcessLinkMatrix = {
  capacity: {
    demand: { targetSection: "capacity", label: "联动容量风险", reason: "需求收集需要回看当前容量余量、P0/P1 约束与资源瓶颈。" },
    analysis: { targetSection: "capacity", label: "联动容量风险", reason: "容量分析需要结合容量风险、利用率和容量缺口判断优先级。" },
    planning: { targetSection: "capacity", label: "联动容量风险", reason: "容量规划需要把风险缺口转化为资源规划和预算依据。" },
    implementation: { targetSection: "workorders", label: "联动工单闭环", reason: "容量实施必须通过工单记录执行、证据和复核结果。" },
    monitoring: { targetSection: "monitoring", label: "联动遥测趋势", reason: "容量监控需要进入实时遥测趋势核对资源使用波动。" },
    assessment: { targetSection: "reports", label: "联动报告归档", reason: "容量评估需要输出评估报告、预测偏差和改进依据。" },
    optimization: { targetSection: "reports", label: "联动报告归档", reason: "持续优化需要沉淀成本收益、经验库和下一轮行动计划。" }
  },
  energy: {
    planning: { targetSection: "capacity-management", label: "联动容量规划", reason: "能效规划需要结合容量基线、IT 负载和资源配置策略。" },
    collection: { targetSection: "monitoring", label: "联动遥测趋势", reason: "数据采集需要核对 PUE、负载、环境和设备点位质量。" },
    monitoring: { targetSection: "monitoring", label: "联动遥测趋势", reason: "能效监控需要进入实时趋势确认 PUE、UEI 和异常告警。" },
    analysis: { targetSection: "capacity-management", label: "联动容量规划", reason: "能效分析需要关联容量、制冷、供配电和 IT 负载结构。" },
    optimization: { targetSection: "workorders", label: "联动工单闭环", reason: "能效优化必须通过工单执行节能措施并提交验证证据。" },
    evaluation: { targetSection: "reports", label: "联动报告归档", reason: "绩效评估需要输出 KPI、成本收益和验收报告。" },
    improvement: { targetSection: "reports", label: "联动报告归档", reason: "持续改进需要归档标准更新、经验复盘和下一轮优化计划。" }
  },
  risk: {
    identify: { targetSection: "alarms", label: "联动告警处置", reason: "风险识别需要从活动告警、历史事件和资产异常开始。" },
    analyze: { targetSection: "capacity-management", label: "联动容量规划", reason: "风险分析需要关联容量缺口、影响范围和资源约束。" },
    evaluate: { targetSection: "capacity-management", label: "联动容量规划", reason: "风险评估需要进入容量与资源视角校准优先级。" },
    respond: { targetSection: "control", label: "联动控制审批", reason: "风险应对需要形成控制建议、审批、回退和网关审计证据。" },
    monitor: { targetSection: "monitoring", label: "联动遥测趋势", reason: "风险监控需要持续观察 KRI、关键点位和趋势变化。" },
    review: { targetSection: "reports", label: "联动报告归档", reason: "风险评审需要输出评审记录、等级调整和改进责任。" },
    improve: { targetSection: "reports", label: "联动报告归档", reason: "持续改进需要沉淀控制效果、经验库和整改计划。" }
  },
  event: {
    detect: { targetSection: "alarms", label: "联动告警处置", reason: "事件监测识别直接承接告警确认、分级和初步响应。" },
    record: { targetSection: "alarms", label: "联动告警处置", reason: "事件记录分类需要回看告警来源、影响范围和处置状态。" },
    dispatch: { targetSection: "workorders", label: "联动工单闭环", reason: "事件分派响应需要生成或定位工单，明确责任人与时限。" },
    recover: { targetSection: "workorders", label: "联动工单闭环", reason: "处理恢复需要通过工单记录操作、证据和服务恢复结果。" },
    verify: { targetSection: "workorders", label: "联动工单闭环", reason: "验证关闭需要核对证据清单、关闭条件和复核意见。" },
    review: { targetSection: "reports", label: "联动报告归档", reason: "复盘改进需要输出 RCA、改进项和知识库沉淀。" }
  },
  change: {
    request: { targetSection: "control", label: "联动控制审批", reason: "变更申请需要关联控制建议、RFC、目标资产和授权边界。" },
    risk: { targetSection: "control", label: "联动控制审批", reason: "风险评估需要进入控制审批确认影响范围、回退和审批策略。" },
    approval: { targetSection: "control", label: "联动控制审批", reason: "变更审批需要 manager 批准、票据和独立复核。" },
    plan: { targetSection: "workorders", label: "联动工单闭环", reason: "变更计划需要分解实施任务、窗口和资源到工单。" },
    implement: { targetSection: "workorders", label: "联动工单闭环", reason: "变更实施需要记录过程、异常处理和现场证据。" },
    verify: { targetSection: "workorders", label: "联动工单闭环", reason: "变更验证需要核对业务确认、性能检查和安全证据。" },
    close: { targetSection: "reports", label: "联动报告归档", reason: "变更关闭需要归档记录、CMDB 更新、总结和经验库。" }
  },
  ppm: {
    strategy: { targetSection: "reports", label: "联动报告归档", reason: "维护策略需要沉淀年度/月度计划、资源安排和评审依据。" },
    assign: { targetSection: "workorders", label: "联动工单闭环", reason: "任务分解需要生成维护工单、责任人和时间窗口。" },
    execute: { targetSection: "workorders", label: "联动工单闭环", reason: "维护执行需要通过工单记录数据、SOP 和现场恢复。" },
    verify: { targetSection: "workorders", label: "联动工单闭环", reason: "结果验证需要核对证据、趋势对比和复核确认。" },
    improve: { targetSection: "workorders", label: "联动工单闭环", reason: "问题改进需要绑定纠正措施、SOP 更新和复核工单。" },
    analyze: { targetSection: "reports", label: "联动报告归档", reason: "绩效评估需要输出 KPI、成本成效和持续改进报告。" }
  }
};

export function getManagementProcessLink<M extends ManagementProcessModule>(
  module: M,
  stageId: ManagementProcessStageMap[M]
): ManagementProcessLink<M> {
  return {
    module,
    stageId,
    ...managementProcessLinkMatrix[module][stageId]
  };
}

export function listManagementProcessLinks(): ManagementProcessLink[] {
  return managementProcessModules.flatMap((module) =>
    Object.entries(managementProcessLinkMatrix[module]).map(([stageId, link]) => ({
      module,
      stageId,
      ...link
    })) as ManagementProcessLink[]
  );
}
