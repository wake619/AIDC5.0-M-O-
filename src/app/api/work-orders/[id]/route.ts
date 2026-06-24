import { NextResponse } from "next/server";
import { z } from "zod";
import { apiError, zodDetails } from "@/lib/api-errors";
import { requireRole, requireWriteAccess, resolveApiRequestContext } from "@/lib/api-security";
import { auditFromContext, getState, nowIso } from "@/lib/store";
import { allowedNextStatuses, canTransition, normalizeEvidence, validateEvidence } from "@/lib/work-order-policy";
import type { WorkOrderStatus } from "@/lib/types";

const patchSchema = z.object({
  status: z.enum(["open", "in_progress", "pending_review", "closed"]).optional(),
  evidenceSubmitted: z.array(z.string()).optional()
});

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  const requestContext = resolveApiRequestContext(request);
  const securityError = requireRole(requestContext, ["viewer", "engineer", "manager"], "work_order.read");
  if (securityError) return securityError;

  const { id } = await context.params;
  const workOrder = getState().workOrders.find((item) => item.id === id);
  if (!workOrder) {
    return apiError("工单不存在", "WORK_ORDER_NOT_FOUND", 404);
  }
  return NextResponse.json(workOrder);
}

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  const requestContext = resolveApiRequestContext(request);
  const securityError = requireWriteAccess(requestContext, "work_order.update");
  if (securityError) return securityError;

  const { id } = await context.params;
  const payload = patchSchema.safeParse(await request.json().catch(() => ({})));
  if (!payload.success) {
    return apiError("请求参数非法", "INVALID_WORK_ORDER_PATCH", 400, zodDetails(payload.error));
  }

  const state = getState();
  const workOrder = state.workOrders.find((item) => item.id === id);
  if (!workOrder) {
    return apiError("工单不存在", "WORK_ORDER_NOT_FOUND", 404);
  }

  if (payload.data.evidenceSubmitted) {
    if (workOrder.status === "closed") {
      return apiError("工单已关闭，禁止更新证据", "WORK_ORDER_CLOSED", 400, {
        status: workOrder.status,
        allowedNextStatuses: []
      });
    }
    workOrder.evidenceSubmitted = normalizeEvidence(payload.data.evidenceSubmitted, workOrder.evidenceRequired);
    auditFromContext(requestContext, "work_order.evidence_update", workOrder.id, { evidenceSubmitted: workOrder.evidenceSubmitted });
  }

  if (payload.data.status) {
    const nextStatus = payload.data.status as WorkOrderStatus;
    const prevStatus = workOrder.status;

    if (!canTransition(prevStatus, nextStatus)) {
      return apiError("工单状态流转非法", "INVALID_WORK_ORDER_TRANSITION", 400, {
        from: prevStatus,
        to: nextStatus,
        allowedNextStatuses: allowedNextStatuses(prevStatus)
      });
    }

    if (nextStatus === "closed") {
      const roleError = requireRole(requestContext, ["manager"], "work_order.close");
      if (roleError) {
        return roleError;
      }
      const evidence = validateEvidence(workOrder);
      if (!evidence.ok) {
        return apiError("证据未齐套，无法关闭", "WORK_ORDER_EVIDENCE_INCOMPLETE", 400, {
          missing: evidence.missing,
          allowedNextStatuses: allowedNextStatuses(prevStatus)
        });
      }
      workOrder.status = "closed";
      workOrder.closedAt = nowIso();
      auditFromContext(requestContext, "work_order.close", workOrder.id, { closedAt: workOrder.closedAt });
      return NextResponse.json(workOrder);
    }

    if (nextStatus === "pending_review") {
      const evidence = validateEvidence(workOrder);
      if (!evidence.ok) {
        return apiError("证据未齐套，无法提交复核", "WORK_ORDER_EVIDENCE_INCOMPLETE", 400, {
          missing: evidence.missing,
          allowedNextStatuses: allowedNextStatuses(prevStatus)
        });
      }
    }

    workOrder.status = nextStatus;
    auditFromContext(requestContext, "work_order.status_update", workOrder.id, { from: prevStatus, to: nextStatus });
  }

  return NextResponse.json(workOrder);
}
