import { buildHealthReport } from "../src/lib/health-readiness.ts";
import { seedAlarms, seedAssets, seedCapacities, seedPoints, seedRacks, seedRecommendations, seedRooms, seedSite, seedTelemetry, seedWorkOrders } from "../src/lib/seed.ts";

const report = buildHealthReport({
  state: {
    site: seedSite,
    rooms: [...seedRooms],
    racks: [...seedRacks],
    assets: [...seedAssets],
    points: [...seedPoints],
    telemetry: [...seedTelemetry],
    alarms: [...seedAlarms],
    capacities: [...seedCapacities],
    workOrders: [...seedWorkOrders],
    problemCases: [],
    recommendations: [...seedRecommendations],
    reports: [],
    auditLogs: []
  },
  archiveReady: true,
  persistence: {
    mode: "snapshot-file",
    path: ".data/aidc-state.json",
    databaseUrlConfigured: false,
    prismaClientAvailable: false,
    requestedMode: null,
    lastError: null
  },
  controlAdapter: { mode: "dry-run", endpointConfigured: false, signatureConfigured: false, timeoutMs: 5000 },
  apiSecurity: {
    mode: "demo-headers",
    tenantId: "demo-tenant",
    tokenConfigured: false,
    headerRoleTrusted: true,
    requestContext: true,
    auditContext: true
  },
  generatedAt: new Date("2026-06-03T00:00:00.000Z"),
  environment: "test"
});

const checks = [
  {
    id: "health-status",
    label: "健康报告返回降级但不失败状态",
    ok: report.status === "degraded" && report.summary.fail === 0,
    evidence: `status=${report.status}, fail=${report.summary.fail}`
  },
  {
    id: "release-readiness-linked",
    label: "健康报告包含交付门禁摘要",
    ok: report.checks.some((check) => check.id === "release-readiness") && report.releaseReadiness.summary.fail === 0,
    evidence: `readiness=${report.releaseReadiness.summary.status}`
  },
  {
    id: "dependencies-visible",
    label: "健康报告暴露关键依赖模式",
    ok:
      report.dependencies.persistence.mode === "snapshot-file" &&
      report.dependencies.archive.mode === "local-delivery-package" &&
      report.dependencies.archive.ready &&
      report.dependencies.controlAdapter.mode === "dry-run" &&
      report.dependencies.apiSecurity.mode === "demo-headers",
    evidence: `persistence=${report.dependencies.persistence.mode}, archive=${report.dependencies.archive.mode}, control=${report.dependencies.controlAdapter.mode}, auth=${report.dependencies.apiSecurity.mode}`
  },
  {
    id: "api-security-visible",
    label: "健康报告暴露 API 访问安全与审计上下文能力",
    ok: report.checks.some(
      (check) =>
        check.id === "api-security" &&
        check.status === "degraded" &&
        check.evidence.includes("trustedHeaders=true") &&
        check.evidence.includes("requestContext=true") &&
        check.evidence.includes("auditContext=true")
    ),
    evidence: report.checks.find((check) => check.id === "api-security")?.evidence ?? "missing"
  },
  {
    id: "control-adapter-visible",
    label: "健康报告暴露外部控制 Adapter 配置状态",
    ok: report.checks.some((check) => check.id === "control-adapter" && check.status === "degraded" && check.evidence.includes("signature=missing")),
    evidence: report.checks.find((check) => check.id === "control-adapter")?.evidence ?? "missing"
  }
];

const result = {
  ok: checks.every((check) => check.ok),
  generatedAt: new Date().toISOString(),
  endpoint: "/api/health",
  reportStatus: report.status,
  checks
};

console.log(JSON.stringify(result, null, 2));
if (!result.ok) process.exit(1);
