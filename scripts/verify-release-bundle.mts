import { existsSync, readFileSync, statSync } from "node:fs";
import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { buildReleaseBundle } from "./build-release-bundle.mts";

interface ReleaseBundleCheck {
  id: string;
  label: string;
  ok: boolean;
  evidence: string;
}

const checks: ReleaseBundleCheck[] = [];

function check(id: string, label: string, ok: boolean, evidence: string) {
  checks.push({ id, label, ok, evidence });
}

const outputRoot = await mkdtemp(join(tmpdir(), "aidc-release-bundle-"));
const bundle = await buildReleaseBundle(outputRoot);
const manifest = readFileSync(bundle.manifestPath, "utf8");
const checksums = readFileSync(bundle.checksumsPath, "utf8");

check(
  "tarball-created",
  "发布 tarball 可生成",
  existsSync(bundle.tarball) && statSync(bundle.tarball).size === bundle.tarballBytes && bundle.tarballBytes > 10_000,
  `${bundle.tarballBytes} bytes`
);
check(
  "manifest-created",
  "发布清单包含交付范围",
  manifest.includes("AIDC Ops SaaS Release Bundle") &&
    manifest.includes("/api/archive/sync") &&
    manifest.includes("/api/reports/{id}/download") &&
    manifest.includes("/api/delivery/package?artifact=action-plan&format=markdown") &&
    manifest.includes("npm run verify:ci") &&
    manifest.includes("npm run verify:project-quality") &&
    manifest.includes("docs/PROJECT_QUALITY_REQUIREMENTS.md"),
  bundle.manifestPath
);
check(
  "checksums-created",
  "核心文件校验和已生成",
    checksums.includes("package.json") &&
    checksums.includes("src/app/api/reports/[id]/download/route.ts") &&
    checksums.includes("src/components/ops-console/delivery-package-panel.tsx") &&
    checksums.includes("src/lib/delivery-action-plan.ts") &&
    checksums.includes("src/lib/delivery-workbench.ts") &&
    checksums.includes("src/lib/delivery-package.ts") &&
    checksums.includes("src/lib/delivery-quality.ts") &&
    checksums.includes("src/lib/management-process-links.ts") &&
    checksums.includes("src/lib/ops-delivery-scenarios.ts") &&
    checksums.includes("src/lib/ops-workspace.ts") &&
    checksums.includes("src/lib/operations-knowledge-system.ts") &&
    checksums.includes("src/components/ops-delivery-scenario-strip.tsx") &&
    checksums.includes("src/components/ops-workspace-switcher.tsx") &&
    checksums.includes("src/components/operations-knowledge-panel.tsx") &&
    checksums.includes("public/datacenter-training-images/01-data-center-overview.webp") &&
    checksums.includes("public/datacenter-training-images/09-network-topology.webp") &&
    checksums.includes("public/datacenter-training-images/14-electrical-power-chain.webp") &&
    checksums.includes("public/datacenter-training-images/17-ups-system.webp") &&
    checksums.includes("public/datacenter-training-images/24-cooling-overview.webp") &&
    checksums.includes("public/datacenter-training-images/29-liquid-cooling.webp") &&
    checksums.includes("public/datacenter-training-images/31-fire-suppression.webp") &&
    checksums.includes("public/datacenter-training-images/36-dcim-platform.webp") &&
    checksums.includes("public/datacenter-training-images/39-alarm-severity-response.webp") &&
    checksums.includes("public/datacenter-training-images/43-capacity-management.webp") &&
    checksums.includes("public/datacenter-training-images/49-operations-safety-ppe.webp") &&
    checksums.includes("public/datacenter-training-images/50-integrated-operations-map.webp") &&
    checksums.includes("scripts/verify-project-quality.mts") &&
    checksums.includes("docs/PROJECT_QUALITY_REQUIREMENTS.md") &&
    bundle.coreChecksums.every((item) => item.sha256.length === 64),
  `${bundle.coreChecksums.length} files`
);
check(
  "release-json-created",
  "发布元数据可被 CI 读取",
  existsSync(join(bundle.releaseDir, "release.json")) && bundle.releaseName.startsWith(`aidc-ops-saas-v${bundle.version}`),
  bundle.releaseName
);

const result = {
  ok: checks.every((item) => item.ok),
  generatedAt: new Date().toISOString(),
  releaseName: bundle.releaseName,
  releaseDir: bundle.releaseDir,
  tarball: bundle.tarball,
  checks
};

console.log(JSON.stringify(result, null, 2));
if (!result.ok) process.exit(1);
