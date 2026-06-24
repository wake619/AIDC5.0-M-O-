import { createHmac } from "node:crypto";
import type { Asset, ControlRecommendation, Rack, UserRole } from "./types";
import { canManageControl } from "./control-policy.ts";

export type ControlGatewayMode = "dry-run" | "external-adapter";
export type ControlGatewayStatus = "allowed" | "blocked";
export type ControlSafetyStatus = "pass" | "degraded" | "fail";

export interface ControlGatewayState {
  racks: Rack[];
  assets: Asset[];
}

export interface ControlGatewayRequest {
  recommendation: ControlRecommendation;
  role: UserRole;
  actor: string;
  mode?: ControlGatewayMode;
  now?: Date;
  ticketId?: string;
  secondApprover?: string;
}

export interface ExternalControlAdapterReceipt {
  adapterRequestId: string;
  accepted: boolean;
  status: "accepted" | "rejected" | "failed" | "timeout";
  message: string;
  receivedAt: string;
  rackPowerAfterKw?: number;
  assetLoadAfterKw?: number;
  rollbackTriggered?: boolean;
}

export type ExternalControlAdapterHandler = (payload: ExternalControlAdapterPayload) => Promise<ExternalControlAdapterReceipt>;

export interface ExternalControlAdapterOptions {
  endpoint?: string;
  secret?: string;
  timeoutMs?: number;
  handler?: ExternalControlAdapterHandler;
  now?: Date;
}

export interface ExternalControlAdapterAuthHeaders {
  "Content-Type": "application/json";
  "x-aidc-request-id": string;
  "x-aidc-timestamp": string;
  "x-aidc-signature": string;
}

export interface ExternalControlAdapterHealthReport {
  configured: boolean;
  authenticated: boolean;
  status: "ready" | "blocked" | "failed" | "timeout";
  message: string;
  checkedAt: string;
}

export interface ExternalControlAdapterConfigSummary {
  mode: ControlGatewayMode;
  endpointConfigured: boolean;
  signatureConfigured: boolean;
  timeoutMs: number;
}

export interface ControlGatewayResult {
  status: ControlGatewayStatus;
  mode: ControlGatewayMode;
  message: string;
  evidence: {
    role: UserRole;
    actor: string;
    recommendationStatus: ControlRecommendation["status"];
    targetAssetId: string;
    rackId?: string;
    rackPowerBeforeKw?: number;
    rackPowerAfterKw?: number;
    assetLoadBeforeKw?: number;
    assetLoadAfterKw?: number;
    ticketId?: string;
    secondApprover?: string;
    safetyStatus: ControlSafetyStatus;
    safetyFindings: string[];
    rollbackPlan: string;
    adapterRequestId?: string;
    adapterStatus?: ExternalControlAdapterReceipt["status"];
    adapterMessage?: string;
    rollbackTriggered?: boolean;
  };
  adapterPayload?: ExternalControlAdapterPayload;
  adapterReceipt?: ExternalControlAdapterReceipt;
}

export interface ExternalControlAdapterPayload {
  requestId: string;
  ticketId: string;
  targetAssetId: string;
  command: "shed_load" | "restore_cooling" | "manual_review";
  dryRun: boolean;
  issuedBy: string;
  secondApprover: string;
  rollbackPlan: string;
  requestedAt: string;
  metadata: {
    recommendationId: string;
    title: string;
    domain: ControlRecommendation["domain"];
    riskLevel: ControlRecommendation["riskLevel"];
  };
}

function gatewayMode(): ControlGatewayMode {
  return process.env.CONTROL_GATEWAY_MODE === "external-adapter" ? "external-adapter" : "dry-run";
}

function adapterEndpoint() {
  return process.env.CONTROL_ADAPTER_ENDPOINT?.trim() || "";
}

function adapterSecret() {
  return process.env.CONTROL_ADAPTER_SECRET?.trim() || "";
}

function controlAdapterTimeoutMs() {
  return Math.max(500, Number(process.env.CONTROL_ADAPTER_TIMEOUT_MS ?? 5000));
}

export function getExternalControlAdapterConfigSummary(): ExternalControlAdapterConfigSummary {
  return {
    mode: gatewayMode(),
    endpointConfigured: Boolean(adapterEndpoint()),
    signatureConfigured: Boolean(adapterSecret()),
    timeoutMs: controlAdapterTimeoutMs()
  };
}

function signAdapterBody(body: string, timestamp: string, secret: string) {
  return createHmac("sha256", secret).update(`${timestamp}.${body}`).digest("hex");
}

