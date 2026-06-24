import {
  buildExternalControlAdapterHeaders,
  buildExternalControlAdapterPayload,
  checkExternalControlAdapterHealth,
  executeControlDryRun,
  executeExternalControlAdapter,
  preflightControlExecution,
  verifyExternalControlAdapterSignature
} from "../src/lib/control-gateway.ts";
import type { Asset, ControlRecommendation, Rack } from "../src/lib/types.ts";

const rack: Rack = {
  id: "rack-a-01",
  roomId: "room-a1",
  name: "GPU-RACK-A01",
  powerKw: 262,
  designPowerKw: 250,
  weightKg: 1850,
  liquidCooling: true,
  networkPortsUsed: 88,
  networkPortsTotal: 96
};

const asset: Asset = {
  id: "rack-a-01-server",
  siteId: "site-125mw",
  roomId: "room-a1",
  rackId: "rack-a-01",
  type: "GPU_SERVER",
  name: "A01 GPU 训练集群",
  status: "critical",
  capacityKw: 250,
  loadKw: 262
};

const recommendation: ControlRecommendation = {
  id: "rec-gateway-001",
  title: "执行GPU高密机柜负载降载建议",
  domain: "PWR",
  riskLevel: "P0",
  status: "approved",
  targetAssetId: asset.id,
  impactScope: "影响 GPU-RACK-A01。",
  recommendation: "暂停新增训练任务。",
  rollbackPlan: "恢复任务调度。",
  createdAt: "2026-06-03T00:00:00.000Z",
  approvedBy: "manager",
  approvedAt: "2026-06-03T00:01:00.000Z"
};

const blockedRole = preflightControlExecution(
  { recommendation, role: "engineer", actor: "值班工程师", mode: "dry-run" },
  { racks: [rack], assets: [asset] }
);
const blockedAdapter = preflightControlExecution(
  { recommendation, role: "manager", actor: "运维负责人", mode: "external-adapter" },
  { racks: [rack], assets: [asset] }
);
const adapterPayload = buildExternalControlAdapterPayload(
  {
    recommendation,
    role: "manager",
    actor: "运维负责人",
    mode: "external-adapter",
    ticketId: "TKT-20260603-001",
    secondApprover: "安全复核人"
  },
  new Date("2026-06-03T00:02:00.000Z")
);
const signedHeaders = buildExternalControlAdapterHeaders(adapterPayload, "adapter-secret", "2026-06-03T00:02:00.000Z");
const signatureValid = verifyExternalControlAdapterSignature(
  adapterPayload,
  "adapter-secret",
  signedHeaders,
  new Date("2026-06-03T00:02:30.000Z")
);
const signatureReplayBlocked = !verifyExternalControlAdapterSignature(
  adapterPayload,
  "adapter-secret",
  signedHeaders,
  new Date("2026-06-03T00:10:00.000Z")
);
const configuredExternalPreflight = preflightControlExecution(
  {
    recommendation,
    role: "manager",
    actor: "运维负责人",
    mode: "external-adapter",
    ticketId: "TKT-20260603-001",
    secondApprover: "安全复核人"
  },
  { racks: [rack], assets: [asset] },
  { externalAdapterConfigured: true }
);
const externalRecommendation: ControlRecommendation = { ...recommendation, id: "rec-gateway-external", status: "approved" };
const externalRack: Rack = { ...rack, powerKw: 262 };
const externalAsset: Asset = { ...asset, loadKw: 262 };
const externalExecuted = await executeExternalControlAdapter(
  {
    recommendation: externalRecommendation,
    role: "manager",
    actor: "运维负责人",
    now: new Date("2026-06-03T00:02:00.000Z"),
    ticketId: "TKT-20260603-001",
    secondApprover: "安全复核人"
  },
  { racks: [externalRack], assets: [externalAsset] },
  {
    secret: "adapter-secret",
    handler: async (payload) => ({
      adapterRequestId: payload.requestId,
      accepted: true,
      status: "accepted",
      message: "BMS/DCIM acknowledged shed_load command.",
      receivedAt: "2026-06-03T00:02:01.000Z",
      rackPowerAfterKw: 244,
      assetLoadAfterKw: 244,
      rollbackTriggered: false
    })
  }
);
const timeoutRecommendation: ControlRecommendation = { ...recommendation, id: "rec-gateway-timeout", status: "approved" };
const externalTimeout = await executeExternalControlAdapter(
  {
    recommendation: timeoutRecommendation,
    role: "manager",
    actor: "运维负责人",
    now: new Date("2026-06-03T00:02:00.000Z"),
    ticketId: "TKT-20260603-001",
    secondApprover: "安全复核人"
  },
  { racks: [{ ...rack, powerKw: 262 }], assets: [{ ...asset, loadKw: 262 }] },
  {
    secret: "adapter-secret",
    handler: async (payload) => ({
      adapterRequestId: payload.requestId,
      accepted: false,
      status: "timeout",
      message: "Adapter timed out before device receipt.",
      receivedAt: "2026-06-03T00:02:05.000Z",
      rollbackTriggered: true
    })
  }
);
const externalUnsigned = await executeExternalControlAdapter(
  {
    recommendation: { ...recommendation, id: "rec-gateway-unsigned", status: "approved" },
    role: "manager",
    actor: "运维负责人",
    now: new Date("2026-06-03T00:02:00.000Z"),
    ticketId: "TKT-20260603-001",
    secondApprover: "安全复核人"
  },
  { racks: [{ ...rack, powerKw: 262 }], assets: [{ ...asset, loadKw: 262 }] },
  {
    handler: async (payload) => ({
      adapterRequestId: payload.requestId,
      accepted: true,
      status: "accepted",
      message: "Should not run without signing secret.",
      receivedAt: "2026-06-03T00:02:01.000Z"
    })
  }
);
const adapterHealth = await checkExternalControlAdapterHealth({
  secret: "adapter-secret",
  now: new Date("2026-06-03T00:02:00.000Z"),
  handler: async (payload) => ({
    adapterRequestId: payload.requestId,
    accepted: true,
    status: "accepted",
    message: "Adapter health ready.",
    receivedAt: "2026-06-03T00:02:01.000Z"
  })
});
const executed = executeControlDryRun(
  {
    recommendation,
    role: "manager",
    actor: "运维负责人",
    now: new Date("2026-06-03T00:02:00.000Z"),
    ticketId: "TKT-20260603-001",
    secondApprover: "安全复核人"
  },
  { racks: [rack], assets: [asset] }
);

