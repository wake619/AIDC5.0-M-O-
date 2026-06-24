"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { CommandTopbar } from "./command-topbar";
import { ConnectionDrawer } from "./connection-drawer";
import { OpsConsoleMainSections } from "./main-sections";
import { OverviewHero } from "./overview-hero";
import { OpsStatusFooter } from "./cases-footer";
import { useOpsNavigationState } from "./use-ops-navigation-state";
import { OpsApiClient } from "./ops-console-api";
import { useOpsConsoleActions } from "./use-ops-console-actions";
import type { ApiSessionPayload, GeneratedReportPayload, OpsActionHandlers, OpsConsoleViewModel, OpsEditingState, OpsWorkOrderReasons, ReleaseReadinessPayload, TrendPayload } from "./types";
import { OpsSidebar } from "../ops-sidebar";
import { OpsContextBar } from "../ops-context-bar";
import { CommandKpiStrip } from "../ops-quality-strips";
import { defaultControlTicketId } from "@/lib/control-execution-form";
import type { ControlExecutionRecord } from "@/lib/control-execution-evidence";
import { buildDeliveryActionPlan } from "@/lib/delivery-action-plan";
import { buildDeliveryPackageManifest } from "@/lib/delivery-package";
import { buildDeliveryQualityAssessment } from "@/lib/delivery-quality";
import { buildEvidenceAuditSummary } from "@/lib/evidence-audit";
import type { HealthReport } from "@/lib/health-readiness";
import type { HologramDeviceNode } from "@/lib/hologram-scene";
import type { InfrastructureTopology } from "@/lib/infrastructure-topology";
import { buildManagementSummary } from "@/lib/management-metrics";
import { buildOperationalCorrelation } from "@/lib/operational-correlation";
import { getDeliveryScenarioById, type OpsDeliveryScenarioId } from "@/lib/ops-delivery-scenarios";
import { getWorkspaceById, type OpsWorkspaceId } from "@/lib/ops-workspace";
import { buildOperationsSop } from "@/lib/operations-sop";
import { buildReleaseAcceptanceChecklist } from "@/lib/release-acceptance";
import { buildTwinFocusContext } from "@/lib/twin-focus-policy";
import type { DashboardSyncSummary } from "@/lib/dashboard-sync";
import type { AlarmEvent, AuditLog, ControlRecommendation, DashboardOverview, Report, UserRole, WorkOrder } from "@/lib/types";

interface OpsConsoleProps {
  initialOverview: DashboardOverview;
}

