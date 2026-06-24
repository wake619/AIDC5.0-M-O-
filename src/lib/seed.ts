import type {
  AlarmEvent,
  Asset,
  CapacitySnapshot,
  ControlRecommendation,
  ProblemCase,
  Rack,
  Room,
  SensorPoint,
  Site,
  TelemetrySample,
  WorkOrder
} from "./types";

const now = new Date("2026-05-27T08:00:00+08:00");

function minutesAgo(minutes: number) {
  return new Date(now.getTime() - minutes * 60_000).toISOString();
}

export const seedSite: Site = {
  id: "site-125mw",
  name: "AIDC 125MW 高密智算园区",
  location: "East China Region",
  pueTarget: 1.15,
  itCapacityMw: 125
};

export const seedRooms: Room[] = [
  {
    id: "room-a1",
    siteId: seedSite.id,
    name: "A1 GPU 高密机房",
    function: "GPU training hall",
    floorLoadLimitKgM2: 2500
  },
  {
    id: "room-cdu",
    siteId: seedSite.id,
    name: "CDU 冷却分配间",
    function: "Liquid cooling distribution",
    floorLoadLimitKgM2: 1800
  }
];

export const seedRacks: Rack[] = [
  {
    id: "rack-a-01",
    roomId: "room-a1",
    name: "GPU-RACK-A01",
    powerKw: 262,
    designPowerKw: 250,
    weightKg: 1850,
    liquidCooling: true,
    networkPortsUsed: 88,
    networkPortsTotal: 96
  },
  {
    id: "rack-a-02",
    roomId: "room-a1",
    name: "GPU-RACK-A02",
    powerKw: 238,
    designPowerKw: 250,
    weightKg: 1720,
    liquidCooling: true,
    networkPortsUsed: 76,
    networkPortsTotal: 96
  },
  {
    id: "rack-a-03",
    roomId: "room-a1",
    name: "GPU-RACK-A03",
    powerKw: 246,
    designPowerKw: 250,
    weightKg: 1780,
    liquidCooling: true,
    networkPortsUsed: 80,
    networkPortsTotal: 96
  }
];

export const seedAssets: Asset[] = [
  {
    id: "ups-a",
    siteId: seedSite.id,
    type: "UPS",
    name: "UPS-A 2N 主系统",
    status: "warning",
    capacityKw: 6000,
    loadKw: 5340,
    redundancy: "2N"
  },
  {
    id: "pdu-a01",
    siteId: seedSite.id,
    roomId: "room-a1",
    rackId: "rack-a-01",
    type: "PDU",
    name: "PDU-A01",
    status: "critical",
    capacityKw: 260,
    loadKw: 262,
    redundancy: "2N"
  },
  {
    id: "cdu-a",
    siteId: seedSite.id,
    roomId: "room-cdu",
    type: "CDU",
    name: "CDU-A 冷板液冷环路",
    status: "critical",
    capacityKw: 1000,
    loadKw: 940,
    redundancy: "N+1"
  },
  {
    id: "chiller-a",
    siteId: seedSite.id,
    type: "CHILLER",
    name: "冷站-A",
    status: "normal",
    capacityKw: 4200,
    loadKw: 3180,
    redundancy: "N+1"
  },
  {
    id: "rack-a-01-server",
    siteId: seedSite.id,
    roomId: "room-a1",
    rackId: "rack-a-01",
    type: "GPU_SERVER",
    name: "A01 GPU 训练集群",
    status: "critical",
    capacityKw: 250,
    loadKw: 262
  }
];

export const seedPoints: SensorPoint[] = [
  {
    id: "pt-rack-a01-power",
    assetId: "pdu-a01",
    name: "GPU-RACK-A01 单柜功率",
    unit: "kW",
    protocol: "Modbus",
    address: "PDU-A01.40001",
    sampleIntervalSec: 30,
    thresholds: { warning: 240, critical: 250 }
  },
  {
    id: "pt-cdu-flow",
    assetId: "cdu-a",
    name: "CDU-A 二次侧流量",
    unit: "m3/h",
    protocol: "BACnet",
    address: "CDU-A.AI-102",
    sampleIntervalSec: 15,
    thresholds: { lowWarning: 72, lowCritical: 68 }
  },
  {
    id: "pt-cdu-pressure",
    assetId: "cdu-a",
    name: "CDU-A 压差",
    unit: "kPa",
    protocol: "BACnet",
    address: "CDU-A.AI-103",
    sampleIntervalSec: 15,
    thresholds: { lowWarning: 130, lowCritical: 115 }
  },
  {
    id: "pt-leak-a1",
    assetId: "cdu-a",
    name: "A1 液冷漏液线缆",
    unit: "state",
    protocol: "Modbus",
    address: "LC-A1.DI-001",
    sampleIntervalSec: 10,
    thresholds: { warning: 1, critical: 1 }
  },
  {
    id: "pt-ups-load",
    assetId: "ups-a",
    name: "UPS-A 负载率",
    unit: "%",
    protocol: "SNMP",
    address: "UPS-A.1.3.6.1.4.1.load",
    sampleIntervalSec: 60,
    thresholds: { warning: 82, critical: 88 }
  }
];

