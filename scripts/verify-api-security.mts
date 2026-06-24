import {
  apiSecurityReady,
  getApiSecurityStatus,
  requireApiAccess,
  requireRole,
  requireWriteAccess,
  resolveApiPrincipal,
  resolveApiRequestContext
} from "../src/lib/api-security.ts";
import { readFile } from "node:fs/promises";
import { actorFromRequest, roleFromRequest } from "../src/lib/store.ts";

interface ApiSecurityCheck {
  id: string;
  label: string;
  ok: boolean;
  evidence: string;
}

const previousMode = process.env.AIDC_AUTH_MODE;
const previousToken = process.env.AIDC_API_TOKEN;
const previousTokens = process.env.AIDC_API_TOKENS;
const previousTenant = process.env.AIDC_TENANT_ID;
const checks: ApiSecurityCheck[] = [];
const opsConsoleSource = [
  await readFile("src/components/ops-console.tsx", "utf8"),
  await readFile("src/components/ops-console/ops-console-controller.tsx", "utf8"),
  await readFile("src/components/ops-console/use-ops-console-actions.ts", "utf8")
].join("\n");

function check(id: string, label: string, ok: boolean, evidence: string) {
  checks.push({ id, label, ok, evidence });
}

try {
  delete process.env.AIDC_AUTH_MODE;
  delete process.env.AIDC_API_TOKEN;
  delete process.env.AIDC_API_TOKENS;
  delete process.env.AIDC_TENANT_ID;
  const demo = getApiSecurityStatus();
  const demoContext = resolveApiRequestContext(
    new Request("http://localhost/api/work-orders", {
      headers: { "x-user-role": "engineer", "x-user-name": encodeURIComponent("本地值班员"), "x-request-id": "verify-demo-request" }
    })
  );
  check(
    "demo-mode",
    "默认演示模式保留请求头角色能力",
    demo.mode === "demo-headers" &&
      demo.headerRoleTrusted &&
      demo.requestContext &&
      demo.auditContext &&
      demoContext.role === "engineer" &&
      demoContext.actor === "本地值班员" &&
      demoContext.requestId === "verify-demo-request" &&
      !apiSecurityReady(demo),
    `mode=${demo.mode}, trustedHeaders=${demo.headerRoleTrusted}, requestContext=${demo.requestContext}, auditContext=${demo.auditContext}`
  );
  check(
    "demo-allows-access",
    "默认演示模式不阻断本地 API 写操作",
    requireApiAccess(new Request("http://localhost/api/work-orders", { method: "POST" })) === null,
    "demo-headers"
  );

  process.env.AIDC_AUTH_MODE = "api-token";
  process.env.AIDC_TENANT_ID = "tenant-commercial";
  const missingConfig = getApiSecurityStatus();
  check(
    "token-config-required",
    "API token 模式缺少密钥时阻断发布写操作",
    missingConfig.mode === "api-token" && !missingConfig.tokenConfigured && requireApiAccess(new Request("http://localhost/api/work-orders", { method: "POST" }))?.status === 503,
    `mode=${missingConfig.mode}, token=${missingConfig.tokenConfigured ? "configured" : "missing"}`
  );

  process.env.AIDC_API_TOKEN = "commercial-secret";
  const missingToken = requireApiAccess(new Request("http://localhost/api/work-orders", { method: "POST" }));
  const invalidToken = requireApiAccess(new Request("http://localhost/api/work-orders", { method: "POST", headers: { Authorization: "Bearer wrong" } }));
  const validToken = requireApiAccess(new Request("http://localhost/api/work-orders", { method: "POST", headers: { Authorization: "Bearer commercial-secret" } }));
  const ready = getApiSecurityStatus();
  check(
    "token-request-gate",
    "API token 模式校验缺失、错误和正确 token",
    missingToken?.status === 401 && invalidToken?.status === 403 && validToken === null && apiSecurityReady(ready),
    `missing=${missingToken?.status}, invalid=${invalidToken?.status}, valid=${validToken === null}, tenant=${ready.tenantId}`
  );

  delete process.env.AIDC_API_TOKEN;
  process.env.AIDC_API_TOKENS = JSON.stringify([
    { id: "eng", token: "engineer-secret", role: "engineer", actor: "值班工程师", tenantId: "tenant-commercial" },
    { id: "mgr", token: "manager-secret", role: "manager", actor: "运维负责人", tenantId: "tenant-commercial" }
  ]);
  const spoofedRoleRequest = new Request("http://localhost/api/work-orders", {
    method: "POST",
    headers: { Authorization: "Bearer engineer-secret", "x-user-role": "manager", "x-user-name": "spoofed-user" }
  });
  const principal = resolveApiPrincipal(spoofedRoleRequest);
  const engineerContext = resolveApiRequestContext(spoofedRoleRequest);
  check(
    "token-principal-claims",
    "API token 模式使用 token 声明解析角色和操作人",
    requireApiAccess(spoofedRoleRequest) === null &&
      principal?.role === "engineer" &&
      principal.actor === "值班工程师" &&
      engineerContext.tokenId === "eng" &&
      engineerContext.tenantId === "tenant-commercial" &&
      roleFromRequest(spoofedRoleRequest) === "engineer" &&
      actorFromRequest(spoofedRoleRequest) === "值班工程师",
    `principal=${principal?.tokenId ?? "missing"}, role=${principal?.role ?? "missing"}, actor=${principal?.actor ?? "missing"}`
  );
  check(
    "role-guards",
    "统一角色守卫区分写操作与管理操作",
    requireWriteAccess(engineerContext, "work_order.create") === null &&
      requireRole(engineerContext, ["manager"], "control.recommendation.approve")?.status === 403,
    `write=${requireWriteAccess(engineerContext, "work_order.create") === null}, managerOnly=${requireRole(engineerContext, ["manager"], "control.recommendation.approve")?.status}`
  );
  check(
    "ops-console-token-forwarding",
    "操作台可保存并转发商业 API token",
    opsConsoleSource.includes("aidc-api-token") &&
      opsConsoleSource.includes("Authorization: `Bearer ${apiToken.trim()}`") &&
      opsConsoleSource.includes('"x-request-id": globalThis.crypto?.randomUUID?.()') &&
      opsConsoleSource.includes('requestJson<import("./types").ApiSessionPayload>("/api/session"') &&
      opsConsoleSource.includes('method: nextSession.role === "viewer" ? "GET" : "POST"'),
    "localStorage=aidc-api-token, Authorization=Bearer, requestId=randomUUID, syncHeaders=tracked"
  );
} finally {
  if (previousMode === undefined) delete process.env.AIDC_AUTH_MODE;
  else process.env.AIDC_AUTH_MODE = previousMode;
  if (previousToken === undefined) delete process.env.AIDC_API_TOKEN;
  else process.env.AIDC_API_TOKEN = previousToken;
  if (previousTokens === undefined) delete process.env.AIDC_API_TOKENS;
  else process.env.AIDC_API_TOKENS = previousTokens;
  if (previousTenant === undefined) delete process.env.AIDC_TENANT_ID;
  else process.env.AIDC_TENANT_ID = previousTenant;
}

const result = {
  ok: checks.every((item) => item.ok),
  generatedAt: new Date().toISOString(),
  checks
};

console.log(JSON.stringify(result, null, 2));
if (!result.ok) process.exit(1);