export function OpsConsoleController({ initialOverview }: OpsConsoleProps) {
  const [overview, setOverview] = useState(initialOverview);
  const [trend, setTrend] = useState<TrendPayload>({ samples: [] });
  const [selectedPointId, setSelectedPointId] = useState("pt-rack-a01-power");
  const [role, setRole] = useState<UserRole>("manager");
  const [apiToken, setApiToken] = useState("");
  const [apiTokenReady, setApiTokenReady] = useState(false);
  const [session, setSession] = useState<ApiSessionPayload | null>(null);
  const [currentTimeMs, setCurrentTimeMs] = useState(0);
  const [message, setMessage] = useState("系统已载入模拟 AIDC 125MW 模块化算力交付场景。");
  const [report, setReport] = useState<GeneratedReportPayload | null>(null);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [auditTotal, setAuditTotal] = useState(0);
  const [auditNextOffset, setAuditNextOffset] = useState<number | null>(null);
  const [auditActor, setAuditActor] = useState("");
  const [auditRole, setAuditRole] = useState<UserRole | "">("");
  const [auditAction, setAuditAction] = useState("");
  const [auditTargetId, setAuditTargetId] = useState("");
  const [auditRequestId, setAuditRequestId] = useState("");
  const [auditTenantId, setAuditTenantId] = useState("");
  const [auditSinceHours, setAuditSinceHours] = useState<number>(24);
  const [releaseReadiness, setReleaseReadiness] = useState<ReleaseReadinessPayload | null>(null);
  const [healthReport, setHealthReport] = useState<HealthReport | null>(null);
  const [infrastructureTopology, setInfrastructureTopology] = useState<InfrastructureTopology | null>(null);
  const [syncSummary, setSyncSummary] = useState<DashboardSyncSummary | null>(null);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [editingWorkOrder, setEditingWorkOrder] = useState<WorkOrder | null>(null);
  const [editingEvidence, setEditingEvidence] = useState<string[]>([]);
  const [editingWorkOrderSource, setEditingWorkOrderSource] = useState<"twin" | null>(null);
  const [woQuery, setWoQuery] = useState("");
  const [woStatus, setWoStatus] = useState<WorkOrder["status"] | "">("");
  const [woDomain, setWoDomain] = useState<WorkOrder["domain"] | "">("");
  const [woSeverity, setWoSeverity] = useState<WorkOrder["severity"] | "">("");
  const [woIncludeClosed, setWoIncludeClosed] = useState(false);
  const [controlTicketIds, setControlTicketIds] = useState<Record<string, string>>({});
  const [controlSecondApprovers, setControlSecondApprovers] = useState<Record<string, string>>({});
  const [controlExecutionRecords, setControlExecutionRecords] = useState<Record<string, ControlExecutionRecord>>({});
  const [focusedAlarmIds, setFocusedAlarmIds] = useState<string[]>([]);
  const [focusedDomains, setFocusedDomains] = useState<string[]>([]);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(true);
  const [contextExpanded, setContextExpanded] = useState(false);
  const [connectionDrawerOpen, setConnectionDrawerOpen] = useState(false);
  const { navigation, updateNavigation } = useOpsNavigationState();
  const activeSection = navigation.section;
  const activeWorkspace = navigation.workspace;
  const activeScenario = navigation.scenario;
  const refreshAbortRef = useRef<AbortController | null>(null);
  const refreshSequenceRef = useRef(0);
  const trendAbortRef = useRef<AbortController | null>(null);

  const headers = useMemo(
    () => ({
      "Content-Type": "application/json",
      "x-user-role": role,
      "x-user-name": encodeURIComponent(role === "manager" ? "运维负责人" : role === "engineer" ? "值班工程师" : "观察员"),
      ...(apiToken.trim() ? { Authorization: `Bearer ${apiToken.trim()}` } : {})
    }),
    [apiToken, role]
  );

  function trackedHeaders(contentType = true) {
    const { "Content-Type": contentTypeValue, ...headersWithoutContentType } = headers;
    void contentTypeValue;
    return {
      ...(contentType ? headers : headersWithoutContentType),
      "x-request-id": globalThis.crypto?.randomUUID?.() ?? `req-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
    };
  }
  const apiClient = useMemo(() => new OpsApiClient((contentType = true) => {
    const { "Content-Type": contentTypeValue, ...headersWithoutContentType } = headers;
    void contentTypeValue;
    return contentType ? headers : headersWithoutContentType;
  }), [headers]);

  const filteredWorkOrders = useMemo(() => {
    const q = woQuery.trim().toLowerCase();
    const filtered = overview.workOrders.filter((order) => {
      if (!woIncludeClosed && order.status === "closed") return false;
      if (woStatus && order.status !== woStatus) return false;
      if (woDomain && order.domain !== woDomain) return false;
      if (woSeverity && order.severity !== woSeverity) return false;
      if (q && !`${order.id} ${order.title}`.toLowerCase().includes(q)) return false;
      return true;
    });

    return filtered.sort((a, b) => {
      const aOverdue = Date.parse(a.dueAt) < currentTimeMs && a.status !== "closed";
      const bOverdue = Date.parse(b.dueAt) < currentTimeMs && b.status !== "closed";
      if (aOverdue !== bOverdue) return aOverdue ? -1 : 1;
      return Date.parse(b.createdAt) - Date.parse(a.createdAt);
    });
  }, [currentTimeMs, overview.workOrders, woDomain, woIncludeClosed, woQuery, woSeverity, woStatus]);

  const evidenceAuditSummary = useMemo(() => buildEvidenceAuditSummary(overview.workOrders, auditLogs), [auditLogs, overview.workOrders]);
  const deliveryPackageManifest = useMemo(
    () =>
      buildDeliveryPackageManifest({
        overview,
        releaseReadiness,
        evidenceAuditSummary,
        latestReport: report?.report ?? null,
        auditLogs,
        lastSyncedAt,
        computeModuleCount: infrastructureTopology?.summary.computeModules ?? 0
      }),
    [auditLogs, evidenceAuditSummary, infrastructureTopology?.summary.computeModules, lastSyncedAt, overview, releaseReadiness, report]
  );
  const releaseAcceptanceChecklist = useMemo(() => buildReleaseAcceptanceChecklist(deliveryPackageManifest), [deliveryPackageManifest]);
  const operationsSop = useMemo(() => buildOperationsSop(releaseAcceptanceChecklist), [releaseAcceptanceChecklist]);
  const managementSummary = useMemo(() => buildManagementSummary(overview, new Date(currentTimeMs)), [currentTimeMs, overview]);
  const correlationSummary = useMemo(() => buildOperationalCorrelation(overview), [overview]);
  const deliveryQuality = useMemo(
    () =>
      buildDeliveryQualityAssessment({
        releaseReadiness,
        deliveryPackage: deliveryPackageManifest,
        evidenceAuditSummary,
        managementSummary,
        correlationSummary
      }),
    [correlationSummary, deliveryPackageManifest, evidenceAuditSummary, managementSummary, releaseReadiness]
  );
  const deliveryActionPlan = useMemo(
    () => buildDeliveryActionPlan({ deliveryQuality, acceptanceChecklist: releaseAcceptanceChecklist }),
    [deliveryQuality, releaseAcceptanceChecklist]
  );
  useEffect(() => {
    setApiToken(window.localStorage.getItem("aidc-api-token") ?? "");
    setApiTokenReady(true);
    setCurrentTimeMs(Date.now());
  }, []);

  useEffect(() => {
    if (!apiTokenReady) return;
    const cleaned = apiToken.trim();
    if (cleaned) window.localStorage.setItem("aidc-api-token", cleaned);
    else window.localStorage.removeItem("aidc-api-token");
  }, [apiToken, apiTokenReady]);

  const actions = useOpsConsoleActions({
    apiClient,
    trackedHeaders,
    refreshAbortRef,
    refreshSequenceRef,
    trendAbortRef,
    overview,
    role,
    selectedPointId,
    report,
    auditNextOffset,
    auditFilters: {
      actor: auditActor,
      role: auditRole,
      action: auditAction,
      targetId: auditTargetId,
      requestId: auditRequestId,
      tenantId: auditTenantId,
      sinceHours: auditSinceHours
    },
    deliveryPackageId: deliveryPackageManifest.packageId,
    releaseAcceptanceChecklistId: releaseAcceptanceChecklist.checklistId,
    operationsSopId: operationsSop.sopId,
    editingWorkOrder,
    editingEvidence,
    setOverview,
    setTrend,
    setRole,
    setSession,
    setCurrentTimeMs,
    setMessage,
    setReport,
    setAuditLogs,
    setAuditTotal,
    setAuditNextOffset,
    setReleaseReadiness,
    setHealthReport,
    setInfrastructureTopology,
    setSyncSummary,
    setLastSyncedAt,
    setBusy,
    setEditingWorkOrder,
    setEditingEvidence,
    setEditingWorkOrderSource,
    setControlExecutionRecords
  });

  useEffect(() => {
    if (apiTokenReady) void actions.refresh();
  }, [apiTokenReady, headers]);

  useEffect(() => {
    if (apiTokenReady) void actions.refreshTrend(selectedPointId);
  }, [apiTokenReady, headers, selectedPointId]);

  function focusActiveModule() {
    window.requestAnimationFrame(() => {
      const target = document.querySelector<HTMLElement>(".grid-dashboard");
      if (!target) return;
      target.scrollIntoView({
        behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
        block: "start"
      });
      target.setAttribute("tabindex", "-1");
      target.focus({ preventScroll: true });
    });
  }

  function navigateToOpsSection(sectionId: string, scenarioId?: OpsDeliveryScenarioId) {
    updateNavigation({ section: sectionId, scenario: scenarioId ?? activeScenario }, "push");
    focusActiveModule();
  }

  function selectWorkspace(workspaceId: OpsWorkspaceId) {
    const workspace = getWorkspaceById(workspaceId);
    setMessage(`已切换到「${workspace.title}」：${workspace.guidance}`);
    updateNavigation({ workspace: workspaceId, section: workspace.defaultSection }, "push");
    focusActiveModule();
  }

  function selectDeliveryScenario(scenarioId: OpsDeliveryScenarioId) {
    const scenario = getDeliveryScenarioById(scenarioId);
    setMessage(`已进入「${scenario.title}」交付路径：${scenario.intent}`);
    updateNavigation({ workspace: scenario.workspaceId, section: scenario.entrySection, scenario: scenarioId }, "push");
    focusActiveModule();
  }

  function selectPointAndFocusMonitoring(pointId: string) {
    setSelectedPointId(pointId);
    navigateToOpsSection("monitoring");
  }

  function focusTwinAlarms(device: HologramDeviceNode) {
    const context = buildTwinFocusContext(device, overview.alarms, overview.workOrders);
    setFocusedAlarmIds(context.alarmIds);
    setFocusedDomains(context.domains);
    setMessage(`数字孪生定位：${device.zh} 匹配 ${context.matchedAlarmIds.length} 条告警，已跳转到告警中心。`);
    navigateToOpsSection("alarms");
  }

  function focusTwinWorkOrders(device: HologramDeviceNode) {
    const context = buildTwinFocusContext(device, overview.alarms, overview.workOrders);
    const primaryWorkOrder = context.primaryWorkOrderId ? overview.workOrders.find((order) => order.id === context.primaryWorkOrderId) : null;
    setFocusedAlarmIds(context.alarmIds);
    setFocusedDomains(context.domains);
    setWoDomain(context.primaryDomain);
    setWoIncludeClosed(true);
    if (primaryWorkOrder) actions.openWorkOrderEditor(primaryWorkOrder, "twin");
    setMessage(
      primaryWorkOrder
        ? `数字孪生定位：${device.zh} 匹配 ${context.matchedWorkOrderIds.length} 个工单，已打开 ${primaryWorkOrder.id} 证据面板。`
        : `数字孪生定位：${device.zh} 匹配 ${context.matchedWorkOrderIds.length} 个工单，已按 ${context.domains.join(" / ")} 过滤工单闭环。`
    );
    navigateToOpsSection("workorders");
  }

  const editingReviewReason = editingWorkOrder ? actions.submitReviewReason(editingWorkOrder, editingEvidence, busy) : "";
  const editingEvidenceLocked = editingWorkOrder?.status === "closed";
  const releaseStatus = releaseReadiness?.summary.status ?? "warn";
  const p0RiskCount = overview.capacities.filter((item) => item.severity === "P0").length;
  const openWorkOrderCount = overview.workOrders.filter((order) => order.status !== "closed").length;
  const activeS1Count = overview.alarms.filter((alarm) => alarm.status === "active" && alarm.level === "S1").length;
  const activeS2Count = overview.alarms.filter((alarm) => alarm.status === "active" && alarm.level === "S2").length;
  const activeS3PlusCount = overview.alarms.filter((alarm) => alarm.status === "active" && (alarm.level === "S3" || alarm.level === "S4")).length;
  const pendingWorkOrderCount = overview.workOrders.filter((order) => order.status === "open" || order.status === "in_progress").length;
  const closedWorkOrderCount = overview.workOrders.filter((order) => order.status === "closed").length;
  const dailyEnergyKwh = Math.round(overview.metrics.itLoadMw * overview.metrics.pue * 24 * 1000);
  const availableCapacityMw = Math.max(0, overview.site.itCapacityMw - overview.metrics.itLoadMw).toFixed(2);
  const onlinePointRate = overview.inventory.points > 0
    ? Math.max(90, Math.min(99.9, 100 - overview.metrics.activeAlarms / Math.max(1, overview.inventory.points) * 100)).toFixed(1)
    : "0.0";
  const topAlarmAssets = useMemo(() => {
    const assetCounts = new Map<string, { id: string; label: string; count: number; serious: number }>();
    overview.alarms.forEach((alarm) => {
      const current = assetCounts.get(alarm.assetId) ?? { id: alarm.assetId, label: alarm.assetId.replaceAll("-", " ").toUpperCase(), count: 0, serious: 0 };
      current.count += 1;
      if (alarm.level === "S1" || alarm.level === "S2") current.serious += 1;
      assetCounts.set(alarm.assetId, current);
    });
    return Array.from(assetCounts.values()).sort((assetA, assetB) => assetB.count - assetA.count || assetB.serious - assetA.serious).slice(0, 5);
  }, [overview.alarms]);
  const commandTime = currentTimeMs === 0 ? "--" : new Date(currentTimeMs).toLocaleString("zh-CN", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit"
  });
  const viewModel: OpsConsoleViewModel = {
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
    deliveryQuality,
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
    workOrderFilters: { query: woQuery, status: woStatus, domain: woDomain, severity: woSeverity, includeClosed: woIncludeClosed },
    auditFilters: { actor: auditActor, role: auditRole, action: auditAction, targetId: auditTargetId, requestId: auditRequestId, tenantId: auditTenantId, sinceHours: auditSinceHours },
    controlTicketIds,
    controlSecondApprovers,
    controlExecutionRecords,
    activeS1Count,
    activeS2Count,
    activeS3PlusCount,
    pendingWorkOrderCount,
    closedWorkOrderCount,
    dailyEnergyKwh,
    availableCapacityMw,
    topAlarmAssets
  };
  const runAction = (action: Promise<unknown>) => void action.catch((error) => setMessage(error instanceof Error ? error.message : String(error)));
  const handlers: OpsActionHandlers = {
    selectSection: navigateToOpsSection,
    selectPoint: selectPointAndFocusMonitoring,
    changeWorkOrderFilter: (patch) => {
      if (patch.query !== undefined) setWoQuery(patch.query);
      if (patch.status !== undefined) setWoStatus(patch.status);
      if (patch.domain !== undefined) setWoDomain(patch.domain);
      if (patch.severity !== undefined) setWoSeverity(patch.severity);
      if (patch.includeClosed !== undefined) setWoIncludeClosed(patch.includeClosed);
    },
    changeAuditFilter: (patch) => {
      if (patch.actor !== undefined) setAuditActor(patch.actor);
      if (patch.role !== undefined) setAuditRole(patch.role);
      if (patch.action !== undefined) setAuditAction(patch.action);
      if (patch.targetId !== undefined) setAuditTargetId(patch.targetId);
      if (patch.requestId !== undefined) setAuditRequestId(patch.requestId);
      if (patch.tenantId !== undefined) setAuditTenantId(patch.tenantId);
      if (patch.sinceHours !== undefined) setAuditSinceHours(patch.sinceHours);
    },
    focusTwinAlarms,
    focusTwinWorkOrders,
    ackAlarm: (alarm) => runAction(actions.ackAlarm(alarm)),
    createWorkOrder: (alarm) => runAction(actions.createWorkOrder(alarm)),
    createRecommendation: (alarm) => runAction(actions.createRecommendation(alarm)),
    approveRecommendation: (recommendation) => runAction(actions.approveRecommendation(recommendation)),
    executeRecommendation: (recommendation) => runAction(actions.executeRecommendation(recommendation, controlTicketIds[recommendation.id] ?? defaultControlTicketId(recommendation), controlSecondApprovers[recommendation.id] ?? "")),
    changeControlTicket: (id, value) => setControlTicketIds((prev) => ({ ...prev, [id]: value })),
    changeControlSecondApprover: (id, value) => setControlSecondApprovers((prev) => ({ ...prev, [id]: value })),
    startWorkOrder: (order) => runAction(actions.startWorkOrder(order)),
    closeWorkOrder: (order) => runAction(actions.closeWorkOrder(order)),
    openWorkOrderEditor: actions.openWorkOrderEditor,
    closeWorkOrderEditor: actions.closeWorkOrderEditor,
    toggleEditingEvidence: actions.toggleEditingEvidence,
    saveWorkOrderEvidence: () => runAction(actions.saveWorkOrderEvidence()),
    submitWorkOrderReview: () => runAction(actions.submitWorkOrderReview()),
    generateReport: (type) => runAction(actions.generateReport(type)),
    exportReportMarkdown: () => runAction(actions.exportReportMarkdown()),
    syncArchive: () => runAction(actions.syncArchive()),
    importFile: (kind, file) => runAction(actions.importFile(kind, file)),
    exportDeliveryPackageManifest: () => runAction(actions.exportDeliveryPackageManifest()),
    exportReleaseAcceptanceChecklist: () => runAction(actions.exportReleaseAcceptanceChecklist()),
    exportDeliveryActionPlan: () => runAction(actions.exportDeliveryActionPlan()),
    exportOperationsSop: () => runAction(actions.exportOperationsSop()),
    exportControlRollbackSop: () => runAction(actions.exportControlRollbackSop()),
    exportAuditCsv: () => runAction(actions.exportAuditCsv()),
    loadMoreAudit: () => runAction(actions.loadMoreAudit()),
    refresh: (options) => runAction(actions.refresh(options))
  };
  const editing: OpsEditingState = {
    workOrder: editingWorkOrder,
    evidence: editingEvidence,
    source: editingWorkOrderSource,
    locked: editingEvidenceLocked,
    reviewReason: editingReviewReason
  };
  const workOrderReasons: OpsWorkOrderReasons = {
    start: (order) => actions.startWorkOrderReason(order, busy),
    close: (order) => actions.closeWorkOrderReason(order, busy)
  };

  return (
    <div className={`shell ${sidebarCollapsed ? "sidebar-collapsed" : ""}`}>
      <OpsSidebar
        releaseStatus={releaseStatus}
        activeAlarms={overview.metrics.activeAlarms}
        p0RiskCount={p0RiskCount}
        openWorkOrderCount={openWorkOrderCount}
        pendingRecommendationCount={overview.metrics.pendingRecommendations}
        lastSyncedAt={lastSyncedAt}
        computeModuleCount={infrastructureTopology?.summary.computeModules ?? 0}
        pue={overview.metrics.pue}
        pueTarget={overview.site.pueTarget}
        role={role}
        activeSection={activeSection}
        onSectionSelect={navigateToOpsSection}
      />

      <main className="main">
        <CommandTopbar
          commandTime={commandTime}
          role={role}
          busy={busy}
          connected={Boolean(session)}
          sidebarCollapsed={sidebarCollapsed}
          onSidebarToggle={() => setSidebarCollapsed((value) => !value)}
          onOpenConnection={() => setConnectionDrawerOpen(true)}
          onRefresh={() => runAction(actions.refresh({ announce: true }))}
          onGenerateReport={() => runAction(actions.generateReport("daily"))}
        />
        <OpsContextBar activeWorkspace={activeWorkspace} activeScenario={activeScenario} activeSection={activeSection} expanded={contextExpanded} onWorkspaceSelect={selectWorkspace} onScenarioSelect={selectDeliveryScenario} onSectionSelect={navigateToOpsSection} onExpandedChange={setContextExpanded} />
        {activeSection === "overview" ? (
          <>
            <OverviewHero overview={overview} />
            <CommandKpiStrip overview={overview} onlinePointRate={onlinePointRate} openWorkOrderCount={openWorkOrderCount} />
          </>
        ) : null}
        <div className="status-message-card">
          <div>{message}</div>
          <div className="muted mt-2 text-xs">
            Data Sync / 数据同步：
            {lastSyncedAt ? ` ${new Date(lastSyncedAt).toLocaleString("zh-CN")} · 告警规则 ${syncSummary?.generatedAlarms ?? 0} · 机柜容量 ${syncSummary?.generatedCapacityRisks ?? 0}` : " 正在等待首次同步"}
          </div>
        </div>
        <OpsConsoleMainSections
          viewModel={viewModel}
          handlers={handlers}
          editing={editing}
          workOrderReasons={workOrderReasons}
          activeSection={activeSection}
        />
        <OpsStatusFooter overview={overview} activeS1Count={activeS1Count} activeS2Count={activeS2Count} activeS3PlusCount={activeS3PlusCount} commandTime={commandTime} />
        <ConnectionDrawer
          open={connectionDrawerOpen}
          apiToken={apiToken}
          role={role}
          session={session}
          onApiTokenChange={setApiToken}
          onRoleChange={setRole}
          onClose={() => setConnectionDrawerOpen(false)}
        />
      </main>
    </div>
  );
}