const checks = [
  {
    id: "role-preflight",
    label: "非 manager 角色被控制网关阻断",
    ok: blockedRole.status === "blocked" && blockedRole.evidence.role === "engineer",
    evidence: blockedRole.message
  },
  {
    id: "external-adapter-preflight",
    label: "未配置现场适配器时阻断外部执行",
    ok: blockedAdapter.status === "blocked" && blockedAdapter.mode === "external-adapter" && blockedAdapter.evidence.safetyStatus === "fail",
    evidence: `${blockedAdapter.message}; safety=${blockedAdapter.evidence.safetyStatus}`
  },
  {
    id: "adapter-payload",
    label: "现场适配器 payload 包含票据、双人复核与回滚计划",
    ok:
      adapterPayload.ticketId === "TKT-20260603-001" &&
      adapterPayload.secondApprover === "安全复核人" &&
      adapterPayload.command === "shed_load" &&
      adapterPayload.rollbackPlan === recommendation.rollbackPlan,
    evidence: `${adapterPayload.requestId}, command=${adapterPayload.command}`
  },
  {
    id: "adapter-signature",
    label: "现场 Adapter 请求包含 HMAC 签名并阻断重放",
    ok:
      signatureValid &&
      signatureReplayBlocked &&
      signedHeaders["x-aidc-request-id"] === adapterPayload.requestId,
    evidence: `request=${signedHeaders["x-aidc-request-id"]}, replayBlocked=${signatureReplayBlocked}`
  },
  {
    id: "external-adapter-missing-secret",
    label: "缺少 Adapter 签名密钥时阻断外部执行",
    ok:
      externalUnsigned.status === "blocked" &&
      externalUnsigned.evidence.adapterStatus === "rejected" &&
      externalUnsigned.evidence.rollbackTriggered === true,
    evidence: `${externalUnsigned.evidence.adapterStatus}, ${externalUnsigned.evidence.adapterMessage}`
  },
  {
    id: "external-adapter-health",
    label: "外部 Adapter 健康检查要求配置和签名",
    ok: adapterHealth.status === "ready" && adapterHealth.authenticated === true,
    evidence: `${adapterHealth.status}, authenticated=${adapterHealth.authenticated}`
  },
  {
    id: "external-adapter-configured-preflight",
    label: "配置现场适配器后外部执行预检可放行",
    ok:
      configuredExternalPreflight.status === "allowed" &&
      configuredExternalPreflight.adapterPayload?.ticketId === "TKT-20260603-001",
    evidence: `${configuredExternalPreflight.status}, payload=${configuredExternalPreflight.adapterPayload?.requestId ?? "missing"}`
  },
  {
    id: "external-adapter-receipt",
    label: "外部 Adapter 成功回执后写入执行证据",
    ok:
      externalExecuted.status === "allowed" &&
      externalRecommendation.status === "executed" &&
      externalExecuted.evidence.adapterStatus === "accepted" &&
      externalExecuted.evidence.rackPowerAfterKw === 244 &&
      externalExecuted.evidence.assetLoadAfterKw === 244,
    evidence: `${externalExecuted.evidence.adapterStatus}, rack=${externalExecuted.evidence.rackPowerBeforeKw}->${externalExecuted.evidence.rackPowerAfterKw}`
  },
  {
    id: "external-adapter-timeout-rollback",
    label: "外部 Adapter 超时时阻断并要求回滚",
    ok:
      externalTimeout.status === "blocked" &&
      timeoutRecommendation.status === "approved" &&
      externalTimeout.evidence.adapterStatus === "timeout" &&
      externalTimeout.evidence.rollbackTriggered === true,
    evidence: `${externalTimeout.evidence.adapterStatus}, rollback=${externalTimeout.evidence.rollbackTriggered}`
  },
  {
    id: "dry-run-execution",
    label: "dry-run 控制网关执行并保留前后状态证据",
    ok:
      executed.status === "allowed" &&
      recommendation.status === "executed" &&
      executed.evidence.rackPowerBeforeKw === 262 &&
      executed.evidence.rackPowerAfterKw === 244 &&
      executed.evidence.assetLoadAfterKw === 244 &&
      executed.evidence.safetyStatus === "pass",
    evidence: `rack=${executed.evidence.rackPowerBeforeKw}->${executed.evidence.rackPowerAfterKw}, asset=${executed.evidence.assetLoadBeforeKw}->${executed.evidence.assetLoadAfterKw}, safety=${executed.evidence.safetyStatus}`
  }
];

const result = {
  ok: checks.every((check) => check.ok),
  generatedAt: new Date().toISOString(),
  gatewayMode: "dry-run",
  checks
};

console.log(JSON.stringify(result, null, 2));
if (!result.ok) process.exit(1);
