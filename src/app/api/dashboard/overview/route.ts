import { NextResponse } from "next/server";
import { requireReadAccess, resolveApiRequestContext } from "@/lib/api-security";
import { getDashboardSnapshot } from "@/lib/store";

export async function GET(request: Request) {
  const context = resolveApiRequestContext(request);
  const securityError = requireReadAccess(context, "dashboard.overview");
  if (securityError) return securityError;
  return NextResponse.json(getDashboardSnapshot());
}
