import { NextResponse, type NextRequest } from "next/server";
import { createWorkOrderSchema, workOrderQuerySchema } from "@/lib/api-contracts";
import { apiError, zodDetails } from "@/lib/api-errors";
import { requireRole, requireWriteAccess, resolveApiRequestContext } from "@/lib/api-security";
import { auditFromContext, createId, getState, nowIso } from "@/lib/store";
import type { Domain, Severity, WorkOrder } from "@/lib/types";

function normalizeParam(value: string | null) {
  const cleaned = value?.trim();
  return cleaned ? cleaned : null;
}

function clampInt(value: string | null, fallback: number, min: number, max: number) {
  const parsed = value ? Number.parseInt(value, 10) : Number.NaN;
  if (!Number.isFinite(parsed)) return fallback;
  return Math.max(min, Math.min(max, parsed));
}

export async function GET(request: NextRequest) {
  const requestContext = resolveApiRequestContext(request);
  const securityError = requireRole(requestContext, ["viewer", "engineer", "manager"], "work_order.query");
  if (securityError) return securityError;

  const searchParams = request.nextUrl.searchParams;

  const offset = clampInt(searchParams.get("offset"), 0, 0, 10_000);
  const limit = clampInt(searchParams.get("limit"), 200, 1, 200);

  const status = normalizeParam(searchParams.get("status"));
  const domain = normalizeParam(searchParams.get("domain"));
  const severity = normalizeParam(searchParams.get("severity"));
  const assignee = normalizeParam(searchParams.get("assignee"));
  const alarmId = normalizeParam(searchParams.get("alarmId"));
  const q = normalizeParam(searchParams.get("q"))?.toLowerCase() ?? null;
  const includeClosed = normalizeParam(searchParams.get("includeClosed")) === "1";
  const parsedQuery = workOrderQuerySchema.safeParse({
    status: status ?? undefined,
    domain: domain ?? undefined,
    severity: severity ?? undefined
  });
  if (!parsedQuery.success) {
    return apiError("工单查询参数非法", "INVALID_WORK_ORDER_QUERY", 400, zodDetails(parsedQuery.error));
  }

  const hasQuery =
    offset !== 0 ||
    limit !== 200 ||
    status !== null ||
    domain !== null ||
    severity !== null ||
    assignee !== null ||
    alarmId !== null ||
    q !== null ||
    includeClosed;

  const state = getState();
  const filtered = state.workOrders.filter((order) => {
    if (!includeClosed && order.status === "closed") return false;
    if (parsedQuery.data.status && order.status !== parsedQuery.data.status) return false;
    if (parsedQuery.data.domain && order.domain !== parsedQuery.data.domain) return false;
    if (parsedQuery.data.severity && order.severity !== parsedQuery.data.severity) return false;
    if (assignee && !order.assignee.toLowerCase().includes(assignee.toLowerCase())) return false;
    if (alarmId && order.alarmId !== alarmId) return false;
    if (q) {
      const haystack = `${order.id} ${order.title}`.toLowerCase();
      if (!haystack.includes(q)) return false;
    }
    return true;
  });

  if (!hasQuery) {
    return NextResponse.json(filtered);
  }

  const items = filtered.slice(offset, offset + limit);
  const nextOffset = offset + items.length < filtered.length ? offset + items.length : null;
  return NextResponse.json({
    items,
    total: filtered.length,
    offset,
    limit,
    nextOffset
  });
}

export async function POST(request: Request) {
  const requestContext = resolveApiRequestContext(request);
  const securityError = requireWriteAccess(requestContext, "work_order.create");
  if (securityError) return securityError;

  const payload = createWorkOrderSchema.safeParse(await request.json().catch(() => ({})));
  if (!payload.success) {
    return apiError("工单创建参数非法", "INVALID_WORK_ORDER_CREATE", 400, zodDetails(payload.error));
  }

  const state = getState();
  const alarm = payload.data.alarmId ? state.alarms.find((item) => item.id === payload.data.alarmId) : undefined;
  if (payload.data.alarmId && !alarm) {
    return apiError("关联告警不存在", "ALARM_NOT_FOUND", 404, { alarmId: payload.data.alarmId });
  }

  const workOrder: WorkOrder = {
    id: createId("wo"),
    alarmId: alarm?.id,
    title: payload.data.title ?? alarm?.title ?? "AIDC 运维闭环任务",
    domain: (payload.data.domain ?? alarm?.domain ?? "PWR") as Domain,
    severity: (payload.data.severity ?? (alarm?.level === "S1" ? "P0" : "P1")) as Severity,
    status: "open",
    assignee: payload.data.assignee ?? "运维负责人",
    createdAt: nowIso(),
    dueAt: payload.data.dueAt ?? new Date(Date.now() + 4 * 60 * 60 * 1000).toISOString(),
    closeCondition: payload.data.closeCondition ?? "补齐证据、完成复核并归档报告。",
    evidenceRequired: payload.data.evidenceRequired ?? ["现场记录", "复核证据", "处置截图"],
    evidenceSubmitted: []
  };

  state.workOrders.unshift(workOrder);
  auditFromContext(requestContext, "work_order.create", workOrder.id, { title: workOrder.title });

  return NextResponse.json(workOrder, { status: 201 });
}
