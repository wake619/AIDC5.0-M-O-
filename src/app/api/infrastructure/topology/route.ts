import { NextResponse } from "next/server";
import { requireReadAccess, resolveApiRequestContext } from "@/lib/api-security";
import { getInfrastructureTopology } from "@/lib/store";

export async function GET(request: Request) {
  const context = resolveApiRequestContext(request);
  const securityError = requireReadAccess(context, "infrastructure.topology");
  if (securityError) return securityError;
  return NextResponse.json(getInfrastructureTopology());
}
