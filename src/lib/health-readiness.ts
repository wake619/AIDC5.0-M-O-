import { apiSecurityReady, getApiSecurityStatus, type ApiSecurityStatus } from "./api-security.ts";
import { getExternalControlAdapterConfigSummary, type ExternalControlAdapterConfigSummary } from "./control-gateway.ts";
import { requiredPersistenceModels } from "./persistence-readiness.ts";
import { persistenceRuntimeEvidence, persistenceRuntimeReady } from "./persistence-runtime.ts";
import { evaluateReleaseReadiness, type ReleaseGateStatus } from "./release-readiness-policy.ts";
import { getPersistenceStatus, getState, type OpsState } from "./store.ts";

export type HealthStatus = "ok" | "degraded" | "fail";

export interface HealthCheck {
  id: string;
  label: string;
  status: HealthStatus;
  evidence: string;
  action: string;
}

export interface HealthReport {
  status: HealthStatus;
  generatedAt: string;
  service: {
    name: string;
    version: string;
    environment: string;
  };
  dependencies: {
    persistence: ReturnType<typeof getPersistenceStatus>;
    archive: {
      mode: "local-delivery-package";
      ready: boolean;
    };
    controlAdapter: ExternalControlAdapterConfigSummary;
    apiSecurity: ApiSecurityStatus;
  };
  summary: {
    checks: number;
    ok: number;
    degraded: number;
    fail: number;
  };
  releaseReadiness: ReturnType<typeof evaluateReleaseReadiness>;
  checks: HealthCheck[];
}

function releaseStatusToHealth(status: ReleaseGateStatus): HealthStatus {
  if (status === "fail") return "fail";
  if (status === "warn") return "degraded";
  return "ok";
}

function worstHealth(statuses: HealthStatus[]): HealthStatus {
  if (statuses.includes("fail")) return "fail";
  if (statuses.includes("degraded")) return "degraded";
  return "ok";
}

function countActiveS1(state: OpsState) {
  return state.alarms.filter((alarm) => alarm.status === "active" && alarm.level === "S1").length;
}

