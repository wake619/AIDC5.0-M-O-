import { NextResponse } from "next/server";
import { requireReadAccess, resolveApiRequestContext } from "@/lib/api-security";

export async function GET(request: Request) {
  const context = resolveApiRequestContext(request);
  const securityError = requireReadAccess(context, "session.read");
  if (securityError) return securityError;

  return NextResponse.json({
    actor: context.actor,
    role: context.role,
    tenantId: context.tenantId,
    tokenId: context.tokenId,
    requestId: context.requestId,
    authMode: context.authMode
  });
}
