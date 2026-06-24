import {
  seedAlarms,
  seedAssets,
  seedCapacities,
  seedPoints,
  seedProblemCases,
  seedRacks,
  seedRecommendations,
  seedRooms,
  seedSite,
  seedTelemetry,
  seedWorkOrders
} from "./seed.ts";
import { canManageControl } from "./control-policy.ts";
import { syncOperationalState, type DashboardSyncSummary } from "./dashboard-sync.ts";
import { buildInfrastructureTopology, type InfrastructureTopology } from "./infrastructure-topology.ts";
import { getPersistenceRuntimeStatus, stateFilePath } from "./persistence-runtime.ts";
import { loadStateSnapshotFile, saveStateSnapshotFile } from "./state-snapshot.ts";
import { resolveApiRequestContext, type ApiRequestContext } from "./api-security.ts";
import type {
  AlarmEvent,
  Asset,
  AuditLog,
  CapacitySnapshot,
  ControlRecommendation,
  DashboardOverview,
  ProblemCase,
  Rack,
  Report,
  Room,
  SensorPoint,
  Site,
  TelemetrySample,
  UserRole,
  WorkOrder
} from "./types";

export interface OpsState {
  site: Site;
  rooms: Room[];
  racks: Rack[];
  assets: Asset[];
  points: SensorPoint[];
  telemetry: TelemetrySample[];
  alarms: AlarmEvent[];
  capacities: CapacitySnapshot[];
  workOrders: WorkOrder[];
  problemCases: ProblemCase[];
  recommendations: ControlRecommendation[];
  reports: Report[];
  auditLogs: AuditLog[];
}

const globalState = globalThis as unknown as {
  __aidcOpsState?: OpsState;
  __aidcOpsStatePersistenceError?: string;
};

function initialState(): OpsState {
  return {
    site: seedSite,
    rooms: [...seedRooms],
    racks: [...seedRacks],
    assets: [...seedAssets],
    points: [...seedPoints],
    telemetry: [...seedTelemetry],
    alarms: [...seedAlarms],
    capacities: [...seedCapacities],
    workOrders: [...seedWorkOrders],
    problemCases: [...seedProblemCases],
    recommendations: [...seedRecommendations],
    reports: [],
    auditLogs: []
  };
}

export function getState(): OpsState {
  if (!globalState.__aidcOpsState) {
    globalState.__aidcOpsState = loadPersistedState() ?? initialState();
  }
  return globalState.__aidcOpsState;
}

function loadPersistedState() {
  const path = stateFilePath();
  if (!path) return null;
  try {
    return loadStateSnapshotFile(path);
  } catch (error) {
    globalState.__aidcOpsStatePersistenceError = error instanceof Error ? error.message : String(error);
    return null;
  }
}

export function persistState(reason: string) {
  const path = stateFilePath();
  if (!path) return { enabled: false, ok: true, path: null, error: null };
  try {
    saveStateSnapshotFile(path, getState(), reason);
    globalState.__aidcOpsStatePersistenceError = undefined;
    return { enabled: true, ok: true, path, error: null };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    globalState.__aidcOpsStatePersistenceError = message;
    return { enabled: true, ok: false, path, error: message };
  }
}

export function getPersistenceStatus() {
  return getPersistenceRuntimeStatus(globalState.__aidcOpsStatePersistenceError ?? null);
}

