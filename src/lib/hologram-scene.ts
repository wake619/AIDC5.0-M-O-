import { buildInfrastructureTopology } from "./infrastructure-topology.ts";
import type { DashboardOverview, Domain, Severity } from "./types";

export type HologramMode = "overview" | "thermal" | "power";
export type HologramRiskState = "normal" | "warning" | "critical";

export interface HologramRack {
  id: string;
  label: string;
  module: string;
  x: number;
  z: number;
  height: number;
  loadKw: number;
  designKw: number;
  risk: HologramRiskState;
  alarmCount: number;
  liquidCooling: boolean;
}

export interface HologramLink {
  id: string;
  label: string;
  kind: "power" | "cooling" | "fabric" | "telemetry";
  from: [number, number, number];
  to: [number, number, number];
  status: HologramRiskState;
}

export interface HologramHotspot {
  id: string;
  label: string;
  severity: Severity;
  x: number;
  z: number;
  description: string;
}

export interface HologramDeviceNode {
  id: string;
  label: string;
  zh: string;
  layer: "power" | "cooling" | "fabric" | "control";
  domains: Domain[];
  role: string;
  x: number;
  z: number;
  status: HologramRiskState;
  linkedAlarmIds: string[];
  evidence: string;
}

export interface HologramSceneModel {
  summary: {
    siteName: string;
    capacityMw: number;
    itLoadMw: number;
    pue: number;
    activeAlarms: number;
    p0Risks: number;
    openWorkOrders: number;
    pendingRecommendations: number;
    computeModules: number;
    criticalModules: number;
  };
  racks: HologramRack[];
  links: HologramLink[];
  hotspots: HologramHotspot[];
  deviceNodes: HologramDeviceNode[];
  labels: Array<{
    id: string;
    label: string;
    zh: string;
    x: number;
    z: number;
  }>;
}

function riskFromRack(loadKw: number, designKw: number, alarmCount: number): HologramRiskState {
  if (alarmCount > 0 || loadKw > designKw) return "critical";
  if (loadKw / Math.max(1, designKw) >= 0.9) return "warning";
  return "normal";
}

