import { NextResponse } from "next/server";
import { apiError } from "@/lib/api-errors";
import { requireReadAccess, resolveApiRequestContext } from "@/lib/api-security";
import { getState } from "@/lib/store";

export async function GET(request: Request) {
  const context = resolveApiRequestContext(request);
  const securityError = requireReadAccess(context, "telemetry.trend");
  if (securityError) return securityError;

  const { searchParams } = new URL(request.url);
  const pointId = searchParams.get("pointId") ?? "pt-rack-a01-power";
  const state = getState();
  const point = state.points.find((item) => item.id === pointId);
  if (!point) return apiError("遥测点位不存在", "TELEMETRY_POINT_NOT_FOUND", 404, { pointId });
  const samples = state.telemetry
    .filter((sample) => sample.pointId === pointId)
    .sort((a, b) => a.timestamp.localeCompare(b.timestamp));

  return NextResponse.json({ point, samples });
}
