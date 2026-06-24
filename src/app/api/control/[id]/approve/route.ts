import { NextResponse } from "next/server";
import { requireRole, resolveApiRequestContext } from "@/lib/api-security";
import { apiError } from "@/lib/api-errors";
import { auditFromContext, getState, nowIso } from "@/lib/store";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const requestContext = resolveApiRequestContext(request);
  const securityError = requireRole(requestContext, ["manager"], "control.recommendation.approve");
  if (securityError) return securityError;

  const { id } = await context.params;
  const state = getState();
  const recommendation = state.recommendations.find((item) => item.id === id);
  if (!recommendation) return apiError("Recommendation not found", "RECOMMENDATION_NOT_FOUND", 404);
  if (recommendation.status !== "draft") {
    return apiError("Only draft recommendations can be approved", "INVALID_RECOMMENDATION_STATUS", 409, {
      status: recommendation.status,
      requiredStatus: "draft"
    });
  }

  recommendation.status = "approved";
  recommendation.approvedBy = requestContext.actor;
  recommendation.approvedAt = nowIso();
  auditFromContext(requestContext, "control.recommendation.approve", id, { title: recommendation.title });

  return NextResponse.json(recommendation);
}