export function buildHealthReport(params: {
  state: OpsState;
  archiveReady: boolean;
  persistence: ReturnType<typeof getPersistenceStatus>;
  controlAdapter?: ExternalControlAdapterConfigSummary;
  apiSecurity?: ApiSecurityStatus;
  generatedAt?: Date;
  serviceVersion?: string;
  environment?: string;
}): HealthReport {
  const generatedAt = params.generatedAt ?? new Date();
  const releaseReadiness = evaluateReleaseReadiness(
    params.state,
    {
      archiveReady: params.archiveReady,
      persistenceSchemaModels: requiredPersistenceModels.length,
      persistenceMode: params.persistence.mode,
      persistenceRuntimeReady: persistenceRuntimeReady(params.persistence),
      apiSecurityMode: (params.apiSecurity ?? getApiSecurityStatus()).mode,
      apiSecurityReady: apiSecurityReady(params.apiSecurity ?? getApiSecurityStatus())
    },
    generatedAt
  );
  const activeS1 = countActiveS1(params.state);
  const controlAdapter = params.controlAdapter ?? getExternalControlAdapterConfigSummary();
  const apiSecurity = params.apiSecurity ?? getApiSecurityStatus();
  const apiSecurityStatus: HealthStatus = apiSecurityReady(apiSecurity) ? "ok" : "degraded";
  const controlAdapterStatus: HealthStatus =
    controlAdapter.mode === "dry-run"
      ? "degraded"
      : controlAdapter.endpointConfigured && controlAdapter.signatureConfigured
        ? "ok"
        : "fail";

  const checks: HealthCheck[] = [
    {
      id: "service",
      label: "服务进程",
      status: "ok",
      evidence: "Next.js API route is responding.",
      action: "无。"
    },
    {
      id: "demo-data",
      label: "运行数据基线",
      status: params.state.points.length > 0 && params.state.telemetry.length > 0 && params.state.alarms.length > 0 ? "ok" : "fail",
      evidence: `${params.state.points.length} points, ${params.state.telemetry.length} telemetry samples, ${params.state.alarms.length} alarms.`,
      action: "失败时恢复 seed/导入数据，避免核心页面空屏。"
    },
    {
      id: "persistence",
      label: "持久化模式",
      status: params.persistence.lastError ? "fail" : persistenceRuntimeReady(params.persistence) ? "ok" : "degraded",
      evidence: params.persistence.lastError
        ? `Persistence error: ${params.persistence.lastError}`
        : `${persistenceRuntimeEvidence(params.persistence)}.`,
      action: params.persistence.lastError
        ? "检查 AIDC_STATE_FILE 路径权限或切换 PostgreSQL/Prisma。"
        : persistenceRuntimeReady(params.persistence)
          ? "保持 Prisma migration、备份和审计导出纳入发布流程。"
          : "正式多用户环境需设置 AIDC_PERSISTENCE_MODE=prisma-postgres、DATABASE_URL，并安装生成 Prisma Client。"
    },
    {
      id: "archive",
      label: "本地交付归档",
      status: params.archiveReady ? "ok" : "degraded",
      evidence: params.archiveReady ? "Local delivery package archive is available." : "Local delivery package archive has not been generated.",
      action: params.archiveReady ? "随 GitHub 发布包提交交付清单、报告和审计导出。" : "生成报告后执行本地归档。"
    },
    {
      id: "api-security",
      label: "API 访问安全",
      status: apiSecurityStatus,
      evidence: `mode=${apiSecurity.mode}, tenant=${apiSecurity.tenantId}, token=${apiSecurity.tokenConfigured ? "configured" : "missing"}, trustedHeaders=${apiSecurity.headerRoleTrusted}, requestContext=${apiSecurity.requestContext}, auditContext=${apiSecurity.auditContext}.`,
      action: apiSecurityReady(apiSecurity)
        ? "保持 token 轮换、租户隔离和审计导出纳入上线检查。"
        : "正式多用户环境需设置 AIDC_AUTH_MODE=api-token、AIDC_API_TOKEN 和 AIDC_TENANT_ID。"
    },
    {
      id: "control-adapter",
      label: "外部控制 Adapter",
      status: controlAdapterStatus,
      evidence: `mode=${controlAdapter.mode}, endpoint=${controlAdapter.endpointConfigured ? "configured" : "missing"}, signature=${controlAdapter.signatureConfigured ? "configured" : "missing"}, timeout=${controlAdapter.timeoutMs}ms.`,
      action: controlAdapter.mode === "dry-run"
        ? "默认 dry-run 可演示；现场执行需配置 CONTROL_GATEWAY_MODE=external-adapter、CONTROL_ADAPTER_ENDPOINT 和 CONTROL_ADAPTER_SECRET。"
        : controlAdapterStatus === "ok"
          ? "执行前仍需确认现场 Adapter 健康检查与回执审计。"
          : "阻断发布，补齐 CONTROL_ADAPTER_ENDPOINT 和 CONTROL_ADAPTER_SECRET。"
    },
    {
      id: "release-readiness",
      label: "交付门禁",
      status: releaseStatusToHealth(releaseReadiness.summary.status),
      evidence: `pass=${releaseReadiness.summary.pass}, warn=${releaseReadiness.summary.warn}, fail=${releaseReadiness.summary.fail}.`,
      action: releaseReadiness.summary.fail > 0 ? "阻断发布，先处理 fail 门禁。" : "warn 项需在交付说明中标注。"
    },
    {
      id: "active-s1",
      label: "活动 S1 告警",
      status: activeS1 > 0 ? "degraded" : "ok",
      evidence: `${activeS1} active S1 alarms.`,
      action: activeS1 > 0 ? "确认这是演示风险场景；生产环境需创建工单并复核。" : "无。"
    }
  ];

  const statuses = checks.map((check) => check.status);

  return {
    status: worstHealth(statuses),
    generatedAt: generatedAt.toISOString(),
    service: {
      name: "aidc-ops-saas",
      version: params.serviceVersion ?? process.env.npm_package_version ?? "0.1.0",
      environment: params.environment ?? process.env.NODE_ENV ?? "development"
    },
    dependencies: {
      persistence: params.persistence,
      archive: {
        mode: "local-delivery-package",
        ready: params.archiveReady
      },
      controlAdapter,
      apiSecurity
    },
    summary: {
      checks: checks.length,
      ok: statuses.filter((status) => status === "ok").length,
      degraded: statuses.filter((status) => status === "degraded").length,
      fail: statuses.filter((status) => status === "fail").length
    },
    releaseReadiness,
    checks
  };
}

export function computeHealthReport() {
  return buildHealthReport({
    state: getState(),
    archiveReady: true,
    persistence: getPersistenceStatus()
  });
}
