import type { DashboardOverview, Domain, Severity } from "./types";

export type InfrastructureLayer = "compute" | "power" | "cooling" | "network" | "control";
export type InfrastructureRisk = "normal" | "warning" | "critical";

export interface InfrastructureModule {
  id: string;
  name: string;
  zh: string;
  layer: InfrastructureLayer;
  capacityMw: number;
  loadMw: number;
  x: number;
  z: number;
  risk: InfrastructureRisk;
  evidence: string;
}

export interface InfrastructureLink {
  id: string;
  label: string;
  zh: string;
  layer: Exclude<InfrastructureLayer, "compute">;
  from: [number, number, number];
  to: [number, number, number];
  risk: InfrastructureRisk;
}

export interface InfrastructureTopology {
  siteName: string;
  totalCapacityMw: number;
  modules: InfrastructureModule[];
  links: InfrastructureLink[];
  summary: {
    computeModules: number;
    averageModuleLoadMw: number;
    criticalModules: number;
    warningModules: number;
  };
}

function riskFromSeverity(severity?: Severity): InfrastructureRisk {
  if (severity === "P0") return "critical";
  if (severity === "P1") return "warning";
  return "normal";
}

function domainRisk(overview: DashboardOverview, domain: Domain): InfrastructureRisk {
  const highest = overview.capacities
    .filter((capacity) => capacity.domain === domain)
    .sort((a, b) => severityRank(b.severity) - severityRank(a.severity))[0];
  return riskFromSeverity(highest?.severity);
}

function severityRank(severity: Severity) {
  return severity === "P0" ? 4 : severity === "P1" ? 3 : severity === "P2" ? 2 : 1;
}

function moduleRisk(moduleLoadMw: number, moduleCapacityMw: number, alarmCount: number, powerRisk: InfrastructureRisk, coolingRisk: InfrastructureRisk): InfrastructureRisk {
  if (alarmCount > 0 || moduleLoadMw > moduleCapacityMw || powerRisk === "critical" || coolingRisk === "critical") return "critical";
  if (moduleLoadMw / Math.max(1, moduleCapacityMw) >= 0.9 || powerRisk === "warning" || coolingRisk === "warning") return "warning";
  return "normal";
}

export function buildInfrastructureTopology(overview: DashboardOverview): InfrastructureTopology {
  const moduleCount = 5;
  const moduleCapacityMw = overview.site.itCapacityMw / moduleCount;
  const modulePositions = [
    { id: "module-a01", name: "AIDC-MOD-A01", zh: "A01 算力模块", x: -2.6, z: -1.3 },
    { id: "module-a02", name: "AIDC-MOD-A02", zh: "A02 算力模块", x: 0, z: -1.3 },
    { id: "module-a03", name: "AIDC-MOD-A03", zh: "A03 算力模块", x: 2.6, z: -1.3 },
    { id: "module-b01", name: "AIDC-MOD-B01", zh: "B01 算力模块", x: -1.3, z: 1.35 },
    { id: "module-b02", name: "AIDC-MOD-B02", zh: "B02 算力模块", x: 1.3, z: 1.35 }
  ];
  const powerRisk = domainRisk(overview, "PWR");
  const coolingRisk = domainRisk(overview, "LC") === "normal" ? domainRisk(overview, "COOLING") : domainRisk(overview, "LC");
  const networkRisk = domainRisk(overview, "BMS");
  const normalizedLoadShare = [0.24, 0.2, 0.2, 0.18, 0.18];

  const modules = modulePositions.map((position, index) => {
    const moduleCode = position.id.replace("module-", "").replace("-", "");
    const alarmCount = overview.alarms.filter((alarm) => {
      const haystack = `${alarm.assetId} ${alarm.title}`.toLowerCase().replaceAll("-", "");
      return alarm.status === "active" && haystack.includes(moduleCode);
    }).length;
    const loadMw = Number((overview.metrics.itLoadMw * normalizedLoadShare[index]).toFixed(2));
    const risk = moduleRisk(loadMw, moduleCapacityMw, alarmCount, powerRisk, coolingRisk);

    return {
      ...position,
      layer: "compute" as const,
      capacityMw: Number(moduleCapacityMw.toFixed(2)),
      loadMw,
      risk,
      evidence: alarmCount > 0 ? `${alarmCount} active alarms mapped to this module.` : `${loadMw}MW IT load over ${moduleCapacityMw.toFixed(1)}MW module capacity.`
    };
  });

  const links: InfrastructureLink[] = [
    {
      id: "power-backbone-125mw",
      label: "125MW Power Backbone",
      zh: "125MW 供电主干",
      layer: "power",
      from: [-4.4, 0.08, -2.75],
      to: [4.4, 0.08, -2.75],
      risk: powerRisk
    },
    {
      id: "liquid-cooling-loop",
      label: "Direct Liquid Cooling Loop",
      zh: "直连液冷环路",
      layer: "cooling",
      from: [-4.4, 0.18, 2.75],
      to: [4.4, 0.18, 2.75],
      risk: coolingRisk
    },
    {
      id: "nvlink-fabric-spine",
      label: "Rack-Scale Fabric Spine",
      zh: "机柜级高速互联",
      layer: "network",
      from: [-3.6, 1.38, 0],
      to: [3.6, 1.38, 0],
      risk: networkRisk
    },
    {
      id: "mission-control-uplink",
      label: "Mission Control Telemetry",
      zh: "运维控制遥测",
      layer: "control",
      from: [0, 1.8, 2.55],
      to: [0, 2.65, -2.9],
      risk: overview.alarms.some((alarm) => alarm.status === "active") ? "warning" : "normal"
    }
  ];

  return {
    siteName: overview.site.name,
    totalCapacityMw: overview.site.itCapacityMw,
    modules,
    links,
    summary: {
      computeModules: modules.length,
      averageModuleLoadMw: Number((modules.reduce((sum, module) => sum + module.loadMw, 0) / modules.length).toFixed(2)),
      criticalModules: modules.filter((module) => module.risk === "critical").length,
      warningModules: modules.filter((module) => module.risk === "warning").length
    }
  };
}
