import { auditQuerySchema } from "@/lib/api-contracts";
import { apiError, zodDetails } from "@/lib/api-errors";
import { requireRole, resolveApiRequestContext } from "@/lib/api-security";
import { escapeCsvCell, filterAuditLogs } from "@/lib/audit-policy";
import { auditFromContext, getState } from "@/lib/store";

export async function GET(request: Request) {
  const requestContext = resolveApiRequestContext(request);
  const securityError = requireRole(requestContext, ["manager"], "audit.export");
  if (securityError) return securityError;

  const url = new URL(request.url);
  const parsed = auditQuerySchema.safeParse(Object.fromEntries(url.searchParams));
  if (!parsed.success) return apiError("Invalid audit export query", "INVALID_AUDIT_EXPORT_QUERY", 400, zodDetails(parsed.error));

  const query = parsed.data;
  const rows = filterAuditLogs(getState().auditLogs, query).slice(query.offset, query.offset + query.limit);

  const header = ["createdAt", "requestId", "tenantId", "tokenId", "authMode", "actor", "role", "action", "targetId", "detail"].map(escapeCsvCell).join(",");
  const lines = rows.map((log) =>
    [
      escapeCsvCell(log.createdAt),
      escapeCsvCell(log.detail.requestId),
      escapeCsvCell(log.detail.tenantId),
      escapeCsvCell(log.detail.tokenId),
      escapeCsvCell(log.detail.authMode),
      escapeCsvCell(log.actor),
      escapeCsvCell(log.role),
      escapeCsvCell(log.action),
      escapeCsvCell(log.targetId),
      escapeCsvCell(log.detail)
    ].join(",")
  );

  const csv = [header, ...lines].join("\n") + "\n";
  const timestamp = new Date().toISOString().slice(0, 19).replaceAll(":", "-");
  const filename = `aidc-audit-${timestamp}.csv`;
  auditFromContext(requestContext, "audit.export", filename, {
    exportedRows: rows.length,
    filters: query
  });

  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`
    }
  });
}
