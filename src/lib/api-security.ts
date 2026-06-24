import { randomUUID, timingSafeEqual } from "node:crypto";
import type { UserRole } from "./types";

export type ApiAuthMode = "demo-headers" | "api-token";

export interface ApiPrincipal {
  role: UserRole;
  actor: string;
  tenantId: string;
  tokenId: string;
}

export interface ApiSecurityStatus {
  mode: ApiAuthMode;
  tenantId: string;
  tokenConfigured: boolean;
  headerRoleTrusted: boolean;
  requestContext: boolean;
  auditContext: boolean;
}

interface ApiTokenCredential extends ApiPrincipal {
  token: string;
}

export interface ApiRequestContext {
  principal: ApiPrincipal | null;
  role: UserRole;
  actor: string;
  tenantId: string;
  tokenId: string;
  requestId: string;
  authMode: ApiAuthMode;
  sourceIp?: string;
  error?: Response;
}

const userRoles = new Set<UserRole>(["viewer", "engineer", "manager"]);

function authMode(): ApiAuthMode {
  return process.env.AIDC_AUTH_MODE === "api-token" ? "api-token" : "demo-headers";
}

function configuredToken() {
  return process.env.AIDC_API_TOKEN?.trim() ?? "";
}

function configuredTenantId() {
  return process.env.AIDC_TENANT_ID?.trim() || "demo-tenant";
}