export const seedTelemetry: TelemetrySample[] = seedPoints.flatMap((point, pointIndex) => {
  return Array.from({ length: 24 }, (_, index) => {
    const drift = Math.sin(index / 2 + pointIndex) * 3;
    const valueMap: Record<string, number> = {
      "pt-rack-a01-power": 244 + drift + index * 0.8,
      "pt-cdu-flow": 76 - index * 0.35 + drift * 0.2,
      "pt-cdu-pressure": 136 - index * 0.8 + drift,
      "pt-leak-a1": index > 20 ? 1 : 0,
      "pt-ups-load": 81 + index * 0.32 + drift * 0.4
    };
    return {
      id: `ts-${point.id}-${index}`,
      pointId: point.id,
      timestamp: minutesAgo((23 - index) * 10),
      value: Number((valueMap[point.id] ?? 0).toFixed(2))
    };
  });
});

export const seedAlarms: AlarmEvent[] = [
  {
    id: "alarm-pwr-001",
    pointId: "pt-rack-a01-power",
    assetId: "pdu-a01",
    title: "GPU-RACK-A01 单柜功率超过设计上限",
    level: "S1",
    domain: "PWR",
    status: "active",
    createdAt: minutesAgo(17),
    description: "A01 机柜当前功率高于 250kW 设计边界，影响供电容量闭合与液冷热负荷。",
    suggestedAction: "限制新增负载，复核 PDU/母线/UPS 容量，并生成控制建议。",
    ownerTeam: "供配电值班组",
    businessImpact: "A1 GPU 训练队列可能触发限载，影响高优先级训练任务交付。",
    slaMinutes: 15,
    escalationPath: ["供配电值班组", "运维负责人", "园区总值班"],
    runbook: "PWR-RB-001 单柜功率越限处置",
    relatedCapacityIds: ["cap-pwr-a01"],
    relatedCaseIds: []
  },
  {
    id: "alarm-lc-001",
    pointId: "pt-cdu-flow",
    assetId: "cdu-a",
    title: "CDU-A 二次侧流量低于低低限",
    level: "S1",
    domain: "LC",
    status: "active",
    createdAt: minutesAgo(11),
    description: "二次侧流量下降，可能导致 GPU 冷板换热不足。",
    suggestedAction: "检查泵组、过滤器压差、阀位和漏液联动边界。",
    ownerTeam: "液冷值班组",
    businessImpact: "冷板换热不足会推高 GPU 温度并触发训练任务降频。",
    slaMinutes: 15,
    escalationPath: ["液冷值班组", "设施经理", "运维负责人"],
    runbook: "LC-RB-001 CDU 二次侧流量低低限",
    relatedCapacityIds: ["cap-lc-cdu-a"],
    relatedCaseIds: ["case-lc-001"]
  },
  {
    id: "alarm-bms-001",
    pointId: "pt-leak-a1",
    assetId: "cdu-a",
    title: "A1 液冷漏液检测触发",
    level: "S2",
    domain: "BMS",
    status: "acknowledged",
    createdAt: minutesAgo(45),
    acknowledgedAt: minutesAgo(32),
    description: "漏液线缆触发，当前未关联工单证据与恢复演练记录。",
    suggestedAction: "补齐漏液因果矩阵、告警分级和恢复 SOP。",
    ownerTeam: "液冷值班组",
    businessImpact: "误停或误联动会扩大 A1 机房训练任务影响范围。",
    slaMinutes: 30,
    escalationPath: ["液冷值班组", "设施经理", "安全负责人"],
    runbook: "LC-RB-002 漏液检测复核与恢复",
    relatedCapacityIds: ["cap-net-a1"],
    relatedCaseIds: ["case-lc-001"]
  }
];

