import type { AlarmEvent, CapacitySnapshot, Domain, Rack, SensorPoint, TelemetrySample } from "./types";

export interface SyncableDashboardState {
  racks: Rack[];
  points: SensorPoint[];
  telemetry: TelemetrySample[];
  alarms: AlarmEvent[];
  capacities: CapacitySnapshot[];
}

export interface DashboardSyncSummary {
  generatedAt: string;
  generatedAlarms: number;
  addedAlarms: number;
  updatedAlarms: number;
  generatedCapacityRisks: number;
  addedCapacityRisks: number;
  updatedCapacityRisks: number;
}

function inferDomain(point: SensorPoint): Domain {
  if (point.name.includes("功率") || point.name.includes("UPS")) return "PWR";
  if (point.name.includes("CDU") || point.name.includes("流量") || point.name.includes("压差")) return "LC";
  if (point.name.includes("漏液")) return "BMS";
  return "BMS";
}

function latestPointValue(pointId: string, telemetry: TelemetrySample[]) {
  return telemetry
    .filter((sample) => sample.pointId === pointId)
    .sort((a, b) => b.timestamp.localeCompare(a.timestamp))[0]?.value;
}

function evaluatePoint(point: SensorPoint, telemetry: TelemetrySample[], generatedAt: string): AlarmEvent | null {
  const value = latestPointValue(point.id, telemetry);
  if (value === undefined) return null;

  const highCritical = point.thresholds.critical !== undefined && value >= point.thresholds.critical;
  const highWarning = point.thresholds.warning !== undefined && value >= point.thresholds.warning;
  const lowCritical = point.thresholds.lowCritical !== undefined && value <= point.thresholds.lowCritical;
  const lowWarning = point.thresholds.lowWarning !== undefined && value <= point.thresholds.lowWarning;
  if (!highCritical && !highWarning && !lowCritical && !lowWarning) return null;

  const level = highCritical || lowCritical ? "S1" : "S2";
  const domain = inferDomain(point);
  const direction = highCritical || highWarning ? "超过" : "低于";
  const threshold = highCritical
    ? point.thresholds.critical
    : highWarning
      ? point.thresholds.warning
      : lowCritical
        ? point.thresholds.lowCritical
        : point.thresholds.lowWarning;

  return {
    id: `rule-${point.id}`,
    pointId: point.id,
    assetId: point.assetId,
    title: `${point.name}${direction}阈值`,
    level,
    domain,
    status: "active",
    createdAt: generatedAt,
    description: `${point.name} 当前值 ${value}${point.unit}，阈值 ${threshold}${point.unit}。`,
    suggestedAction: domain === "LC" ? "检查CDU泵组、阀位、过滤器压差和漏液联动边界。" : "复核容量台账、负载调度和保护整定边界。"
  };
}

function buildRackCapacityRisk(rack: Rack): CapacitySnapshot {
  const utilization = rack.powerKw / Math.max(1, rack.designPowerKw);
  return {
    id: `cap-rack-${rack.id}`,
    domain: "PWR",
    name: `${rack.name} 单柜功率`,
    used: rack.powerKw,
    total: rack.designPowerKw,
    unit: "kW",
    severity: rack.powerKw > rack.designPowerKw ? "P0" : utilization > 0.9 ? "P1" : "P2",
    evidence: rack.powerKw > rack.designPowerKw ? "单柜功率超过设计边界，需要控制建议与容量复核。" : "容量处于可控区间。"
  };
}

export function syncOperationalState(state: SyncableDashboardState, now = new Date()): DashboardSyncSummary {
  const generatedAt = now.toISOString();
  const generatedAlarms = state.points
    .map((point) => evaluatePoint(point, state.telemetry, generatedAt))
    .filter((alarm): alarm is AlarmEvent => alarm !== null);

  let addedAlarms = 0;
  let updatedAlarms = 0;
  for (const alarm of generatedAlarms) {
    const existing = state.alarms.find((item) => item.id === alarm.id || item.pointId === alarm.pointId && item.status === "active");
    if (!existing) {
      state.alarms.unshift(alarm);
      addedAlarms += 1;
      continue;
    }

    if (existing.status === "active") {
      existing.level = alarm.level;
      existing.domain = alarm.domain;
      existing.title = alarm.title;
      existing.description = alarm.description;
      existing.suggestedAction = alarm.suggestedAction;
      updatedAlarms += 1;
    }
  }

  const generatedCapacityRisks = state.racks.map(buildRackCapacityRisk);
  let addedCapacityRisks = 0;
  let updatedCapacityRisks = 0;
  for (const risk of generatedCapacityRisks) {
    const existing = state.capacities.find((item) => item.id === risk.id);
    if (!existing) {
      state.capacities.push(risk);
      addedCapacityRisks += 1;
      continue;
    }
    Object.assign(existing, risk);
    updatedCapacityRisks += 1;
  }

  return {
    generatedAt,
    generatedAlarms: generatedAlarms.length,
    addedAlarms,
    updatedAlarms,
    generatedCapacityRisks: generatedCapacityRisks.length,
    addedCapacityRisks,
    updatedCapacityRisks
  };
}
