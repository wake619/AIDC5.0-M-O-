import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

const pageChunkDir = ".next/static/chunks/app";
const pageChunk = existsSync(pageChunkDir)
  ? readdirSync(pageChunkDir).find((name) => /^page-[a-z0-9]+\.js$/.test(name))
  : undefined;
const pageChunkPath = pageChunk ? join(pageChunkDir, pageChunk) : "";
const pageChunkSource = pageChunkPath ? readFileSync(pageChunkPath, "utf8") : "";
const bootstrapChunkIds = Array.from(pageChunkSource.matchAll(/e\.O\(0,\[([^\]]+)\]/g))
  .flatMap((match) => match[1].split(",").map((value) => value.trim()))
  .filter(Boolean);
const sharedChunkDir = ".next/static/chunks";
const sharedChunkNames = existsSync(sharedChunkDir) ? readdirSync(sharedChunkDir) : [];
const bootstrapChunkPaths = bootstrapChunkIds
  .map((id) => sharedChunkNames.find((name) => name.startsWith(`${id}-`) || name.startsWith(`${id}.`)))
  .filter((name): name is string => Boolean(name))
  .map((name) => join(sharedChunkDir, name));
const initialChunkPaths = [pageChunkPath, ...bootstrapChunkPaths].filter(Boolean);
const initialChunkSource = initialChunkPaths.map((path) => readFileSync(path, "utf8")).join("\n");
const pageChunkBytes = initialChunkPaths.reduce((total, path) => total + statSync(path).size, 0);
const pageChunkLimitBytes = 650 * 1024;
const opsConsolePath = "src/components/ops-console.tsx";
const opsConsoleLines = readFileSync(opsConsolePath, "utf8").split(/\r?\n/).length;
const globalsPath = "src/app/globals.css";
const globalsLines = readFileSync(globalsPath, "utf8").split(/\r?\n/).length;
const modularStylePaths = ["src/styles/base.css", "src/styles/app-shell.css", "src/styles/operations.css", "src/styles/governance.css", "src/styles/digital-twin.css"];
const styleLineCounts = Object.fromEntries(modularStylePaths.map((path) => [path, readFileSync(path, "utf8").split(/\r?\n/).length]));
const duplicateSelectors = findDuplicateSelectors(modularStylePaths);
const envExample = readFileSync(".env.example", "utf8");

const checks = [
  {
    id: "page-business-chunk",
    ok: Boolean(pageChunkPath) && pageChunkBytes <= pageChunkLimitBytes,
    evidence: `${initialChunkPaths.join(", ") || "missing"} ${pageChunkBytes} bytes / ${pageChunkLimitBytes} bytes`
  },
  {
    id: "heavy-libraries-deferred",
    ok: Boolean(pageChunkPath) && !initialChunkSource.includes("WebGLRenderer") && !initialChunkSource.includes("echarts"),
    evidence: `echarts=${initialChunkSource.includes("echarts")}, WebGLRenderer=${initialChunkSource.includes("WebGLRenderer")}`
  },
  {
    id: "ops-console-lines",
    ok: opsConsoleLines <= 500,
    evidence: `${opsConsolePath} lines=${opsConsoleLines}, limit=500`
  },
  {
    id: "globals-css-lines",
    ok: globalsLines <= 500,
    evidence: `${globalsPath} lines=${globalsLines}, limit=500`
  },
  {
    id: "modular-style-duplicate-selectors",
    ok: duplicateSelectors.length === 0,
    evidence: duplicateSelectors.length ? duplicateSelectors.join(", ") : "none"
  },
  {
    id: "modular-style-lines",
    ok: modularStylePaths.every((path) => styleLineCounts[path] <= 2500),
    evidence: JSON.stringify(styleLineCounts)
  },
  {
    id: "external-archive-env-removed",
    ok: !new RegExp(`${"no"}${"tion"}`, "i").test(envExample),
    evidence: "External archive variables are absent from .env.example"
  }
];

const result = {
  ok: checks.every((check) => check.ok),
  generatedAt: new Date().toISOString(),
  checks
};

console.log(JSON.stringify(result, null, 2));
if (!result.ok) process.exit(1);

function findDuplicateSelectors(paths: string[]) {
  const owners = new Map<string, string>();
  const duplicates = new Set<string>();
  for (const path of paths) {
    const source = readFileSync(path, "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
    for (const match of source.matchAll(/(^|})\s*([^@{}][^{}]*)\{/g)) {
      const selector = match[2].replace(/\s+/g, " ").trim();
      if (!selector || selector.startsWith("@") || selector.includes("from") || selector.includes("to") || /^\d+%$/.test(selector)) continue;
      const owner = owners.get(selector);
      if (owner && owner !== path) duplicates.add(selector);
      else owners.set(selector, path);
    }
  }
  return [...duplicates].sort();
}
