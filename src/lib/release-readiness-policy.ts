export type ReleaseGateStatus = "pass" | "warn" | "fail";

export interface ReleaseReadinessGate {
  id: string;
  label: string;
  status: ReleaseGateStatus;
  evidence: string;
  action: string;
}

export interface ReleaseReadinessSummary {
  status: ReleaseGateStatus;
  pass: number;
  warn: number;
  fail: number;
  generatedAt: string;
}

interface ReleaseReadinessState {
  points: unknown[];
  telemetry: unknown[];
  alarms: Array<{ status: string; level: string }>;
  capacities: Array<{ severity: string }>;
  workOrders: Array<{ closeCondition: string; evidenceRequired: string[]; dueAt: string }>;
  recommendations: Array<{ status: string; approvedAt?: string }>;
  auditLogs: unknown[];
}

interface ReleaseReadinessConfig {
  archiveReady: boolean;
  persistenceSchemaModels?: number;
  persistenceMode?: string;
  persistenceRuntimeReady?: boolean;
  apiSecurityMode?: string;
  apiSecurityReady?: boolean;
}

function worstStatus(statuses: ReleaseGateStatus[]): ReleaseGateStatus {
  if (statuses.includes("fail")) return "fail";
  if (statuses.includes("warn")) return "warn";
  return "pass";
}

export function evaluateReleaseReadiness(state: ReleaseReadinessState, releaseConfig: ReleaseReadinessConfig, generatedAt = new Date()) {
  const activeS1 = state.alarms.filter((alarm) => alarm.status === "active" && alarm.level === "S1").length;
  const p0Risks = state.capacities.filter((capacity) => capacity.severity === "P0").length;
  const invalidWorkOrders = state.workOrders.filter(
    (order) => !order.closeCondition.trim() || order.evidenceRequired.length === 0 || !order.dueAt
  );
  const executedWithoutApproval = state.recommendations.filter(
    (recommendation) => recommendation.status === "executed" && !recommendation.approvedAt
  );

  const gates: ReleaseReadinessGate[] = [
    {
      id: "demo-data",
      label: "演示数据基线",
      status: state.points.length > 0 && state.telemetry.length > 0 && state.alarms.length > 0 ? "pass" : "fail",
      evidence: `${state.points.length} 个点位，${state.telemetry.length} 条遥测，${state.alarms.length} 条告警。`,
      action: "缺失时先恢复 seed 数据，避免明早演示空屏。"
    },
    {
      id: "work-order-closure",
      label: "工单闭环规则",
      status: invalidWorkOrders.length === 0 ? "pass" : "fail",
      evidence: `${state.workOrders.length} 张工单，${invalidWorkOrders.length} 张缺少关闭条件/证据/到期时间。`,
      action: "失败时补齐 closeCondition、evidenceRequired 与 dueAt。"
    },
    {
      id: "control-approval",
      label: "控制审批边界",
      status: executedWithoutApproval.length === 0 ? "pass" : "fail",
      evidence: `${state.recommendations.length} 条控制建议，${executedWithoutApproval.length} 条执行缺审批记录。`,
      action: "失败时阻断执行链路并补审计记录。"
    },
    {
      id: "audit-trail",
      label: "安全审计可追溯",
      status: state.auditLogs.length > 0 ? "pass" : "warn",
      evidence: `当前内存审计 ${state.auditLogs.length} 条，保留上限 200 条。`,
      action: "交付演示前至少走一次工单/审批/归档动作，生成审计样例。"
    },
    {
      id: "delivery-archive",
      label: "本地交付归档",
      status: releaseConfig.archiveReady ? "pass" : "warn",
      evidence: releaseConfig.archiveReady ? "已启用本地交付归档，可随 GitHub 发布包交付。" : "本地交付归档尚未生成。",
      action: releaseConfig.archiveReady ? "保持交付包、报告和审计导出纳入发布流程。" : "生成报告后执行本地归档，并随 GitHub 发布包提交。"
    },
    {
      id: "api-security",
      label: "API 访问安全",
      status: releaseConfig.apiSecurityReady ? "pass" : "warn",
      evidence: `当前 API 安全模式为 ${releaseConfig.apiSecurityMode ?? "demo-headers"}。`,
      action: releaseConfig.apiSecurityReady
        ? "保持 token 轮换、租户标识和审计导出纳入发布流程。"
        : "正式多用户环境需启用 AIDC_AUTH_MODE=api-token，配置 AIDC_API_TOKEN 与 AIDC_TENANT_ID。"
    },
    {
      id: "persistence",
      label: "数据持久化模式",
      status: releaseConfig.persistenceRuntimeReady ? "pass" : "warn",
      evidence:
        releaseConfig.persistenceSchemaModels && releaseConfig.persistenceSchemaModels > 0
          ? `Prisma schema 已覆盖 ${releaseConfig.persistenceSchemaModels} 类核心对象；当前运行态为 ${releaseConfig.persistenceMode ?? "memory"}。`
          : "当前 store 为单进程内存状态，Prisma schema 仍处于规划接入阶段。",
      action: releaseConfig.persistenceRuntimeReady
        ? "保持 migration、备份和审计导出随发布验证执行。"
        : "内部试用可接受；正式多用户试点前接入 PostgreSQL/Prisma 运行时读写，并保留快照备份。"
    },
    {
      id: "operational-scenario",
      label: "业务风险场景",
      status: activeS1 > 0 || p0Risks > 0 ? "warn" : "pass",
      evidence: `${activeS1} 条活动 S1 告警，${p0Risks} 项 P0 容量风险。`,
      action: "这是闭环演示素材；明早讲解时明确为模拟风险场景。"
    }
  ];

  const statuses = gates.map((gate) => gate.status);
  const summary: ReleaseReadinessSummary = {
    status: worstStatus(statuses),
    pass: statuses.filter((status) => status === "pass").length,
    warn: statuses.filter((status) => status === "warn").length,
    fail: statuses.filter((status) => status === "fail").length,
    generatedAt: generatedAt.toISOString()
  };

  return { summary, gates };
}
