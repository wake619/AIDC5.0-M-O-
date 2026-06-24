import type { ReleaseGateStatus } from "@/lib/release-readiness";

export function readinessPillClass(status: ReleaseGateStatus) {
  if (status === "pass") return "severity-p2";
  if (status === "warn") return "severity-p1";
  return "severity-p0";
}

export function readinessLabel(status: ReleaseGateStatus) {
  if (status === "pass") return "通过";
  if (status === "warn") return "关注";
  return "阻断";
}