export function buildHologramSceneModel(overview: DashboardOverview): HologramSceneModel {
  const activeAlarms = overview.alarms.filter((alarm) => alarm.status === "active");
  const p0Risks = overview.capacities.filter((capacity) => capacity.severity === "P0");
  const topology = buildInfrastructureTopology(overview);
  const alarmsByDomain = (domain: string) => activeAlarms.filter((alarm) => alarm.domain === domain).map((alarm) => alarm.id);
  const highestCapacityByDomain = (domain: string) =>
    overview.capacities
      .filter((capacity) => capacity.domain === domain)
      .sort((a, b) => severityRank(b.severity) - severityRank(a.severity))[0];

  const racks = topology.modules.map((module) => {
    const alarmCount = activeAlarms.filter((alarm) => {
      const haystack = `${alarm.assetId} ${alarm.title}`.toLowerCase();
      const moduleCode = module.id.replace("module-", "").replace("-", "");
      return haystack.replaceAll("-", "").includes(moduleCode);
    }).length;
    return {
      id: module.id,
      label: module.name,
      module: `${module.zh} · ${module.capacityMw}MW`,
      x: module.x,
      z: module.z,
      height: 0.9 + module.loadMw / Math.max(1, module.capacityMw),
      loadKw: Math.round(module.loadMw * 1000),
      designKw: Math.round(module.capacityMw * 1000),
      risk: riskFromRack(module.loadMw, module.capacityMw, alarmCount),
      alarmCount,
      liquidCooling: true
    };
  });

  const links: HologramLink[] = topology.links.map((link) => ({
    id: link.id,
    label: `${link.label} / ${link.zh}`,
    kind: link.layer === "cooling" ? "cooling" : link.layer === "network" ? "fabric" : link.layer === "control" ? "telemetry" : "power",
    from: link.from,
    to: link.to,
    status: link.risk
  }));

  const hotspots = activeAlarms.map((alarm, index) => {
    const rack = racks[index % Math.max(1, racks.length)];
    return {
      id: alarm.id,
      label: alarm.title,
      severity: alarm.level === "S1" ? "P0" as const : "P1" as const,
      x: rack?.x ?? 0,
      z: rack?.z ?? 0,
      description: alarm.description
    };
  });

  const powerRisk = topology.links.find((link) => link.id === "power-backbone-125mw")?.risk ?? "normal";
  const coolingRisk = topology.links.find((link) => link.id === "liquid-cooling-loop")?.risk ?? "normal";
  const fabricRisk = topology.links.find((link) => link.id === "nvlink-fabric-spine")?.risk ?? "normal";
  const controlRisk = topology.links.find((link) => link.id === "mission-control-uplink")?.risk ?? "normal";
  const deviceNodes: HologramDeviceNode[] = [
    {
      id: "ups-yard-a",
      label: "UPS + MV Switchgear",
      zh: "UPS 与中压配电",
      layer: "power",
      domains: ["PWR"],
      role: "125MW power intake and redundancy guard",
      x: -4.35,
      z: -2.75,
      status: powerRisk,
      linkedAlarmIds: alarmsByDomain("PWR"),
      evidence: highestCapacityByDomain("PWR")?.evidence ?? "No active power capacity exception."
    },
    {
      id: "cdu-yard-a",
      label: "CDU Liquid Loop",
      zh: "CDU 液冷环路",
      layer: "cooling",
      domains: ["LC", "COOLING"],
      role: "Direct liquid cooling supply and return supervision",
      x: -4.35,
      z: 2.75,
      status: coolingRisk,
      linkedAlarmIds: [...alarmsByDomain("LC"), ...alarmsByDomain("COOLING")],
      evidence: highestCapacityByDomain("LC")?.evidence ?? highestCapacityByDomain("COOLING")?.evidence ?? "Cooling loop is within internal trial bounds."
    },
    {
      id: "fabric-spine-a",
      label: "Rack Fabric Spine",
      zh: "机柜级高速互联",
      layer: "fabric",
      domains: ["BMS"],
      role: "Rack-scale fabric and telemetry convergence",
      x: 2.85,
      z: 0,
      status: fabricRisk,
      linkedAlarmIds: alarmsByDomain("BMS"),
      evidence: highestCapacityByDomain("BMS")?.evidence ?? "Fabric and BMS telemetry are available."
    },
    {
      id: "mission-control-a",
      label: "Mission Control",
      zh: "运维控制中心",
      layer: "control",
      domains: ["PWR", "LC", "COOLING", "BMS"],
      role: "Approval, work order and audit command loop",
      x: 1.55,
      z: -2.6,
      status: controlRisk,
      linkedAlarmIds: activeAlarms.map((alarm) => alarm.id),
      evidence: `${overview.workOrders.filter((order) => order.status !== "closed").length} open tickets, ${overview.recommendations.filter((item) => item.status !== "executed").length} non-executed control plans.`
    }
  ];

  return {
    summary: {
      siteName: overview.site.name,
      capacityMw: overview.site.itCapacityMw,
      itLoadMw: overview.metrics.itLoadMw,
      pue: overview.metrics.pue,
      activeAlarms: activeAlarms.length,
      p0Risks: p0Risks.length,
      openWorkOrders: overview.metrics.openWorkOrders,
      pendingRecommendations: overview.metrics.pendingRecommendations,
      computeModules: topology.summary.computeModules,
      criticalModules: topology.summary.criticalModules
    },
    racks,
    links,
    hotspots,
    deviceNodes,
    labels: [
      { id: "power", label: "Power", zh: "供电", x: -4.35, z: -2.75 },
      { id: "cooling", label: "Liquid Cooling", zh: "液冷", x: -4.35, z: 2.75 },
      { id: "fabric", label: "NVLink Fabric", zh: "高速互联", x: 2.3, z: 0 },
      { id: "compute", label: "Compute Racks", zh: "算力机柜", x: -1.4, z: -0.2 },
      { id: "mission-control", label: "Mission Control", zh: "运维控制", x: 1.55, z: -2.6 }
    ]
  };
}

function severityRank(severity: Severity) {
  return severity === "P0" ? 4 : severity === "P1" ? 3 : severity === "P2" ? 2 : 1;
}
