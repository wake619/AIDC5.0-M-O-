import { parseCsv } from "../src/lib/importers.ts";
import { normalizeImportedPoints, normalizeImportedRacks } from "../src/lib/import-normalizers.ts";
import { buildHologramSceneModel } from "../src/lib/hologram-scene.ts";
import { syncOperationalState, type SyncableDashboardState } from "../src/lib/dashboard-sync.ts";
import type { ControlRecommendation, DashboardOverview, ProblemCase, Site, TelemetrySample, WorkOrder } from "../src/lib/types.ts";

interface DataSyncStep {
  id: string;
  label: string;
  ok: boolean;
  evidence: string;
}

const steps: DataSyncStep[] = [];

function step(id: string, label: string, ok: boolean, evidence: string) {
  steps.push({ id, label, ok, evidence });
}

function deterministicId(prefix: string) {
  return `${prefix}-sync-generated`;
}

function buildOverview(state: SyncableDashboardState): DashboardOverview {
  const site: Site = {
    id: "site-125mw",
    name: "AIDC 125MW 高密智算园区",
    location: "East China Region",
    pueTarget: 1.15,
    itCapacityMw: 125
  };
  const workOrders: WorkOrder[] = [];
  const recommendations: ControlRecommendation[] = [];
  const problemCases: ProblemCase[] = [];
  const activeAlarms = state.alarms.filter((alarm) => alarm.status === "active");
  const itLoadMw = Number((state.racks.reduce((sum, rack) => sum + rack.powerKw, 0) / 1000).toFixed(2));

  return {
    site,
    metrics: {
      pue: 1.16,
      itLoadMw,
      activeAlarms: activeAlarms.length,
      openWorkOrders: workOrders.filter((order) => order.status !== "closed").length,
      p0Risks: state.capacities.filter((capacity) => capacity.severity === "P0").length,
      pendingRecommendations: recommendations.filter((recommendation) => recommendation.status === "draft").length
    },
    inventory: {
      dataCenters: 1,
      rooms: 1,
      racks: state.racks.length,
      assets: state.racks.length,
      points: state.telemetry.length
    },
    capacities: state.capacities,
    alarms: state.alarms,
    workOrders,
    recommendations,
    problemCases
  };
}

export function runDataSyncVerification() {
  const state: SyncableDashboardState = {
    racks: [],
    points: [],
    telemetry: [],
    alarms: [],
    capacities: []
  };
  const rackRows = parseCsv(
    [
      "id,roomId,name,powerKw,designPowerKw,weightKg,liquidCooling,networkPortsUsed,networkPortsTotal",
      "rack-import-z99,room-a1,GPU-RACK-Z99,312,250,1960,true,94,96"
    ].join("\n")
  );
  const pointRows = parseCsv(
    [
      "id,assetId,name,unit,address,warning,critical,sampleIntervalSec",
      "pt-import-z99-power,pdu-import-z99,GPU-RACK-Z99 单柜功率,kW,PDU-Z99.40001,240,250,30"
    ].join("\n")
  );

  const importedRacks = normalizeImportedRacks(rackRows, deterministicId);
  const importedPoints = normalizeImportedPoints(pointRows, deterministicId);
  state.racks.unshift(...importedRacks);
  state.points.unshift(...importedPoints);

  const sample: TelemetrySample = {
    id: "ts-import-z99-latest",
    pointId: "pt-import-z99-power",
    timestamp: "2026-06-01T02:30:00.000Z",
    value: 312
  };
  state.telemetry.unshift(sample);

  step("import-rack", "导入高密机柜", importedRacks.length === 1 && importedRacks[0].powerKw === 312, importedRacks[0]?.name ?? "");
  step("import-point", "导入功率点表", importedPoints.length === 1 && importedPoints[0].thresholds.critical === 250, importedPoints[0]?.name ?? "");

  const summary = syncOperationalState(state, new Date("2026-06-01T02:31:00.000Z"));
  const overview = buildOverview(state);
  const importedCapacity = overview.capacities.find((item) => item.id === "cap-rack-rack-import-z99");
  const importedAlarm = overview.alarms.find((item) => item.id === "rule-pt-import-z99-power");
  const hologram = buildHologramSceneModel(overview);

  step("sync-summary", "同步生成统计", summary.generatedAlarms >= 1 && summary.generatedCapacityRisks >= 1, `alarms=${summary.generatedAlarms}, capacities=${summary.generatedCapacityRisks}`);
  step("capacity-risk", "容量风险进入总览", importedCapacity?.severity === "P0", importedCapacity ? `${importedCapacity.name} ${importedCapacity.used}/${importedCapacity.total}${importedCapacity.unit}` : "missing");
  step("rule-alarm", "规则告警进入总览", importedAlarm?.level === "S1", importedAlarm ? `${importedAlarm.title} ${importedAlarm.level}` : "missing");
  step("overview-metrics", "总览指标同步", overview.metrics.p0Risks >= 1 && overview.metrics.activeAlarms >= 1, `active=${overview.metrics.activeAlarms}, p0=${overview.metrics.p0Risks}`);
  step("hologram-model", "3D仿真消费同步数据", hologram.summary.capacityMw === 125 && hologram.summary.p0Risks === overview.metrics.p0Risks, `capacity=${hologram.summary.capacityMw}MW, p0=${hologram.summary.p0Risks}`);

  return {
    ok: steps.every((item) => item.ok),
    generatedAt: new Date().toISOString(),
    importedRackId: importedRacks[0]?.id,
    importedPointId: importedPoints[0]?.id,
    summary,
    overviewMetrics: overview.metrics,
    steps
  };
}

const result = runDataSyncVerification();
console.log(JSON.stringify(result, null, 2));
if (!result.ok) process.exit(1);
