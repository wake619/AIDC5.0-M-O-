import { NextResponse } from "next/server";
import { apiError } from "@/lib/api-errors";
import { requireWriteAccess, resolveApiRequestContext } from "@/lib/api-security";
import { auditFromContext, getState, nowIso } from "@/lib/store";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const requestContext = resolveApiRequestContext(request);
  const securityError = requireWriteAccess(requestContext, "alarm.ack");
  if (securityError) return securityError;

  const { id } = await context.params;
  const state = getState();
  const alarm = state.alarms.find((item) => item.id === id);
  if (!alarm) return apiError("Alarm not found", "ALARM_NOT_FOUND", 404, { id });

  alarm.status = "acknowledged";
  alarm.acknowledgedAt = nowIso();
  auditFromContext(requestContext, "alarm.ack", id, { title: alarm.title });

  return NextResponse.json(alarm);
}
