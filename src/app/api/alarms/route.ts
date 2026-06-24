import { NextResponse } from "next/server";
import { requireReadAccess, resolveApiRequestContext } from "@/lib/api-security";
import { getState } from "@/lib/store";

export async function GET(request: Request) {
  const context = resolveApiRequestContext(request);
  const securityError = requireReadAccess(context, "alarm.query");
  if (securityError) return securityError;
  return NextResponse.json(getState().alarms);
}