function stringValue(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

function roleValue(value: unknown): UserRole | null {
  const role = stringValue(value);
  return userRoles.has(role as UserRole) ? (role as UserRole) : null;
}

function normalizeCredential(value: unknown, fallbackToken: string, index: number): ApiTokenCredential | null {
  const config = value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
  const token = stringValue(config.token) || fallbackToken;
  const role = roleValue(config.role);
  if (!token || !role) return null;

  return {
    token,
    role,
    actor: stringValue(config.actor) || stringValue(config.name) || "API Token User",
    tenantId: stringValue(config.tenantId) || stringValue(config.tenant) || configuredTenantId(),
    tokenId: stringValue(config.id) || stringValue(config.tokenId) || `token-${index + 1}`
  };
}

function tokenCatalog(): ApiTokenCredential[] {
  const rawCatalog = process.env.AIDC_API_TOKENS?.trim();
  if (rawCatalog) {
    try {
      const parsed = JSON.parse(rawCatalog) as unknown;
      if (Array.isArray(parsed)) {
        return parsed.map((entry, index) => normalizeCredential(entry, "", index)).filter((entry): entry is ApiTokenCredential => Boolean(entry));
      }
      if (parsed && typeof parsed === "object") {
        return Object.entries(parsed as Record<string, unknown>)
          .map(([token, entry], index) => {
            if (typeof entry === "string") return normalizeCredential({ role: entry }, token, index);
            return normalizeCredential(entry, token, index);
          })
          .filter((entry): entry is ApiTokenCredential => Boolean(entry));
      }
    } catch {
      return [];
    }
    return [];
  }

  const token = configuredToken();
  if (!token) return [];
  return [
    {
      token,
      role: "manager",
      actor: "API Token User",
      tenantId: configuredTenantId(),
      tokenId: "default"
    }
  ];
}

function requestToken(request: Request) {
  const authorization = request.headers.get("authorization") ?? "";
  const bearer = authorization.match(/^Bearer\s+(.+)$/i)?.[1]?.trim();
  return bearer || request.headers.get("x-aidc-api-token")?.trim() || "";
}

function requestId(request: Request) {
  return request.headers.get("x-request-id")?.trim() || request.headers.get("x-correlation-id")?.trim() || randomUUID();
}

function requestSourceIp(request: Request) {
  const forwardedFor = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return forwardedFor || request.headers.get("x-real-ip")?.trim() || undefined;
}

function requestActor(request: Request) {
  const value = request.headers.get("x-user-name")?.trim();
  if (!value) return "匿名用户";
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

function secureEqual(left: string, right: string) {
  const leftBytes = Buffer.from(left);
  const rightBytes = Buffer.from(right);
  return leftBytes.length === rightBytes.length && timingSafeEqual(leftBytes, rightBytes);
}

export function getApiSecurityStatus(): ApiSecurityStatus {
  const mode = authMode();
  return {
    mode,
    tenantId: configuredTenantId(),
    tokenConfigured: tokenCatalog().length > 0,
    headerRoleTrusted: mode === "demo-headers",
    requestContext: true,
    auditContext: true
  };
}

export function apiSecurityReady(status = getApiSecurityStatus()) {
  return status.mode === "api-token" && status.tokenConfigured;
}

function securityError(error: string, code: string, status: number, details: Record<string, unknown> = {}) {
  return Response.json({ error, code, details }, { status });
}

export function resolveApiPrincipal(request: Request): ApiPrincipal | null {
  return resolveApiRequestContext(request).principal;
}

export function resolveApiRequestContext(request: Request): ApiRequestContext {
  const status = getApiSecurityStatus();
  const base = {
    requestId: requestId(request),
    sourceIp: requestSourceIp(request),
    authMode: status.mode
  };

  if (status.mode !== "api-token") {
    const role = roleValue(request.headers.get("x-user-role")) ?? "viewer";
    return {
      principal: null,
      role,
      actor: requestActor(request),
      tenantId: status.tenantId,
      tokenId: "demo-headers",
      ...base
    };
  }

  const catalog = tokenCatalog();
  if (catalog.length === 0) {
    return {
      principal: null,
      role: "viewer",
      actor: "未认证 API 用户",
      tenantId: status.tenantId,
      tokenId: "unconfigured",
      ...base,
      error: securityError("AIDC_API_TOKEN or AIDC_API_TOKENS is required when AIDC_AUTH_MODE=api-token", "API_SECURITY_NOT_CONFIGURED", 503, {
        authMode: status.mode,
        requestId: base.requestId,
        tenantId: status.tenantId
      })
    };
  }

  const providedToken = requestToken(request);
  if (!providedToken) {
    return {
      principal: null,
      role: "viewer",
      actor: "未认证 API 用户",
      tenantId: status.tenantId,
      tokenId: "missing",
      ...base,
      error: securityError("API token is required", "API_TOKEN_REQUIRED", 401, {
        authMode: status.mode,
        requestId: base.requestId,
        tenantId: status.tenantId
      })
    };
  }

  const credential = catalog.find((entry) => secureEqual(providedToken, entry.token));
  if (!credential) {
    return {
      principal: null,
      role: "viewer",
      actor: "未认证 API 用户",
      tenantId: status.tenantId,
      tokenId: "invalid",
      ...base,
      error: securityError("API token is invalid", "API_TOKEN_INVALID", 403, {
        authMode: status.mode,
        requestId: base.requestId,
        tenantId: status.tenantId
      })
    };
  }

  const principal = {
    role: credential.role,
    actor: credential.actor,
    tenantId: credential.tenantId,
    tokenId: credential.tokenId
  };
  return {
    principal,
    role: principal.role,
    actor: principal.actor,
    tenantId: principal.tenantId,
    tokenId: principal.tokenId,
    ...base
  };
}

export function requireRole(context: ApiRequestContext, allowedRoles: UserRole[], action: string) {
  if (context.error) return context.error;
  if (allowedRoles.includes(context.role)) return null;
  return securityError(`Role ${context.role} cannot perform ${action}`, "API_ROLE_FORBIDDEN", 403, {
    action,
    allowedRoles,
    role: context.role,
    requestId: context.requestId,
    tenantId: context.tenantId
  });
}

export function requireWriteAccess(context: ApiRequestContext, action: string) {
  return requireRole(context, ["engineer", "manager"], action);
}

export function requireReadAccess(context: ApiRequestContext, action: string) {
  return requireRole(context, ["viewer", "engineer", "manager"], action);
}

export function requireApiAccess(request: Request) {
  return resolveApiRequestContext(request).error ?? null;
}