export function buildExternalControlAdapterHeaders(
  payload: ExternalControlAdapterPayload,
  secret: string,
  timestamp = payload.requestedAt
): ExternalControlAdapterAuthHeaders {
  if (!secret.trim()) throw new Error("CONTROL_ADAPTER_SECRET is required for external control adapter signing");
  const body = JSON.stringify(payload);
  return {
    "Content-Type": "application/json",
    "x-aidc-request-id": payload.requestId,
    "x-aidc-timestamp": timestamp,
    "x-aidc-signature": signAdapterBody(body, timestamp, secret)
  };
}

export function verifyExternalControlAdapterSignature(
  payload: ExternalControlAdapterPayload,
  secret: string,
  headers: Pick<ExternalControlAdapterAuthHeaders, "x-aidc-timestamp" | "x-aidc-signature">,
  now = new Date(),
  maxSkewMs = 5 * 60 * 1000
) {
  const timestampMs = Date.parse(headers["x-aidc-timestamp"]);
  if (!Number.isFinite(timestampMs)) return false;
  if (Math.abs(now.getTime() - timestampMs) > maxSkewMs) return false;
  const expected = signAdapterBody(JSON.stringify(payload), headers["x-aidc-timestamp"], secret);
  return expected === headers["x-aidc-signature"];
}

function findTargetRack(state: ControlGatewayState, targetAssetId: string) {
  return state.racks.find((item) => targetAssetId.includes(item.id));
}

function commandForRecommendation(recommendation: ControlRecommendation): ExternalControlAdapterPayload["command"] {
  if (recommendation.domain === "PWR") return "shed_load";
  if (recommendation.domain === "LC" || recommendation.domain === "COOLING") return "restore_cooling";
  return "manual_review";
}

function evaluateSafety(request: ControlGatewayRequest, mode: ControlGatewayMode) {
  const findings: string[] = [];
  const ticketId = request.ticketId?.trim() ?? "";
  const secondApprover = request.secondApprover?.trim() ?? "";

  if (!/^TKT-[0-9A-Z-]{6,}$/i.test(ticketId)) {
    findings.push("Missing or invalid control ticketId.");
  }
  if (!secondApprover) {
    findings.push("Missing second approver for two-person review.");
  } else if (secondApprover === request.actor) {
    findings.push("Second approver must be different from executor.");
  }

  if (findings.length === 0) return { status: "pass" as const, findings, ticketId, secondApprover };
  return { status: mode === "external-adapter" ? "fail" as const : "degraded" as const, findings, ticketId, secondApprover };
}

export function buildExternalControlAdapterPayload(request: ControlGatewayRequest, now = new Date()): ExternalControlAdapterPayload {
  const ticketId = request.ticketId?.trim();
  const secondApprover = request.secondApprover?.trim();
  if (!ticketId || !secondApprover) {
    throw new Error("ticketId and secondApprover are required for external control adapter payload");
  }

  return {
    requestId: `ctrl-${now.getTime().toString(36)}-${request.recommendation.id}`,
    ticketId,
    targetAssetId: request.recommendation.targetAssetId,
    command: commandForRecommendation(request.recommendation),
    dryRun: false,
    issuedBy: request.actor,
    secondApprover,
    rollbackPlan: request.recommendation.rollbackPlan,
    requestedAt: now.toISOString(),
    metadata: {
      recommendationId: request.recommendation.id,
      title: request.recommendation.title,
      domain: request.recommendation.domain,
      riskLevel: request.recommendation.riskLevel
    }
  };
}

export function preflightControlExecution(
  request: ControlGatewayRequest,
  state: ControlGatewayState,
  options: { externalAdapterConfigured?: boolean } = {}
): ControlGatewayResult {
  const mode = request.mode ?? gatewayMode();
  const rack = findTargetRack(state, request.recommendation.targetAssetId);
  const asset = state.assets.find((item) => item.id === request.recommendation.targetAssetId);
  const safety = evaluateSafety(request, mode);

  const baseEvidence = {
    role: request.role,
    actor: request.actor,
    recommendationStatus: request.recommendation.status,
    targetAssetId: request.recommendation.targetAssetId,
    rackId: rack?.id,
    rackPowerBeforeKw: rack?.powerKw,
    assetLoadBeforeKw: asset?.loadKw,
    ticketId: safety.ticketId || undefined,
    secondApprover: safety.secondApprover || undefined,
    safetyStatus: safety.status,
    safetyFindings: safety.findings,
    rollbackPlan: request.recommendation.rollbackPlan
  };

  if (!canManageControl(request.role)) {
    return {
      status: "blocked",
      mode,
      message: "Only manager role can execute control recommendations.",
      evidence: baseEvidence
    };
  }
  if (request.recommendation.status !== "approved") {
    return {
      status: "blocked",
      mode,
      message: "Recommendation must be approved before execution.",
      evidence: baseEvidence
    };
  }
  if (mode === "external-adapter") {
    if (safety.status === "fail") {
      return {
        status: "blocked",
        mode,
        message: "External control execution requires a valid ticket and two-person review.",
        evidence: baseEvidence
      };
    }
    const externalAdapterConfigured = options.externalAdapterConfigured ?? Boolean(adapterEndpoint());
    const adapterPayload = externalAdapterConfigured
      ? buildExternalControlAdapterPayload(request, request.now ?? new Date())
      : undefined;
    if (externalAdapterConfigured) {
      return {
        status: "allowed",
        mode,
        message: "External control adapter preflight passed.",
        evidence: baseEvidence,
        adapterPayload
      };
    }
    return {
      status: "blocked",
      mode,
      message: "External control adapter is not configured in this build.",
      evidence: baseEvidence
    };
  }

  return {
    status: "allowed",
    mode,
    message: safety.status === "pass" ? "Dry-run gateway allowed simulated control execution." : "Dry-run gateway allowed execution with documented safety gaps.",
    evidence: baseEvidence
  };
}

