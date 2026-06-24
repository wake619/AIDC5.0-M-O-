import { spawn } from "node:child_process";

interface HttpCheck {
  id: string;
  label: string;
  ok: boolean;
  evidence: string;
}

const port = 4191;
const baseUrl = `http://127.0.0.1:${port}`;
const checks: HttpCheck[] = [];
const serverOutput: string[] = [];

function check(id: string, label: string, ok: boolean, evidence: string) {
  checks.push({ id, label, ok, evidence });
}

function wait(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function waitForServer(timeoutMs = 20_000) {
  const startedAt = Date.now();
  while (Date.now() - startedAt < timeoutMs) {
    try {
      const response = await fetch(baseUrl);
      if (response.ok) return;
    } catch {
      await wait(500);
    }
  }
  throw new Error(`Server did not become ready within ${timeoutMs}ms`);
}

async function fetchText(path: string) {
  const response = await fetch(`${baseUrl}${path}`);
  const body = await response.text();
  return { response, body };
}

const server = spawn(
  "node",
  ["node_modules/next/dist/bin/next", "start", "-p", String(port), "-H", "127.0.0.1"],
  {
    cwd: process.cwd(),
    env: { ...process.env, PORT: String(port) },
    stdio: ["ignore", "pipe", "pipe"]
  }
);

server.stdout.on("data", (chunk: Buffer) => serverOutput.push(chunk.toString()));
server.stderr.on("data", (chunk: Buffer) => serverOutput.push(chunk.toString()));

try {
  await waitForServer();

  const manifest = await fetchText("/api/delivery/package?artifact=manifest");
  const manifestJson = JSON.parse(manifest.body) as { manifest?: { packageId?: string } };
  const manifestFilename = `${manifestJson.manifest?.packageId ?? "missing"}.json`;

  check(
    "manifest-download",
    "真实服务可下载交付包 JSON",
    manifest.response.status === 200 &&
      manifest.response.headers.get("content-type")?.includes("application/json") === true &&
      manifest.response.headers.get("content-disposition")?.includes(manifestFilename) === true &&
      manifestJson.manifest?.packageId?.startsWith("aidc-delivery-") === true,
    manifest.response.headers.get("content-disposition") ?? "missing"
  );

  const acceptance = await fetchText("/api/delivery/package?artifact=acceptance&format=markdown");
  check(
    "acceptance-download",
    "真实服务可下载内部验收 Markdown",
    acceptance.response.status === 200 &&
      acceptance.response.headers.get("content-type")?.includes("text/markdown") === true &&
      acceptance.response.headers.get("content-disposition")?.includes(".md") === true &&
      acceptance.body.includes("内部上线验收清单"),
    acceptance.response.headers.get("content-disposition") ?? "missing"
  );

  const actionPlan = await fetchText("/api/delivery/package?artifact=action-plan&format=markdown");
  check(
    "action-plan-download",
    "真实服务可下载交付行动计划 Markdown",
    actionPlan.response.status === 200 &&
      actionPlan.response.headers.get("content-type")?.includes("text/markdown") === true &&
      actionPlan.response.headers.get("content-disposition")?.includes("action-plan.md") === true &&
      actionPlan.body.includes("AIDC 交付行动计划"),
    actionPlan.response.headers.get("content-disposition") ?? "missing"
  );

  const sop = await fetchText("/api/delivery/package?artifact=sop&format=markdown");
  check(
    "sop-download",
    "真实服务可下载值班 SOP Markdown",
    sop.response.status === 200 &&
      sop.response.headers.get("content-type")?.includes("text/markdown") === true &&
      sop.response.headers.get("content-disposition")?.includes(".md") === true &&
      sop.body.includes("Operations SOP"),
    sop.response.headers.get("content-disposition") ?? "missing"
  );

  const rollbackSop = await fetchText("/api/delivery/package?artifact=rollback-sop&format=markdown");
  check(
    "rollback-sop-download",
    "真实服务可下载外部控制回滚 SOP Markdown",
    rollbackSop.response.status === 200 &&
      rollbackSop.response.headers.get("content-type")?.includes("text/markdown") === true &&
      rollbackSop.response.headers.get("content-disposition")?.includes(".md") === true &&
      rollbackSop.body.includes("外部控制失败/超时回滚 SOP"),
    rollbackSop.response.headers.get("content-disposition") ?? "missing"
  );

  const unsupported = await fetchText("/api/delivery/package?artifact=manifest&format=markdown");
  const unsupportedJson = JSON.parse(unsupported.body) as { code?: string };
  check(
    "unsupported-combination",
    "真实服务返回标准 unsupported 错误",
    unsupported.response.status === 400 && unsupportedJson.code === "UNSUPPORTED_DELIVERY_FORMAT",
    `status=${unsupported.response.status}, code=${unsupportedJson.code ?? "missing"}`
  );
} catch (error) {
  check("http-verifier", "真实服务下载验收脚本执行", false, error instanceof Error ? error.message : String(error));
} finally {
  server.kill("SIGTERM");
  await new Promise<void>((resolve) => {
    const timeout = setTimeout(resolve, 2_000);
    server.once("exit", () => {
      clearTimeout(timeout);
      resolve();
    });
  });
}

const result = {
  ok: checks.every((item) => item.ok),
  generatedAt: new Date().toISOString(),
  baseUrl,
  checks,
  serverOutputTail: serverOutput.join("").split("\n").filter(Boolean).slice(-8)
};

console.log(JSON.stringify(result, null, 2));
if (!result.ok) process.exit(1);
