import { NextResponse } from "next/server";
import { auditQuerySchema } from "@/lib/api-contracts";
import { apiError, zodDetails } from "@/lib/api-errors";
import { requireRole, resolveApiRequestContext } from "@/lib/api-security";
import { filterAuditLogs } from "@/lib/audit-policy";
import { getState } from "@/lib/store";

export async function GET(request: Request) {
  const requestContext = resolveApiRequestContext(request);
  const securityError = requireRole(requestContext, ["engineer", "manager"], "audit.query");
  if (securityError) return securityError;

  const url = new URL(request.url);
  const parsed = auditQuerySchema.safeParse(Object.fromEntries(url.searchParams));
  if (!parsed.success) return apiError("Invalid audit query", "INVALID_AUDIT_QUERY", 400, zodDetails(parsed.error));

  const query = parsed.data;
  const filtered = filterAuditLogs(getState().auditLogs, query);

  const total = filtered.length;
  const items = filtered.slice(query.offset, query.offset + query.limit);
  const nextOffset = query.offset + items.length < total ? query.offset + items.length : null;

  return NextResponse.json({
    items,
    total,
    offset: query.offset,
    limit: query.limit,
    nextOffset
  });
}