async function fetchExternalAdapter(
  endpoint: string,
  payload: ExternalControlAdapterPayload,
  secret: string,
  timeoutMs: number
): Promise<ExternalControlAdapterReceipt> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  const headers = { ...buildExternalControlAdapterHeaders(payload, secret) };
  try {
    const response = await fetch(endpoint, {
      method: "POST",
      headers,
      body: JSON.stringify(payload),
      signal: controller.signal
    });
    const body = (await response.json().catch(() => ({}))) as Partial<ExternalControlAdapterReceipt> & { error?: string };
    return {
      adapterRequestId: body.adapterRequestId ?? payload.requestId,
      accepted: response.ok && body.accepted !== false,
      status: response.ok && body.accepted !== false ? (body.status ?? "accepted") : (body.status ?? "rejected"),
      message: body.message ?? body.error ?? response.statusText,
      receivedAt: body.receivedAt ?? new Date().toISOString(),
      rackPowerAfterKw: body.rackPowerAfterKw,
      assetLoadAfterKw: body.assetLoadAfterKw,
      rollbackTriggered: body.rollbackTriggered
    };
  } catch (error) {
    const isAbort = error instanceof Error && error.name === "AbortError";
    return {
      adapterRequestId: payload.requestId,
      accepted: false,
      status: isAbort ? "timeout" : "failed",
      message: isAbort ? `External control adapter timed out after ${timeoutMs}ms.` : error instanceof Error ? error.message : "External control adapter failed.",
      receivedAt: new Date().toISOString(),
      rollbackTriggered: true
    };
  } finally {
    clearTimeout(timeout);
  }
}

export async function executeExternalControlAdapter(
  request: ControlGatewayRequest,
  state: ControlGatewayState,
  options: ExternalControlAdapterOptions = {}
): Promise<ControlGatewayResult> {
  const endpoint = options.endpoint?.trim() || adapterEndpoint();
  const secret = options.secret?.trim() || adapterSecret();
  const externalAdapterConfigured = Boolean(options.handler || endpoint);
  const preflight = preflightControlExecution(
    { ...request, mode: "external-adapter" },
    state,
    { externalAdapterConfigured }
  );
  if (preflight.status === "blocked") return preflight;
  if (!secret) {
    return {
      status: "blocked",
      mode: "external-adapter",
      message: "External control adapter signature secret is not configured.",
      evidence: {
        ...preflight.evidence,
        adapterStatus: "rejected",
        adapterMessage: "Missing CONTROL_ADAPTER_SECRET.",
        rollbackTriggered: true
      },
      adapterPayload: preflight.adapterPayload
    };
  }

  const adapterPayload = preflight.adapterPayload ?? buildExternalControlAdapterPayload(request, options.now ?? request.now ?? new Date());
  const timeoutMs = Math.max(500, options.timeoutMs ?? controlAdapterTimeoutMs());
  const receipt = options.handler
    ? await options.handler(adapterPayload)
    : await fetchExternalAdapter(endpoint, adapterPayload, secret, timeoutMs);
  const rack = findTargetRack(state, request.recommendation.targetAssetId);
  const asset = state.assets.find((item) => item.id === request.recommendation.targetAssetId);

  if (!receipt.accepted || receipt.status !== "accepted") {
    return {
      status: "blocked",
      mode: "external-adapter",
      message: receipt.message,
      evidence: {
        ...preflight.evidence,
        adapterRequestId: receipt.adapterRequestId,
        adapterStatus: receipt.status,
        adapterMessage: receipt.message,
        rollbackTriggered: receipt.rollbackTriggered ?? true
      },
      adapterPayload,
      adapterReceipt: receipt
    };
  }

  if (rack && receipt.rackPowerAfterKw !== undefined) rack.powerKw = receipt.rackPowerAfterKw;
  if (asset && receipt.assetLoadAfterKw !== undefined) asset.loadKw = receipt.assetLoadAfterKw;
  request.recommendation.status = "executed";
  request.recommendation.executedAt = (options.now ?? request.now ?? new Date()).toISOString();
  request.recommendation.executionResult = `外部控制 Adapter 回执成功：${receipt.message}`;

  return {
    status: "allowed",
    mode: "external-adapter",
    message: request.recommendation.executionResult,
    evidence: {
      ...preflight.evidence,
      recommendationStatus: request.recommendation.status,
      rackPowerAfterKw: rack?.powerKw,
      assetLoadAfterKw: asset?.loadKw,
      adapterRequestId: receipt.adapterRequestId,
      adapterStatus: receipt.status,
      adapterMessage: receipt.message,
      rollbackTriggered: receipt.rollbackTriggered ?? false
    },
    adapterPayload,
    adapterReceipt: receipt
  };
}

