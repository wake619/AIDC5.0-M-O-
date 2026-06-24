import { NextResponse } from "next/server";
import { requireReadAccess, resolveApiRequestContext } from "@/lib/api-security";
import { computeReleaseReadiness } from "@/lib/release-readiness";

export async function GET(request: Request) {
  const context = resolveApiRequestContext(request);
  const securityError = requireReadAccess(context, "release.readiness");
  if (securityError) return securityError;
  return NextResponse.json(computeReleaseReadiness());
}
