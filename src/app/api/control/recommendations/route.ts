import { NextResponse } from "next/server";
import { createRecommendationSchema } from "@/lib/api-contracts";
import { apiError, zodDetails } from "@/lib/api-errors";
import { requireRole, requireWriteAccess, resolveApiRequestContext } from "@/lib/api-security";
import { buildRecommendationFromAlarm } from "@/lib/rules";
import { auditFromContext, getState } from "@/lib/store";

export async function GET(request: Request) {
  const requestContext = resolveApiRequestContext(request);
  const securityError = requireRole(requestContext, ["viewer", "engineer", "manager"], "control.recommendation.query");
  if (securityError) return securityError;
  return NextResponse.json(getState().recommendations);
}

export async function POST(request: Request) {
  const requestContext = resolveApiRequestContext(request);
  const securityError = requireWriteAccess(requestContext, "control.recommendation.create");
  if (securityError) return securityError;

  const payload = createRecommendationSchema.safeParse(await request.json().catch(() => ({})));
  if (!payload.success) {
    return apiError("控制建议创建参数非法", "INVALID_RECOMMENDATION_CREATE", 400, zodDetails(payload.error));
  }

  const state = getState();
  if (payload.data.alarmId && !state.alarms.some((item) => item.id === payload.data.alarmId)) {
    return apiError("关联告警不存在", "ALARM_NOT_FOUND", 404, { alarmId: payload.data.alarmId });
  }

  const recommendation = buildRecommendationFromAlarm(payload.data.alarmId);
  state.recommendations.unshift(recommendation);
  auditFromContext(requestContext, "control.recommendation.create", recommendation.id, {
    title: recommendation.title
  });
  return NextResponse.json(recommendation, { status: 201 });
}
