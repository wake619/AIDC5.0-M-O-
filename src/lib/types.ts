export type Severity = "P0" | "P1" | "P2" | "P3";
export type AlarmLevel = "S1" | "S2" | "S3" | "S4";
export type Domain = "PWR" | "STR" | "LC" | "BMS" | "SAF" | "COOLING";
export type WorkOrderStatus = "open" | "in_progress" | "pending_review" | "closed";
export type RecommendationStatus = "draft" | "approved" | "executed" | "rejected";
export type UserRole = "viewer" | "engineer" | "manager";

export interface Site {
  id: string;
  name: string;
  location: string;
  pueTarget: number;
  itCapacityMw: number;
}

export interface Room {
  id: string;
  siteId: string;
  name: string;
  function: string;
  floorLoadLimitKgM2: number;
}

export interface Rack {
  id: string;
  roomId: string;
  name: string;
  powerKw: number;
  designPowerKw: number;
  weightKg: number;
  liquidCooling: boolean;
  networkPortsUsed: number;
  networkPortsTotal: number;
}

export interface Asset {
  id: string;
  siteId: string;
  roomId?: string;
  rackId?: string;
  type: "GPU_SERVER" | "CDU" | "UPS" | "PDU" | "TRANSFORMER" | "CHILLER" | "SENSOR" | "FIREWALL";
  name: string;
  status: "normal" | "warning" | "critical" | "maintenance";
  capacityKw?: number;
  loadKw?: number;
  redundancy?: "N" | "N+1" | "2N";
}

export interface SensorPoint {
  id: string;
  assetId: string;
  name: string;
  unit: string;
  protocol: "Modbus" | "BACnet" | "SNMP" | "OPC" | "Manual";
  address: string;
  sampleIntervalSec: number;
  thresholds: {
    warning?: number;
    critical?: number;
    lowWarning?: number;
    lowCritical?: number;
  };
}

export interface TelemetrySample {
  id: string;
  pointId: string;
  timestamp: string;
  value: number;
}

export interface AlarmEvent {
  id: string;
  pointId: string;
  assetId: string;
  title: string;
  level: AlarmLevel;
  domain: Domain;
  status: "active" | "acknowledged" | "closed";
  createdAt: string;
  acknowledgedAt?: string;
  description: string;
  suggestedAction: string;
  ownerTeam?: string;
  businessImpact?: string;
  slaMinutes?: number;
  escalationPath?: string[];
  runbook?: string;
  relatedCapacityIds?: string[];
  relatedCaseIds?: string[];
}

export interface CapacitySnapshot {
  id: string;
  domain: Domain;
  name: string;
  used: number;
  total: number;
  unit: string;
  severity: Severity;
  evidence: string;
  ownerTeam?: string;
  targetDate?: string;
  mitigation?: string;
  approvalRequired?: string;
  budgetImpact?: string;
  relatedAlarmIds?: string[];
  relatedWorkOrderIds?: string[];
}

export interface WorkOrder {
  id: string;
  alarmId?: string;
  title: string;
  domain: Domain;
  severity: Severity;
  status: WorkOrderStatus;
  assignee: string;
  createdAt: string;
  dueAt: string;
  closeCondition: string;
  evidenceRequired: string[];
  evidenceSubmitted: string[];
  closedAt?: string;
  requester?: string;
  reviewer?: string;
  slaTier?: "SLA-15" | "SLA-30" | "SLA-120" | "SLA-24H";
  escalationLevel?: "L1" | "L2" | "L3";
  businessImpact?: string;
  managementCheckpoint?: string;
  budgetCode?: string;
  relatedCapacityIds?: string[];
  relatedCaseIds?: string[];
  relatedRecommendationIds?: string[];
}

export interface ProblemCase {
  id: string;
  code: string;
  domain: Domain;
  title: string;
  level: AlarmLevel;
  riskImpact: string;
  correction: string;
  evidence: string[];
  status: "open" | "converted" | "closed";
  relatedAlarmIds?: string[];
  relatedCapacityIds?: string[];
}

export interface ControlRecommendation {
  id: string;
  title: string;
  domain: Domain;
  riskLevel: Severity;
  status: RecommendationStatus;
  targetAssetId: string;
  impactScope: string;
  recommendation: string;
  rollbackPlan: string;
  createdAt: string;
  approvedBy?: string;
  approvedAt?: string;
  executedAt?: string;
  executionResult?: string;
  changeWindow?: string;
  approvalPolicy?: string;
  estimatedRecoveryMinutes?: number;
  sourceAlarmId?: string;
  relatedWorkOrderId?: string;
}

export interface Report {
  id: string;
  type: "daily" | "weekly" | "risk" | "capacity" | "postmortem";
  title: string;
  createdAt: string;
  summary: string;
  sections: Array<{
    title: string;
    body: string;
  }>;
  archiveSyncStatus?: "pending" | "synced" | "failed";
  archiveUrl?: string;
}

export interface AuditLog {
  id: string;
  actor: string;
  role: UserRole;
  action: string;
  targetId: string;
  createdAt: string;
  detail: Record<string, unknown>;
}

export interface DashboardOverview {
  site: Site;
  metrics: {
    pue: number;
    itLoadMw: number;
    activeAlarms: number;
    openWorkOrders: number;
    p0Risks: number;
    pendingRecommendations: number;
  };
  inventory: {
    dataCenters: number;
    rooms: number;
    racks: number;
    assets: number;
    points: number;
  };
  capacities: CapacitySnapshot[];
  alarms: AlarmEvent[];
  workOrders: WorkOrder[];
  recommendations: ControlRecommendation[];
  problemCases: ProblemCase[];
}
