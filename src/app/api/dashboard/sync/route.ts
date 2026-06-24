import { NextResponse } from "next/server";
import { requireReadAccess, requireWriteAccess, resolveApiRequestContext } from "@/lib/api-security";
import { readDashboardData, syncDashboardData } from "@/lib/store";

function syncResponse(request: Request, write: boolean) {
  const requestContext = resolveApiRequestContext(request);
  const securityError = write
    ? requireWriteAccess(requestContext, "dashboard.sync")
    : requireReadAccess(requestContext, "dashboard.read");
  if (securityError) return securityError;
  return NextResponse.json(write ? syncDashboardData() : readDashboardData());
}

export async function GET(request: Request) {
  return syncResponse(request, false);
}

export async function POST(request: Request) {
  return syncResponse(request, true);
}
