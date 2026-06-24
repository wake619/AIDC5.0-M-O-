import type { AuditLog } from "./types";

export interface AuditQuery {
  offset: number;
  limit: number;
  actor?: string;
  role?: string;
  action?: string;
  targetId?: string;
  requestId?: string;
  tenantId?: string;
  since?: string;
  until?: string;
}

function detailText(log: AuditLog, key: string) {
  const value = log.detail[key];
  return typeof value === "string" ? value : "";
}

export function filterAuditLogs(logs: AuditLog[], query: AuditQuery) {
  const since = query.since ? Date.parse(query.since) : undefined;
  const until = query.until ? Date.parse(query.until) : undefined;

  return logs
    .filter((log) => (query.actor ? log.actor.toLowerCase().includes(query.actor.toLowerCase()) : true))
    .filter((log) => (query.role ? log.role === query.role : true))
    .filter((log) => (query.action ? log.action.toLowerCase().includes(query.action.toLowerCase()) : true))
    .filter((log) => (query.targetId ? log.targetId.toLowerCase().includes(query.targetId.toLowerCase()) : true))
    .filter((log) => (query.requestId ? detailText(log, "requestId").toLowerCase().includes(query.requestId.toLowerCase()) : true))
    .filter((log) => (query.tenantId ? detailText(log, "tenantId").toLowerCase().includes(query.tenantId.toLowerCase()) : true))
    .filter((log) => {
      const createdAt = Date.parse(log.createdAt);
      if (!Number.isFinite(createdAt)) return false;
      if (since !== undefined && createdAt < since) return false;
      if (until !== undefined && createdAt > until) return false;
      return true;
    })
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
}

export function escapeCsvCell(value: unknown) {
  if (value === null || value === undefined) return "";
  const raw = typeof value === "string" ? value : JSON.stringify(value);
  return `"${raw.replaceAll('"', '""')}"`;
}
