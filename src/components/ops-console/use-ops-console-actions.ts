"use client";

import type { Dispatch, MutableRefObject, SetStateAction } from "react";
import { downloadBlob, downloadDeliveryArtifact, formatApiError, type ApiErrorResponse, type OpsApiClient } from "./ops-console-api";
import type { AuditQueryResponse, ControlExecutionResponse, GeneratedReportPayload, ReleaseReadinessPayload, TrendPayload } from "./types";
import { defaultControlTicketId } from "@/lib/control-execution-form";
import type { ControlExecutionRecord } from "@/lib/control-execution-evidence";
import type { DashboardSyncSummary } from "@/lib/dashboard-sync";
import type { HealthReport } from "@/lib/health-readiness";
import type { InfrastructureTopology } from "@/lib/infrastructure-topology";
import { allowedNextStatuses, missingEvidence, missingEvidenceFromSubmission } from "@/lib/work-order-policy";
import type { AlarmEvent, AuditLog, ControlRecommendation, DashboardOverview, Report, UserRole, WorkOrder } from "@/lib/types";

interface DashboardSyncPayload {
  summary: DashboardSyncSummary;
  overview: DashboardOverview;
}

interface UseOpsConsoleActionsOptions {
  apiClient: OpsApiClient;
  trackedHeaders: (contentType?: boolean) => HeadersInit;
  refreshAbortRef: MutableRefObject<AbortController | null>;
  refreshSequenceRef: MutableRefObject<number>;
  trendAbortRef: MutableRefObject<AbortController | null>;
  overview: DashboardOverview;
  role: UserRole;
  selectedPointId: string;
  report: GeneratedReportPayload | null;
  auditNextOffset: number | null;
  auditFilters: {
    actor: string;
    role: UserRole | "";
    action: string;
    targetId: string;
    requestId: string;
    tenantId: string;
    sinceHours: number;
  };
  deliveryPackageId: string;
  releaseAcceptanceChecklistId: string;
  operationsSopId: string;
  editingWorkOrder: WorkOrder | null;
  editingEvidence: string[];
  setOverview: Dispatch<SetStateAction<DashboardOverview>>;
  setTrend: Dispatch<SetStateAction<TrendPayload>>;
  setRole: Dispatch<SetStateAction<UserRole>>;
  setSession: Dispatch<SetStateAction<import("./types").ApiSessionPayload | null>>;
  setCurrentTimeMs: Dispatch<SetStateAction<number>>;
  setMessage: Dispatch<SetStateAction<string>>;
  setReport: Dispatch<SetStateAction<GeneratedReportPayload | null>>;
  setAuditLogs: Dispatch<SetStateAction<AuditLog[]>>;
  setAuditTotal: Dispatch<SetStateAction<number>>;
  setAuditNextOffset: Dispatch<SetStateAction<number | null>>;
  setReleaseReadiness: Dispatch<SetStateAction<ReleaseReadinessPayload | null>>;
  setHealthReport: Dispatch<SetStateAction<HealthReport | null>>;
  setInfrastructureTopology: Dispatch<SetStateAction<InfrastructureTopology | null>>;
  setSyncSummary: Dispatch<SetStateAction<DashboardSyncSummary | null>>;
  setLastSyncedAt: Dispatch<SetStateAction<string | null>>;
  setBusy: Dispatch<SetStateAction<boolean>>;
  setEditingWorkOrder: Dispatch<SetStateAction<WorkOrder | null>>;
  setEditingEvidence: Dispatch<SetStateAction<string[]>>;
  setEditingWorkOrderSource: Dispatch<SetStateAction<"twin" | null>>;
  setControlExecutionRecords: Dispatch<SetStateAction<Record<string, ControlExecutionRecord>>>;
}

