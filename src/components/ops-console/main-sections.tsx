"use client";

import dynamic from "next/dynamic";
import { WorkOrderEvidenceDialog } from "../work-order-evidence-dialog";
import { AlarmsPanel, ControlPanel } from "./alarms-control-panels";
import { CasesPanel } from "./cases-footer";
import { DeliveryReadinessPanel, InfrastructurePanel } from "./infrastructure-delivery-panels";
import { OverviewDashboard } from "./overview-dashboard";
import { AuditPanel, ReportsPanel } from "./reports-audit-panels";
import type { OpsActionHandlers, OpsConsoleViewModel, OpsEditingState, OpsWorkOrderReasons } from "./types";
import { ModuleErrorBoundary } from "./module-error-boundary";
import { WorkOrdersPanel } from "./workorders-panel";

function ModuleLoading() {
  return (
    <div className="ops-module-loading" role="status" aria-live="polite">
      <span />
      <div>
        <strong>模块加载中</strong>
        <p>正在加载当前工作区资源，请稍候。</p>
      </div>
    </div>
  );
}

const HolographicSimulation = dynamic(
  () => import("../holographic-simulation").then((module) => module.HolographicSimulation),
  { loading: ModuleLoading, ssr: false }
);
const CapacityManagementPanel = dynamic(
  () => import("../capacity-management-panel").then((module) => module.CapacityManagementPanel),
  { loading: ModuleLoading }
);
const EnergyEfficiencyPanel = dynamic(
  () => import("../energy-efficiency-panel").then((module) => module.EnergyEfficiencyPanel),
  { loading: ModuleLoading }
);
const RiskManagementPanel = dynamic(
  () => import("../risk-management-panel").then((module) => module.RiskManagementPanel),
  { loading: ModuleLoading }
);
const EventManagementPanel = dynamic(
  () => import("../event-management-panel").then((module) => module.EventManagementPanel),
  { loading: ModuleLoading }
);
const ChangeManagementPanel = dynamic(
  () => import("../change-management-panel").then((module) => module.ChangeManagementPanel),
  { loading: ModuleLoading }
);
const PpmMaintenancePanel = dynamic(
  () => import("../ppm-maintenance-panel").then((module) => module.PpmMaintenancePanel),
  { loading: ModuleLoading }
);
const OperationsKnowledgePanel = dynamic(
  () => import("../operations-knowledge-panel").then((module) => module.OperationsKnowledgePanel),
  { loading: ModuleLoading }
);
const MonitoringPanel = dynamic(
  () => import("./monitoring-capacity-panels").then((module) => module.MonitoringPanel),
  { loading: ModuleLoading, ssr: false }
);
const CapacityRiskPanel = dynamic(
  () => import("./monitoring-capacity-panels").then((module) => module.CapacityRiskPanel),
  { loading: ModuleLoading }
);

interface OpsConsoleMainSectionsProps {
  viewModel: OpsConsoleViewModel;
  handlers: OpsActionHandlers;
  editing: OpsEditingState;
  workOrderReasons: OpsWorkOrderReasons;
  activeSection: string;
}