export function createId(prefix: string) {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

export function nowIso() {
  return new Date().toISOString();
}

export function audit(actor: string, role: UserRole, action: string, targetId: string, detail: Record<string, unknown>) {
  const logs = getState().auditLogs;
  logs.unshift({
    id: createId("audit"),
    actor,
    role,
    action,
    targetId,
    detail,
    createdAt: nowIso()
  });

  if (logs.length > 200) logs.length = 200;
  persistState(action);
}

export function auditFromContext(context: ApiRequestContext, action: string, targetId: string, detail: Record<string, unknown> = {}) {
  audit(context.actor, context.role, action, targetId, {
    ...detail,
    requestId: context.requestId,
    tenantId: context.tenantId,
    tokenId: context.tokenId,
    authMode: context.authMode,
    ...(context.sourceIp ? { sourceIp: context.sourceIp } : {})
  });
}

function buildDashboardOverview(state: OpsState): DashboardOverview {
  const activeAlarms = state.alarms.filter((alarm) => alarm.status === "active");
  const itLoadMw = state.racks.reduce((sum, rack) => sum + rack.powerKw, 0) / 1000;
  const facilitiesKw = state.assets
    .filter((asset) => asset.type === "CDU" || asset.type === "CHILLER" || asset.type === "UPS")
    .reduce((sum, asset) => sum + (asset.loadKw ?? 0), 0);
  const pue = Number(((itLoadMw * 1000 + facilitiesKw * 0.08) / (itLoadMw * 1000)).toFixed(2));

  return {
    site: state.site,
    metrics: {
      pue,
      itLoadMw: Number(itLoadMw.toFixed(2)),
      activeAlarms: activeAlarms.length,
      openWorkOrders: state.workOrders.filter((order) => order.status !== "closed").length,
      p0Risks: state.capacities.filter((capacity) => capacity.severity === "P0").length,
      pendingRecommendations: state.recommendations.filter((recommendation) => recommendation.status === "draft").length
    },
    inventory: {
      dataCenters: 1,
      rooms: state.rooms.length,
      racks: state.racks.length,
      assets: state.assets.length,
      points: state.points.length
    },
    capacities: state.capacities,
    alarms: state.alarms,
    workOrders: state.workOrders,
    recommendations: state.recommendations,
    problemCases: state.problemCases
  };
}

export function getDashboardOverview(): DashboardOverview {
  const state = getState();
  const summary = syncOperationalState(state);
  if (summary.addedAlarms > 0 || summary.updatedAlarms > 0 || summary.addedCapacityRisks > 0 || summary.updatedCapacityRisks > 0) {
    persistState("dashboard.overview.sync");
  }
  return buildDashboardOverview(state);
}

export function getDashboardSnapshot(): DashboardOverview {
  return buildDashboardOverview(getState());
}

export function getPublicDashboardOverview(): DashboardOverview {
  return {
    site: {
      id: "secure-gateway",
      name: "AIDC 安全访问门户",
      location: "Protected Environment",
      pueTarget: 0,
      itCapacityMw: 0
    },
    metrics: {
      pue: 0,
      itLoadMw: 0,
      activeAlarms: 0,
      openWorkOrders: 0,
      p0Risks: 0,
      pendingRecommendations: 0
    },
    inventory: {
      dataCenters: 0,
      rooms: 0,
      racks: 0,
      assets: 0,
      points: 0
    },
    capacities: [],
    alarms: [],
    workOrders: [],
    recommendations: [],
    problemCases: []
  };
}

export function readDashboardData(): { summary: DashboardSyncSummary; overview: DashboardOverview } {
  return {
    summary: {
      generatedAt: nowIso(),
      generatedAlarms: 0,
      addedAlarms: 0,
      updatedAlarms: 0,
      generatedCapacityRisks: 0,
      addedCapacityRisks: 0,
      updatedCapacityRisks: 0
    },
    overview: getDashboardSnapshot()
  };
}

export function syncDashboardData(): { summary: DashboardSyncSummary; overview: DashboardOverview } {
  const state = getState();
  const summary = syncOperationalState(state);
  if (summary.addedAlarms > 0 || summary.updatedAlarms > 0 || summary.addedCapacityRisks > 0 || summary.updatedCapacityRisks > 0) {
    persistState("dashboard.sync");
  }
  return { summary, overview: buildDashboardOverview(state) };
}

export function getInfrastructureTopology(): InfrastructureTopology {
  return buildInfrastructureTopology(getDashboardOverview());
}

export function roleFromRequest(request: Request): UserRole {
  return resolveApiRequestContext(request).role;
}

export function actorFromRequest(request: Request) {
  return resolveApiRequestContext(request).actor;
}

export function canApprove(role: UserRole) {
  return canManageControl(role);
}