export const seedCapacities: CapacitySnapshot[] = [
  {
    id: "cap-pwr-a01",
    domain: "PWR",
    name: "A1 单柜供电容量",
    used: 262,
    total: 250,
    unit: "kW",
    severity: "P0",
    evidence: "PDU-A01 实测功率超过设计值，需补容量闭合账。",
    ownerTeam: "供配电值班组",
    targetDate: "2026-05-27",
    mitigation: "冻结 A01 新增训练任务，迁移低优先级负载并复核 PDU/UPS 余量。",
    approvalRequired: "运维负责人批准后执行负载迁移。",
    budgetImpact: "若持续超限需追加母线/PDU 改造预算。",
    relatedAlarmIds: ["alarm-pwr-001"],
    relatedWorkOrderIds: ["wo-001"]
  },
  {
    id: "cap-lc-cdu-a",
    domain: "LC",
    name: "CDU-A 液冷换热容量",
    used: 940,
    total: 1000,
    unit: "kW",
    severity: "P1",
    evidence: "冗余空间不足，流量趋势下降。",
    ownerTeam: "液冷值班组",
    targetDate: "2026-05-28",
    mitigation: "清洗过滤器并核查泵组频率、阀位和换热器压差。",
    approvalRequired: "设施经理确认维护窗口。",
    budgetImpact: "可能需要备件过滤器和泵组维保工时。",
    relatedAlarmIds: ["alarm-lc-001"]
  },
  {
    id: "cap-str-a1",
    domain: "STR",
    name: "A1 楼面承载余量",
    used: 2280,
    total: 2500,
    unit: "kg/m2",
    severity: "P1",
    evidence: "GPU 柜、CDU、满液管路重量需纳入复核。",
    ownerTeam: "结构专业负责人",
    targetDate: "2026-05-30",
    mitigation: "补齐轴网定位、设备重量清单和加固复核计算。",
    approvalRequired: "设计院/业主工程代表联合确认。",
    budgetImpact: "若复核不通过需预留结构加固预算。",
    relatedAlarmIds: []
  },
  {
    id: "cap-net-a1",
    domain: "BMS",
    name: "A1 监控点表完整度",
    used: 72,
    total: 100,
    unit: "%",
    severity: "P2",
    evidence: "CDU 关键点位缺少采样周期和告警阈值。",
    ownerTeam: "自控点表负责人",
    targetDate: "2026-05-29",
    mitigation: "补齐 CDU 点表、采样周期、阈值和告警联动矩阵。",
    approvalRequired: "BMS 负责人复核后纳入点表基线。",
    budgetImpact: "以调试工时为主，无新增设备预算。",
    relatedAlarmIds: ["alarm-bms-001"]
  }
];

export const seedWorkOrders: WorkOrder[] = [
  {
    id: "wo-001",
    alarmId: "alarm-pwr-001",
    title: "补齐 GPU-RACK-A01 供电容量闭合证据",
    domain: "PWR",
    severity: "P0",
    status: "in_progress",
    assignee: "运维负责人",
    createdAt: minutesAgo(10),
    dueAt: minutesAgo(-240),
    closeCondition: "完成 IT负载→PDU→UPS→变压器 容量台账和短路整定复核。",
    evidenceRequired: ["容量台账", "短路计算", "整定值表", "切换演练记录"],
    evidenceSubmitted: ["容量台账"],
    requester: "A1 训练平台负责人",
    reviewer: "园区总值班",
    slaTier: "SLA-120",
    escalationLevel: "L2",
    businessImpact: "若未闭合，A1 高密机房扩容和训练排程需要继续冻结。",
    managementCheckpoint: "每日 16:00 管理例会复核容量闭合证据和迁移计划。",
    budgetCode: "CAPEX-PWR-A1-2026",
    relatedCapacityIds: ["cap-pwr-a01"],
    relatedCaseIds: [],
    relatedRecommendationIds: ["rec-001"]
  }
];

export const seedProblemCases: ProblemCase[] = [
  {
    id: "case-str-001",
    code: "AIDC-STR-001",
    domain: "STR",
    title: "GPU机柜+满液+CDU重量未纳入结构承载复核",
    level: "S1",
    riskImpact: "局部集中荷载超限，后续扩容与投产存在阻断风险。",
    correction: "补齐设备重量、轴网定位、承载复核计算和加固详图。",
    evidence: ["设备重量清单", "轴网定位图", "复核计算书"],
    status: "open",
    relatedCapacityIds: ["cap-str-a1"]
  },
  {
    id: "case-lc-001",
    code: "AIDC-LC-001",
    domain: "LC",
    title: "漏液检测分区和联动关断边界缺失",
    level: "S1",
    riskImpact: "漏液后可能误停或扩大影响范围。",
    correction: "建立漏液点表、因果矩阵、恢复SOP和演练记录。",
    evidence: ["漏液点表", "联动矩阵", "演练记录"],
    status: "converted",
    relatedAlarmIds: ["alarm-lc-001", "alarm-bms-001"],
    relatedCapacityIds: ["cap-lc-cdu-a", "cap-net-a1"]
  }
];

export const seedRecommendations: ControlRecommendation[] = [
  {
    id: "rec-001",
    title: "对 GPU-RACK-A01 执行负载降载建议",
    domain: "PWR",
    riskLevel: "P0",
    status: "draft",
    targetAssetId: "rack-a-01-server",
    impactScope: "A1 机房 GPU-RACK-A01，预计降低 18kW IT 负载，避免供电与液冷双重越界。",
    recommendation: "暂停新增训练任务，将低优先级任务迁移到 A02/A03，目标功率降至 244kW 以下。",
    rollbackPlan: "若业务SLA受影响，恢复任务调度并提升CDU-A泵组频率，保持人工巡检。",
    createdAt: minutesAgo(8),
    changeWindow: "2026-05-27 10:00-11:00",
    approvalPolicy: "P0 风险需 manager 审批、独立二次复核和控制票据。",
    estimatedRecoveryMinutes: 20,
    sourceAlarmId: "alarm-pwr-001",
    relatedWorkOrderId: "wo-001"
  }
];