export function useOpsConsoleActions(options: UseOpsConsoleActionsOptions) {
  const {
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
    auditFilters,
    deliveryPackageId,
    releaseAcceptanceChecklistId,
    operationsSopId,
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
  } = options;

  function buildAuditQuery(limit = 50) {
    const params = new URLSearchParams();
    params.set("limit", String(limit));
    if (auditFilters.actor.trim()) params.set("actor", auditFilters.actor.trim());
    if (auditFilters.role) params.set("role", auditFilters.role);
    if (auditFilters.action.trim()) params.set("action", auditFilters.action.trim());
    if (auditFilters.targetId.trim()) params.set("targetId", auditFilters.targetId.trim());
    if (auditFilters.requestId.trim()) params.set("requestId", auditFilters.requestId.trim());
    if (auditFilters.tenantId.trim()) params.set("tenantId", auditFilters.tenantId.trim());
    if (auditFilters.sinceHours > 0) params.set("since", new Date(Date.now() - auditFilters.sinceHours * 60 * 60 * 1000).toISOString());
    return params;
  }

  async function fetchAuditPage(offset = 0, limit = 50) {
    const params = buildAuditQuery(limit);
    params.set("offset", String(offset));
    const res = await fetch(`/api/audit?${params.toString()}`, { headers: trackedHeaders() });
    if (!res.ok) {
      const payload = (await res.json().catch(() => ({}))) as { error?: string };
      setMessage(payload.error || `审计日志读取失败（HTTP ${res.status}）`);
      return { items: [], total: 0, offset, limit, nextOffset: null };
    }
    return res.json() as Promise<AuditQueryResponse>;
  }

  async function refresh(options: { announce?: boolean } = {}) {
    refreshAbortRef.current?.abort();
    const abortController = new AbortController();
    refreshAbortRef.current = abortController;
    const sequence = ++refreshSequenceRef.current;
    setCurrentTimeMs(Date.now());
    try {
      const nextSession = await apiClient.requestJson<import("./types").ApiSessionPayload>("/api/session", {
        label: "身份校验",
        signal: abortController.signal
      });
      if (sequence !== refreshSequenceRef.current) return;
      setSession(nextSession);
      if (role !== nextSession.role) setRole(nextSession.role);

      const syncPayload = await apiClient.requestJson<DashboardSyncPayload>("/api/dashboard/sync", {
        method: nextSession.role === "viewer" ? "GET" : "POST",
        label: "数据同步",
        signal: abortController.signal
      });
      const auditPromise = nextSession.role === "viewer"
        ? Promise.resolve<AuditQueryResponse>({ items: [], total: 0, offset: 0, limit: 50, nextOffset: null })
        : fetchAuditPage(0, 50);
      const [nextAudit, nextReadiness, nextTopology, nextHealth] = await Promise.all([
        auditPromise,
        apiClient.requestJson<ReleaseReadinessPayload>("/api/release/readiness", { label: "发布就绪读取", signal: abortController.signal }),
        apiClient.requestJson<InfrastructureTopology>("/api/infrastructure/topology", { label: "基础设施拓扑读取", signal: abortController.signal }),
        apiClient.requestJson<HealthReport>("/api/health", { label: "健康检查", authenticated: false, signal: abortController.signal })
      ]);
      if (sequence !== refreshSequenceRef.current) return;
      setOverview(syncPayload.overview);
      setSyncSummary(syncPayload.summary);
      setLastSyncedAt(syncPayload.summary.generatedAt);
      setAuditLogs(nextAudit.items);
      setAuditTotal(nextAudit.total);
      setAuditNextOffset(nextAudit.nextOffset);
      setReleaseReadiness(nextReadiness);
      setInfrastructureTopology(nextTopology);
      setHealthReport(nextHealth);
      if (options.announce) {
        setMessage(
          nextSession.role === "viewer"
            ? "只读数据刷新完成，未执行规则同步或状态写入。"
            : `数据同步完成：告警 ${syncPayload.summary.addedAlarms} 新增 / ${syncPayload.summary.updatedAlarms} 更新，容量风险 ${syncPayload.summary.addedCapacityRisks} 新增 / ${syncPayload.summary.updatedCapacityRisks} 更新。`
        );
      }
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
      setSession(null);
      setMessage(error instanceof Error ? error.message : "数据刷新失败");
      try {
        const nextHealth = await apiClient.requestJson<HealthReport>("/api/health", { label: "健康检查", authenticated: false });
        if (sequence === refreshSequenceRef.current) setHealthReport(nextHealth);
      } catch {
        if (sequence === refreshSequenceRef.current) setHealthReport(null);
      }
    }
  }

  async function refreshTrend(pointId = selectedPointId) {
    trendAbortRef.current?.abort();
    const abortController = new AbortController();
    trendAbortRef.current = abortController;
    try {
      const next = await apiClient.requestJson<TrendPayload>(`/api/telemetry/trends?pointId=${encodeURIComponent(pointId)}`, {
        label: "遥测读取",
        signal: abortController.signal
      });
      setTrend(next);
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
      setMessage(error instanceof Error ? error.message : "遥测读取失败");
      setTrend({ samples: [] });
    }
  }

  async function mutate<TPayload = ApiErrorResponse>(label: string, action: () => Promise<Response>, onSuccess?: (body: TPayload) => void) {
    setBusy(true);
    try {
      const response = await action();
      const body = (await response.json().catch(() => ({}))) as ApiErrorResponse | TPayload;
      if (!response.ok) {
        setMessage(formatApiError(label, response, body as ApiErrorResponse));
        return false;
      }
      onSuccess?.(body as TPayload);
      setMessage(`${label}完成。`);
      await refresh();
      await refreshTrend();
      return true;
    } finally {
      setBusy(false);
    }
  }

  function patchWorkOrder(id: string, patch: Record<string, unknown>) {
    return fetch(`/api/work-orders/${id}`, { method: "PATCH", headers: trackedHeaders(), body: JSON.stringify(patch) });
  }

  function closeWorkOrderEditor() {
    setEditingWorkOrder(null);
    setEditingEvidence([]);
    setEditingWorkOrderSource(null);
  }

  return {
    refresh,
    refreshTrend,
    loadMoreAudit: async () => {
      if (auditNextOffset === null) return;
      const next = await fetchAuditPage(auditNextOffset, 50);
      setAuditLogs((prev) => [...prev, ...next.items]);
      setAuditTotal(next.total);
      setAuditNextOffset(next.nextOffset);
    },
    exportAuditCsv: async () => {
      const params = buildAuditQuery(5000);
      const res = await fetch(`/api/audit/export?${params.toString()}`, { headers: trackedHeaders() });
      if (!res.ok) {
        const payload = (await res.json().catch(() => ({}))) as ApiErrorResponse;
        throw new Error(formatApiError("审计导出", res, payload));
      }
      await downloadBlob(res, `aidc-audit-${new Date().toISOString().slice(0, 19).replaceAll(":", "-")}.csv`);
    },
    exportDeliveryPackageManifest: async () => {
      await downloadDeliveryArtifact("/api/delivery/package?artifact=manifest", `${deliveryPackageId}.json`, trackedHeaders());
      setMessage("交付包清单已由后端生成并开始下载。");
    },
    exportReleaseAcceptanceChecklist: async () => {
      await downloadDeliveryArtifact("/api/delivery/package?artifact=acceptance&format=markdown", `${releaseAcceptanceChecklistId}.md`, trackedHeaders());
      setMessage("内部上线验收清单已由后端生成并开始下载。");
    },
    exportDeliveryActionPlan: async () => {
      await downloadDeliveryArtifact("/api/delivery/package?artifact=action-plan&format=markdown", `${deliveryPackageId}-action-plan.md`, trackedHeaders());
      setMessage("交付行动计划已由后端生成并开始下载。");
    },
    exportOperationsSop: async () => {
      await downloadDeliveryArtifact("/api/delivery/package?artifact=sop&format=markdown", `${operationsSopId}.md`, trackedHeaders());
      setMessage("发布前值班 SOP 已由后端生成并开始下载。");
    },
    exportControlRollbackSop: async () => {
      await downloadDeliveryArtifact("/api/delivery/package?artifact=rollback-sop&format=markdown", `${deliveryPackageId}-control-rollback-sop.md`, trackedHeaders());
      setMessage("外部控制失败/超时回滚 SOP 已由后端生成并开始下载。");
    },
    ackAlarm: (alarm: AlarmEvent) => mutate("告警确认", () => fetch(`/api/alarms/${alarm.id}/ack`, { method: "POST", headers: trackedHeaders() })),
    createWorkOrder: (alarm: AlarmEvent) =>
      mutate("工单创建", () =>
        fetch("/api/work-orders", {
          method: "POST",
          headers: trackedHeaders(),
          body: JSON.stringify({
            alarmId: alarm.id,
            evidenceRequired: ["容量台账", "点表/联动矩阵", "现场复核记录"],
            closeCondition: "证据齐套、风险复核通过、报告归档。"
          })
        })
      ),
    startWorkOrderReason: (order: WorkOrder, busy: boolean) => {
      if (busy) return "系统处理中";
      if (role === "viewer") return "Viewer 仅允许查看";
      if (!allowedNextStatuses(order.status).includes("in_progress")) return order.status === "closed" ? "工单已关闭" : `当前状态仅允许：${allowedNextStatuses(order.status).join(" / ") || "无"}`;
      return "";
    },
    closeWorkOrderReason: (order: WorkOrder, busy: boolean) => {
      const missing = missingEvidence(order);
      if (busy) return "系统处理中";
      if (role !== "manager") return "只有 manager 可关闭";
      if (order.status !== "pending_review") return `需先进入 pending_review，当前为 ${order.status}`;
      if (missing.length) return `缺少：${missing.join("、")}`;
      return "";
    },
    submitReviewReason: (order: WorkOrder, evidence: string[], busy: boolean) => {
      const missing = missingEvidenceFromSubmission(order, evidence);
      if (busy) return "系统处理中";
      if (order.status === "closed") return "工单已关闭";
      if (!allowedNextStatuses(order.status).includes("pending_review")) return `当前状态仅允许：${allowedNextStatuses(order.status).join(" / ") || "无"}`;
      if (missing.length) return `缺少：${missing.join("、")}`;
      return "";
    },
    openWorkOrderEditor: (order: WorkOrder, source: "twin" | null = null) => {
      if (role === "viewer") {
        setMessage("Viewer 仅允许查看工单，不能更新证据。");
        return;
      }
      setEditingWorkOrder(order);
      setEditingEvidence(order.evidenceSubmitted ?? []);
      setEditingWorkOrderSource(source);
    },
    closeWorkOrderEditor,
    saveWorkOrderEvidence: async () => {
      if (!editingWorkOrder) return;
      const ok = await mutate("证据更新", () => patchWorkOrder(editingWorkOrder.id, { evidenceSubmitted: editingEvidence }));
      if (ok) closeWorkOrderEditor();
    },
    submitWorkOrderReview: async () => {
      if (!editingWorkOrder) return;
      const ok = await mutate("提交复核", () => patchWorkOrder(editingWorkOrder.id, { evidenceSubmitted: editingEvidence, status: "pending_review" }));
      if (ok) closeWorkOrderEditor();
    },
    toggleEditingEvidence: (item: string) => setEditingEvidence((prev) => (prev.includes(item) ? prev.filter((x) => x !== item) : [...prev, item])),
    closeWorkOrder: (order: WorkOrder) => mutate("工单关闭", () => patchWorkOrder(order.id, { status: "closed" })),
    startWorkOrder: (order: WorkOrder) => mutate("工单开始处理", () => patchWorkOrder(order.id, { status: "in_progress" })),
    createRecommendation: (alarm?: AlarmEvent) =>
      mutate("控制建议生成", () =>
        fetch("/api/control/recommendations", {
          method: "POST",
          headers: trackedHeaders(),
          body: JSON.stringify({ alarmId: alarm?.id })
        })
      ),
    approveRecommendation: (recommendation: ControlRecommendation) => mutate("控制建议审批", () => fetch(`/api/control/${recommendation.id}/approve`, { method: "POST", headers: trackedHeaders() })),
    executeRecommendation: (recommendation: ControlRecommendation, ticketId: string, secondApprover: string) =>
      mutate<ControlExecutionResponse>(
        "模拟控制执行",
        () =>
          fetch(`/api/control/${recommendation.id}/execute`, {
            method: "POST",
            headers: trackedHeaders(),
            body: JSON.stringify({ ticketId: ticketId || defaultControlTicketId(recommendation), secondApprover })
          }),
        (body) => setControlExecutionRecords((prev) => ({ ...prev, [recommendation.id]: body.gateway }))
      ),
    generateReport: async (type: Report["type"]) => {
      setBusy(true);
      try {
        const response = await fetch("/api/reports/generate", {
          method: "POST",
          headers: trackedHeaders(),
          body: JSON.stringify({ type })
        });
        const payload = await response.json();
        if (!response.ok) {
          setMessage(formatApiError("报告生成", response, payload as ApiErrorResponse));
          return;
        }
        setReport(payload);
        setMessage(`${payload.report.title} 已生成。`);
        await refresh();
      } finally {
        setBusy(false);
      }
    },
    exportReportMarkdown: async () => {
      if (!report?.report.id) {
        setMessage("请先生成报告，再导出 Markdown 文件。");
        return;
      }
      await downloadDeliveryArtifact(`/api/reports/${encodeURIComponent(report.report.id)}/download`, `${report.report.id}.md`, trackedHeaders());
      setMessage("报告 Markdown 已由后端生成并开始下载。");
    },
    syncArchive: () => {
      if (!report?.report.id) return Promise.resolve(false);
      return mutate("本地归档", () =>
        fetch("/api/archive/sync", {
          method: "POST",
          headers: trackedHeaders(),
          body: JSON.stringify({ reportId: report.report.id })
        })
      );
    },
    importFile: async (kind: "assets" | "points", file?: File) => {
      if (!file) return;
      setBusy(true);
      try {
        const body = await apiClient.uploadTabularFile<{ imported: number }>(`/api/import/${kind}`, file, "数据导入");
        setMessage(`导入完成：${body.imported} 条记录。`);
        await refresh();
      } catch (error) {
        setMessage(error instanceof Error ? error.message : "数据导入失败");
      } finally {
        setBusy(false);
      }
    }
  };
}
