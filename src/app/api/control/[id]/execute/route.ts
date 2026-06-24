import { NextResponse } from "next/server";
import { requireRole, resolveApiRequestContext } from "@/lib/api-security";
import { apiError } from "@/lib/api-errors";
import { executeControlDryRun, executeExternalControlAdapter } from "@/lib/control-gateway";
import { auditFromContext, getState } from "@/lib/store";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const requestContext = resolveApiRequestContext(request);
  const securityError = requireRole(requestContext, ["manager"], "control.recommendation.execute");
  if (securityError) return securityError;

  const { id } = await context.params;
  const state = getState();
  const recommendation = state.recommendations.find((item) => item.id === id);
  if (!recommendation) return apiError("Recommendation not found", "RECOMMENDATION_NOT_FOUND", 404);
  if (recommendation.status !== "approved") {
    return apiError("Recommendation must be approved before execution", "INVALID_RECOMMENDATION_STATUS", 409, {
      status: recommendation.status,
      requiredStatus: "approved"
    });
  }

  const payload = await request.json().catch(() => ({})) as { ticketId?: string; secondApprover?: string };
  const controlRequest = { recommendation, role: requestContext.role, actor: requestContext.actor, ticketId: payload.ticketId, secondApprover: payload.secondApprover };
  const gatewayResult = process.env.CONTROL_GATEWAY_MODE === "external-adapter"
    ? await executeExternalControlAdapter(controlRequest, state)
    : executeControlDryRun(controlRequest, state);
  if (gatewayResult.status === "blocked") {
    return apiError(gatewayResult.message, "CONTROL_GATEWAY_BLOCKED", 409, gatewayResult.evidence);
  }

  auditFromContext(requestContext, "control.recommendation.execute", id, {
    title: recommendation.title,
    gateway: gatewayResult.mode,
    result: recommendation.executionResult,
    evidence: gatewayResult.evidence
  });

  return NextResponse.json({ recommendation, gateway: gatewayResult });
}