export async function checkExternalControlAdapterHealth(options: ExternalControlAdapterOptions = {}): Promise<ExternalControlAdapterHealthReport> {
  const endpoint = options.endpoint?.trim() || adapterEndpoint();
  const secret = options.secret?.trim() || adapterSecret();
  const configured = Boolean(options.handler || endpoint);
  const checkedAt = (options.now ?? new Date()).toISOString();

  if (!configured) {
    return {
      configured: false,
      authenticated: false,
      status: "blocked",
      message: "External control adapter endpoint is not configured.",
      checkedAt
    };
  }
  if (!secret) {
    return {
      configured: true,
      authenticated: false,
      status: "blocked",
      message: "External control adapter signature secret is not configured.",
      checkedAt
    };
  }

  const healthPayload = buildExternalControlAdapterPayload(
    {
      recommendation: {
        id: "adapter-healthcheck",
        title: "External Adapter Health Check",
        domain: "BMS",
        riskLevel: "P3",
        status: "approved",
        targetAssetId: "adapter-healthcheck",
        impactScope: "Health check only.",
        recommendation: "Verify external adapter reachability.",
        rollbackPlan: "No-op health check.",
        createdAt: checkedAt
      },
      role: "manager",
      actor: "system-health",
      ticketId: "TKT-HEALTHCHECK-001",
      secondApprover: "system-health-reviewer",
      now: options.now
    },
    options.now ?? new Date()
  );

  const receipt = options.handler
    ? await options.handler(healthPayload)
    : await fetchExternalAdapter(endpoint, healthPayload, secret, Math.max(500, options.timeoutMs ?? controlAdapterTimeoutMs()));
  return {
    configured: true,
    authenticated: true,
    status: receipt.accepted && receipt.status === "accepted" ? "ready" : receipt.status === "timeout" ? "timeout" : "failed",
    message: receipt.message,
    checkedAt
  };
}

export function executeControlDryRun(request: ControlGatewayRequest, state: ControlGatewayState): ControlGatewayResult {
  const preflight = preflightControlExecution({ ...request, mode: request.mode ?? "dry-run" }, state);
  if (preflight.status === "blocked") return preflight;

  const rack = findTargetRack(state, request.recommendation.targetAssetId);
  const asset = state.assets.find((item) => item.id === request.recommendation.targetAssetId);
  const rackPowerBeforeKw = rack?.powerKw;
  const assetLoadBeforeKw = asset?.loadKw;

  if (rack) rack.powerKw = Math.max(0, Number((rack.powerKw - 18).toFixed(1)));
  if (asset?.loadKw) asset.loadKw = Math.max(0, Number((asset.loadKw - 18).toFixed(1)));

  request.recommendation.status = "executed";
  request.recommendation.executedAt = (request.now ?? new Date()).toISOString();
  request.recommendation.executionResult = "dry-run 控制网关执行完成：已记录负载降载/液冷恢复动作，未连接真实 BMS/DCIM 控制接口。";

  return {
    status: "allowed",
    mode: "dry-run",
    message: request.recommendation.executionResult,
    evidence: {
      role: request.role,
      actor: request.actor,
      recommendationStatus: request.recommendation.status,
      targetAssetId: request.recommendation.targetAssetId,
      rackId: rack?.id,
      rackPowerBeforeKw,
      rackPowerAfterKw: rack?.powerKw,
      assetLoadBeforeKw,
      assetLoadAfterKw: asset?.loadKw,
      ticketId: preflight.evidence.ticketId,
      secondApprover: preflight.evidence.secondApprover,
      safetyStatus: preflight.evidence.safetyStatus,
      safetyFindings: preflight.evidence.safetyFindings,
      rollbackPlan: request.recommendation.rollbackPlan
    }
  };
}
