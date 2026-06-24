import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { join, resolve } from "node:path";

interface ReleaseBundleResult {
  ok: boolean;
  generatedAt: string;
  version: string;
  releaseName: string;
  releaseDir: string;
  tarball: string;
  tarballBytes: number;
  manifestPath: string;
  checksumsPath: string;
  coreChecksums: Array<{ path: string; sha256: string }>;
}

const releaseInputs = [
  "package.json",
  "package-lock.json",
  "README.md",
  ".env.example",
  "next.config.ts",
  "tsconfig.json",
  "tsconfig.typecheck.json",
  "eslint.config.mjs",
  ".github",
  "docs",
  "prisma",
  "public",
  "src",
  "scripts",
  "tests"
];

const checksumInputs = [
  "package.json",
  "package-lock.json",
  "README.md",
  ".github/workflows/ci.yml",
  "docs/PROJECT_QUALITY_REQUIREMENTS.md",
  "prisma/schema.prisma",
  "src/app/api/archive/sync/route.ts",
  "src/app/api/delivery/package/route.ts",
  "src/app/api/reports/[id]/download/route.ts",
  "src/components/ops-console/delivery-package-panel.tsx",
  "src/lib/delivery-action-plan.ts",
  "src/lib/delivery-workbench.ts",
  "src/lib/delivery-package.ts",
  "src/lib/delivery-quality.ts",
  "src/lib/health-readiness.ts",
  "src/lib/management-process-links.ts",
  "src/lib/ops-delivery-scenarios.ts",
  "src/lib/ops-workspace.ts",
  "src/lib/operations-knowledge-system.ts",
  "src/components/ops-delivery-scenario-strip.tsx",
  "src/components/ops-workspace-switcher.tsx",
  "src/components/operations-knowledge-panel.tsx",
  "public/datacenter-training-images/01-data-center-overview.webp",
  "public/datacenter-training-images/09-network-topology.webp",
  "public/datacenter-training-images/14-electrical-power-chain.webp",
  "public/datacenter-training-images/17-ups-system.webp",
  "public/datacenter-training-images/24-cooling-overview.webp",
  "public/datacenter-training-images/29-liquid-cooling.webp",
  "public/datacenter-training-images/31-fire-suppression.webp",
  "public/datacenter-training-images/36-dcim-platform.webp",
  "public/datacenter-training-images/39-alarm-severity-response.webp",
  "public/datacenter-training-images/43-capacity-management.webp",
  "public/datacenter-training-images/49-operations-safety-ppe.webp",
  "public/datacenter-training-images/50-integrated-operations-map.webp",
  "scripts/delivery-flow.mts",
  "scripts/verify-delivery-package.mts",
  "scripts/verify-health.mts",
  "scripts/verify-project-quality.mts"
];

function sha256(content: string | Buffer) {
  return createHash("sha256").update(content).digest("hex");
}

async function checksumFile(path: string) {
  const content = await readFile(path);
  return { path, sha256: sha256(content) };
}

function releaseNotes(params: {
  generatedAt: string;
  version: string;
  releaseName: string;
  tarball: string;
  tarballBytes: number;
  coreChecksums: Array<{ path: string; sha256: string }>;
}) {
  const checksumLines = params.coreChecksums.map((item) => `- \`${item.sha256}\`  \`${item.path}\``).join("\n");

  return [
    `# AIDC Ops SaaS Release Bundle`,
    "",
    `- Release: \`${params.releaseName}\``,
    `- Version: \`${params.version}\``,
    `- Generated At: \`${params.generatedAt}\``,
    `- Tarball: \`${params.tarball}\``,
    `- Tarball Size: \`${params.tarballBytes} bytes\``,
    "",
    "## Included Scope",
    "",
    "- Application source: `src/`",
    "- API, delivery, health, archive and control verification scripts: `scripts/`",
    "- Internal hardening tests: `tests/`",
    "- Persistence schema: `prisma/schema.prisma`",
    "- GitHub quality workflow: `.github/workflows/ci.yml`",
    "- Quality requirements and operator documentation: `docs/PROJECT_QUALITY_REQUIREMENTS.md`, `README.md`, `.env.example`",
    "",
    "## Required Quality Gates",
    "",
    "- `npm run verify:ci`",
    "- `npm run verify:project-quality`",
    "- `npm run verify:release-bundle`",
    "",
    "## Delivery Artifacts",
    "",
    "- `/api/delivery/package?artifact=manifest`",
    "- `/api/delivery/package?artifact=acceptance&format=markdown`",
    "- `/api/delivery/package?artifact=action-plan&format=markdown`",
    "- `/api/delivery/package?artifact=sop&format=markdown`",
    "- `/api/delivery/package?artifact=rollback-sop&format=markdown`",
    "- `/api/reports/{id}/download` for generated report Markdown downloads",
    "- `/api/archive/sync` for local delivery archive indexing",
    "",
    "## Core Checksums",
    "",
    checksumLines
  ].join("\n");
}

export async function buildReleaseBundle(outputRoot = process.env.AIDC_RELEASE_DIR ?? ".release"): Promise<ReleaseBundleResult> {
  const projectRoot = resolve(".");
  const packageJson = JSON.parse(await readFile("package.json", "utf8")) as { version?: string };
  const generatedAt = new Date().toISOString();
  const generatedDate = generatedAt.slice(0, 10);
  const version = packageJson.version ?? "0.0.0";
  const releaseName = `aidc-ops-saas-v${version}-${generatedDate}`;
  const releaseRoot = resolve(outputRoot);
  const releaseDir = join(releaseRoot, releaseName);
  const tarball = join(releaseRoot, `${releaseName}.tar.gz`);

  rmSync(releaseDir, { recursive: true, force: true });
  rmSync(tarball, { force: true });
  mkdirSync(releaseDir, { recursive: true });

  const coreChecksums = await Promise.all(checksumInputs.filter((path) => existsSync(path)).map(checksumFile));
  const manifestPath = join(releaseDir, "RELEASE_MANIFEST.md");
  const checksumsPath = join(releaseDir, "checksums.sha256");
  const jsonPath = join(releaseDir, "release.json");

  writeFileSync(
    checksumsPath,
    coreChecksums.map((item) => `${item.sha256}  ${item.path}`).join("\n") + "\n"
  );

  const tarInputPaths = releaseInputs.filter((path) => existsSync(path));
  const tarResult = spawnSync("tar", ["-czf", tarball, ...tarInputPaths], {
    cwd: projectRoot,
    encoding: "utf8"
  });
  if (tarResult.status !== 0) {
    throw new Error(`tar failed: ${tarResult.stderr || tarResult.stdout}`);
  }

  const tarballBytes = statSync(tarball).size;
  const manifest = releaseNotes({
    generatedAt,
    version,
    releaseName,
    tarball,
    tarballBytes,
    coreChecksums
  });
  writeFileSync(manifestPath, manifest + "\n");

  const result: ReleaseBundleResult = {
    ok: tarballBytes > 0 && coreChecksums.length === checksumInputs.filter((path) => existsSync(path)).length,
    generatedAt,
    version,
    releaseName,
    releaseDir,
    tarball,
    tarballBytes,
    manifestPath,
    checksumsPath,
    coreChecksums
  };
  writeFileSync(jsonPath, JSON.stringify(result, null, 2) + "\n");

  return result;
}

if (fileURLToPath(import.meta.url) === resolve(process.argv[1] ?? "")) {
  const result = await buildReleaseBundle();
  console.log(JSON.stringify(result, null, 2));
  if (!result.ok) process.exit(1);
}
