import type { ControlExecutionRecord } from "@/lib/control-execution-evidence";
import type { buildDeliveryActionPlan } from "@/lib/delivery-action-plan";
import type { buildDeliveryPackageManifest } from "@/lib/delivery-package";
import type { buildDeliveryQualityAssessment } from "@/lib/delivery-quality";
import type { buildEvidenceAuditSummary } from "@/lib/evidence-audit";
import type { HealthReport } from "@/lib/health-readiness";
import type { HologramDeviceNode } from "@/lib/hologram-scene";
import type { InfrastructureTopology } from "@/lib/infrastructure-topology";
import type { buildManagementSummary } from "@/lib/management-metrics";
import type { buildOperationalCorrelation } from "@/lib/operational-correlation";
import type { buildOperationsSop } from "@/lib/operations-sop";
import type { buildReleaseAcceptanceChecklist } from "@/lib/release-acceptance";
import type { ReleaseGateStatus, ReleaseReadinessGate, ReleaseReadinessSummary } from "@/lib/release-readiness";
import type { AlarmEvent, AuditLog, ControlRecommendation, DashboardOverview, Domain, Report, SensorPoint, Severity, TelemetrySample, UserRole, WorkOrder, WorkOrderStatus } from "@/lib/types";
import type { ApiAuthMode } from "@/lib/api-security";

export type OpsSectionHandler = (sectionId: string) => void;

export interface TrendPayload {
  point?: SensorPoint;
  samples: TelemetrySample[];
}

export interface GeneratedReportPayload {
  report: Report;
  markdown: string;
}

export interface AuditQueryResponse {
  items: AuditLog[];
  total: number;
  offset: number;
  limit: number;
  nextOffset: number | null;
}

export interface ReleaseReadinessPayload {
  summary: ReleaseReadinessSummary;
  gates: ReleaseReadinessGate[];
}

export interface ControlExecutionResponse {
  recommendation: ControlRecommendation;
  gateway: ControlExecutionRecord;
}

export interface ApiSessionPayload {
  actor: string;
  role: UserRole;
  tenantId: string;
  tokenId: string;
  requestId: string;
  authMode: ApiAuthMode;
}

export interface TopAlarmAsset {
  id: string;
  label: string;
  count: number;
  serious: number;
}

export type EvidenceAuditSummary = ReturnType<typeof buildEvidenceAuditSummary>;
export type DeliveryPackageManifest = ReturnType<typeof buildDeliveryPackageManifest>;
export type ReleaseAcceptanceChecklist = ReturnType<typeof buildReleaseAcceptanceChecklist>;
export type OperationsSop = ReturnType<typeof buildOperationsSop>;
export type ManagementSummary = ReturnType<typeof buildManagementSummary>;
export type OperationalCorrelationSummary = ReturnType<typeof buildOperationalCorrelation>;
export type DeliveryQuality = ReturnType<typeof buildDeliveryQualityAssessment>;
export type DeliveryActionPlan = ReturnType<typeof buildDeliveryActionPlan>;
export type WorkOrderFilters = { query: string; status: WorkOrderStatus | ""; domain: Domain | ""; severity: Severity | ""; includeClosed: boolean };
export type AuditFilters = {
  actor: string;
  role: UserRole | "";
  action: string;
  targetId: string;
  requestId: string;
  tenantId: string;
  sinceHours: number;
};

export interface OpsActionHandlers {
  selectSection: OpsSectionHandler;
  selectPoint: (pointId: string) => void;
  changeWorkOrderFilter: (patch: Partial<WorkOrderFilters>) => void;
  changeAuditFilter: (patch: Partial<AuditFilters>) => void;
  focusTwinAlarms: (device: HologramDeviceNode) => void;
  focusTwinWorkOrders: (device: HologramDeviceNode) => void;
  ackAlarm: (alarm: AlarmEvent) => void;
  createWorkOrder: (alarm: AlarmEvent) => void;
  createRecommendation: (alarm?: AlarmEvent) => void;
  approveRecommendation: (recommendation: ControlRecommendation) => void;
  executeRecommendation: (recommendation: ControlRecommendation) => void;
  changeControlTicket: (id: string, value: string) => void;
  changeControlSecondApprover: (id: string, value: string) => void;
  startWorkOrder: (order: WorkOrder) => void;
  closeWorkOrder: (order: WorkOrder) => void;
  openWorkOrderEditor: (order: WorkOrder) => void;
  closeWorkOrderEditor: () => void;
  toggleEditingEvidence: (item: string) => void;
  saveWorkOrderEvidence: () => void;
  submitWorkOrderReview: () => void;
  generateReport: (type: Report["type"]) => void;
  exportReportMarkdown: () => void;
  syncArchive: () => void;
  importFile: (kind: "assets" | "points", file?: File) => void;
  exportDeliveryPackageManifest: () => void;
  exportReleaseAcceptanceChecklist: () => void;
  exportDeliveryActionPlan: () => void;
  exportOperationsSop: () => void;
  exportControlRollbackSop: () => void;
  exportAuditCsv: () => void;
  loadMoreAudit: () => void;
  refresh: (options?: { announce?: boolean }) => void;
}

export interface OpsConsoleViewModel {
  overview: DashboardOverview;
  trend: TrendPayload;
  selectedPointId: string;
  releaseReadiness: ReleaseReadinessPayload | null;
  releaseStatus: ReleaseGateStatus;
  infrastructureTopology: InfrastructureTopology | null;
  healthReport: HealthReport | null;
  managementSummary: ManagementSummary;
  correlationSummary: OperationalCorrelationSummary;
  evidenceAuditSummary: EvidenceAuditSummary;
  deliveryPackageManifest: DeliveryPackageManifest;
  releaseAcceptanceChecklist: ReleaseAcceptanceChecklist;
  operationsSop: OperationsSop;
  deliveryQuality: DeliveryQuality;
  deliveryActionPlan: DeliveryActionPlan;
  report: GeneratedReportPayload | null;
  auditLogs: AuditLog[];
  auditTotal: number;
  auditNextOffset: number | null;
  role: UserRole;
  busy: boolean;
  currentTimeMs: number;
  focusedAlarmIds: string[];
  focusedDomains: string[];
  filteredWorkOrders: WorkOrder[];
  workOrderFilters: WorkOrderFilters;
  auditFilters: AuditFilters;
  controlTicketIds: Record<string, string>;
  controlSecondApprovers: Record<string, string>;
  controlExecutionRecords: Record<string, ControlExecutionRecord>;
  activeS1Count: number;
  activeS2Count: number;
  activeS3PlusCount: number;
  pendingWorkOrderCount: number;
  closedWorkOrderCount: number;
  dailyEnergyKwh: number;
  availableCapacityMw: string;
  topAlarmAssets: TopAlarmAsset[];
}

export interface OpsEditingState {
  workOrder: WorkOrder | null;
  evidence: string[];
  source: "twin" | null;
  locked: boolean;
  reviewReason: string;
}

export interface OpsWorkOrderReasons {
  start: (order: WorkOrder) => string;
  close: (order: WorkOrder) => string;
}