export function OpsConsoleMainSections({ viewModel, handlers, editing, workOrderReasons, activeSection }: OpsConsoleMainSectionsProps) {
  const {
    overview,
    trend,
    selectedPointId,
    releaseReadiness,
    releaseStatus,
    healthReport,
    infrastructureTopology,
    managementSummary,
    correlationSummary,
    evidenceAuditSummary,
    deliveryPackageManifest,
    releaseAcceptanceChecklist,
    operationsSop,
    deliveryActionPlan,
    report,
    auditLogs,
    auditTotal,
    auditNextOffset,
    role,
    busy,
    currentTimeMs,
    focusedAlarmIds,
    focusedDomains,
    filteredWorkOrders,
    workOrderFilters,
    auditFilters,
    controlTicketIds,
    controlSecondApprovers,
    controlExecutionRecords
  } = viewModel;

  const section = (() => {
    switch (activeSection) {
      case "overview":
        return (
          <OverviewDashboard
            overview={overview}
            activeS1Count={viewModel.activeS1Count}
            activeS2Count={viewModel.activeS2Count}
            activeS3PlusCount={viewModel.activeS3PlusCount}
            pendingWorkOrderCount={viewModel.pendingWorkOrderCount}
            closedWorkOrderCount={viewModel.closedWorkOrderCount}
            dailyEnergyKwh={viewModel.dailyEnergyKwh}
            availableCapacityMw={viewModel.availableCapacityMw}
            topAlarmAssets={viewModel.topAlarmAssets}
            evidenceAuditSummary={evidenceAuditSummary}
            correlationSummary={correlationSummary}
            onSectionSelect={handlers.selectSection}
            onPointSelect={handlers.selectPoint}
          />
        );
      case "digital-twin":
        return <HolographicSimulation overview={overview} onFocusAlarms={handlers.focusTwinAlarms} onFocusWorkOrders={handlers.focusTwinWorkOrders} />;
      case "capacity-management":
        return <CapacityManagementPanel overview={overview} onFocusCapacity={() => handlers.selectSection("capacity")} onFocusWorkOrders={() => handlers.selectSection("workorders")} onFocusReports={() => handlers.selectSection("reports")} onSectionSelect={handlers.selectSection} />;
      case "energy-efficiency":
        return <EnergyEfficiencyPanel overview={overview} onFocusCapacity={() => handlers.selectSection("capacity-management")} onFocusWorkOrders={() => handlers.selectSection("workorders")} onFocusReports={() => handlers.selectSection("reports")} onSectionSelect={handlers.selectSection} />;
      case "risks":
        return <RiskManagementPanel overview={overview} onFocusAlarms={() => handlers.selectSection("alarms")} onFocusCapacity={() => handlers.selectSection("capacity-management")} onFocusControl={() => handlers.selectSection("control")} onFocusReports={() => handlers.selectSection("reports")} onSectionSelect={handlers.selectSection} />;
      case "events":
        return <EventManagementPanel overview={overview} onFocusAlarms={() => handlers.selectSection("alarms")} onFocusWorkOrders={() => handlers.selectSection("workorders")} onFocusReports={() => handlers.selectSection("reports")} onSectionSelect={handlers.selectSection} />;
      case "changes":
        return <ChangeManagementPanel overview={overview} onFocusControl={() => handlers.selectSection("control")} onFocusWorkOrders={() => handlers.selectSection("workorders")} onFocusReports={() => handlers.selectSection("reports")} onSectionSelect={handlers.selectSection} />;
      case "ppm":
        return <PpmMaintenancePanel overview={overview} onFocusAlarms={() => handlers.selectSection("alarms")} onFocusWorkOrders={() => handlers.selectSection("workorders")} onFocusReports={() => handlers.selectSection("reports")} onSectionSelect={handlers.selectSection} />;
      case "infrastructure":
        return <InfrastructurePanel topology={infrastructureTopology} />;
      case "delivery":
        return <DeliveryReadinessPanel releaseReadiness={releaseReadiness} releaseStatus={releaseStatus} healthReport={healthReport} />;
      case "monitoring":
        return <MonitoringPanel trend={trend} selectedPointId={selectedPointId} onPointChange={handlers.selectPoint} />;
      case "capacity":
        return <CapacityRiskPanel overview={overview} />;
      case "alarms":
        return <AlarmsPanel overview={overview} managementSummary={managementSummary} focusedAlarmIds={focusedAlarmIds} focusedDomains={focusedDomains} role={role} busy={busy} onAckAlarm={handlers.ackAlarm} onCreateWorkOrder={handlers.createWorkOrder} onCreateRecommendation={handlers.createRecommendation} />;
      case "control":
        return <ControlPanel recommendations={overview.recommendations} controlTicketIds={controlTicketIds} controlSecondApprovers={controlSecondApprovers} controlExecutionRecords={controlExecutionRecords} role={role} busy={busy} onTicketChange={handlers.changeControlTicket} onSecondApproverChange={handlers.changeControlSecondApprover} onApprove={handlers.approveRecommendation} onExecute={handlers.executeRecommendation} />;
      case "workorders":
        return <WorkOrdersPanel workOrders={filteredWorkOrders} focusedAlarmIds={focusedAlarmIds} focusedDomains={focusedDomains} currentTimeMs={currentTimeMs} filters={workOrderFilters} busy={busy} onFilterChange={handlers.changeWorkOrderFilter} onStart={handlers.startWorkOrder} onClose={handlers.closeWorkOrder} onOpenEditor={handlers.openWorkOrderEditor} startWorkOrderReason={workOrderReasons.start} closeWorkOrderReason={workOrderReasons.close} />;
      case "cases":
        return <CasesPanel overview={overview} />;
      case "knowledge":
        return <OperationsKnowledgePanel onSectionSelect={handlers.selectSection} />;
      case "reports":
        return <ReportsPanel report={report} role={role} busy={busy} deliveryPackageManifest={deliveryPackageManifest} releaseAcceptanceChecklist={releaseAcceptanceChecklist} operationsSop={operationsSop} deliveryActionPlan={deliveryActionPlan} onGenerateReport={handlers.generateReport} onExportReportMarkdown={handlers.exportReportMarkdown} onSyncArchive={handlers.syncArchive} onImportFile={handlers.importFile} onExportDeliveryPackageManifest={handlers.exportDeliveryPackageManifest} onExportReleaseAcceptanceChecklist={handlers.exportReleaseAcceptanceChecklist} onExportDeliveryActionPlan={handlers.exportDeliveryActionPlan} onExportOperationsSop={handlers.exportOperationsSop} onExportControlRollbackSop={handlers.exportControlRollbackSop} onSectionSelect={handlers.selectSection} />;
      case "audit":
        return <AuditPanel evidenceAuditSummary={evidenceAuditSummary} auditLogs={auditLogs} auditTotal={auditTotal} auditNextOffset={auditNextOffset} role={role} busy={busy} filters={auditFilters} onFilterChange={handlers.changeAuditFilter} onRefresh={() => handlers.refresh({ announce: true })} onExportAuditCsv={handlers.exportAuditCsv} onLoadMore={handlers.loadMoreAudit} />;
      default:
        return (
          <div className="ops-module-empty">
            <strong>模块不可用</strong>
            <p>当前模块未注册，请从工作区导航重新选择。</p>
          </div>
        );
    }
  })();

  return (
    <section className="grid-dashboard" data-active-section={activeSection}>
      <ModuleErrorBoundary resetKey={activeSection}>{section}</ModuleErrorBoundary>
      {editing.workOrder ? (
        <WorkOrderEvidenceDialog workOrder={editing.workOrder} evidence={editing.evidence} source={editing.source} busy={busy} locked={editing.locked} reviewReason={editing.reviewReason} onClose={handlers.closeWorkOrderEditor} onToggleEvidence={handlers.toggleEditingEvidence} onSave={handlers.saveWorkOrderEvidence} onSubmitReview={handlers.submitWorkOrderReview} />
      ) : null}
    </section>
  );
}
