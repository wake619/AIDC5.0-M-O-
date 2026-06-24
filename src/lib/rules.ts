import { getState } from "./store";
import type { AlarmEvent, CapacitySnapshot, ControlRecommendation, Domain, SensorPoint } from "./types";

export function latestPointValue(pointId: string) {
  const samples = getState().telemetry.filter((sample) => sample.pointId === pointId);
  return samples.sort((a, b) => b.timestamp.localeCompare(a.timestamp))[0]?.value;
}

function inferDomain(point: SensorPoint): Domain {
  if (point.name.includes("功率") || point.name.includes("UPS")) return "PWR";
  if (point.name.includes("CDU") || point.name.includes("流量") || point.name.includes("压差")) return "LC";
  if (point.name.includes("漏液")) return "BMS";
  return "BMS";
}

export function evaluatePoint(point: SensorPoint): AlarmEvent | null {
  const value = latestPointValue(point.id);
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
    createdAt: new Date().toISOString(),
    description: `${point.name} 当前值 ${value}${point.unit}，阈值 ${threshold}${point.unit}。`,
    suggestedAction: domain === "LC" ? "检查CDU泵组、阀位、过滤器压差和漏液联动边界。" : "复核容量台账、负载调度和保护整定边界。"
  };
}

export function generateCapacityRisks(): CapacitySnapshot[] {
  const state = getState();
  const rackRisks = state.racks.map((rack) => ({
    id: `cap-rack-${rack.id}`,
    domain: "PWR" as const,
    name: `${rack.name} 单柜功率`,
    used: rack.powerKw,
    total: rack.designPowerKw,
    unit: "kW",
    severity: rack.powerKw > rack.designPowerKw ? "P0" as const : rack.powerKw / rack.designPowerKw > 0.9 ? "P1" as const : "P2" as const,
    evidence: rack.powerKw > rack.designPowerKw ? "单柜功率超过设计边界，需要控制建议与容量复核。" : "容量处于可控区间。"
  }));
  return [...state.capacities, ...rackRisks].filter(
    (item, index, array) => array.findIndex((other) => other.id === item.id) === index
  );
}

export function buildRecommendationFromAlarm(alarmId?: string): ControlRecommendation {
  const state = getState();
  const alarm = alarmId ? state.alarms.find((item) => item.id === alarmId) : state.alarms.find((item) => item.status === "active");
  const targetAssetId = alarm?.assetId ?? "rack-a-01-server";
  const isLiquidCooling = alarm?.domain === "LC" || alarm?.domain === "BMS";

  return {
    id: `rec-${Date.now().toString(36)}`,
    title: isLiquidCooling ? "执行CDU流量恢复与漏液边界核查建议" : "执行GPU高密机柜负载降载建议",
    domain: alarm?.domain ?? "PWR",
    riskLevel: alarm?.level === "S1" ? "P0" : "P1",
    status: "draft",
    targetAssetId,
    impactScope: isLiquidCooling
      ? "影响 A1 液冷环路与 GPU-RACK-A01/A02/A03，需避免误停扩大影响。"
      : "影响 GPU-RACK-A01，预计降低 15-20kW 负载以回到设计边界内。",
    recommendation: isLiquidCooling
      ? "先提升备用泵频率并派单现场核查漏液点；若流量未恢复，再进入人工确认关断流程。"
      : "暂停A01新增训练任务，迁移低优先级任务到A02/A03，目标功率降至244kW以下。",
    rollbackPlan: isLiquidCooling
      ? "若业务温度继续升高，回退自动策略，切换人工值守并按SLA协调业务降载。"
      : "若SLA受影响，恢复任务调度并提升CDU-A泵组频率，保持人工巡检。",
    createdAt: new Date().toISOString()
  };
}
