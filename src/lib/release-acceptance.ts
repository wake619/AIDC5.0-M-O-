import type { DeliveryArtifactStatus, DeliveryPackageManifest } from "./delivery-package";

export interface ReleaseAcceptanceItem {
  id: string;
  phase: "preflight" | "demo" | "handover" | "risk";
  label: string;
  status: DeliveryArtifactStatus;
  owner: string;
  evidence: string;
  action: string;
}

export interface ReleaseAcceptanceChecklist {
  checklistId: string;
  generatedAt: string;
  summary: DeliveryPackageManifest["summary"];
  items: ReleaseAcceptanceItem[];
}

const owners: Record<ReleaseAcceptanceItem["phase"], string> = {
  preflight: "项目负责人 / Project Lead",
  demo: "运维负责人 / Operations Manager",
  handover: "交付负责人 / Delivery Owner",
  risk: "安全与审计 / Security & Audit"
};

const phaseByArtifactId: Record<string, ReleaseAcceptanceItem["phase"]> = {
  "release-readiness": "preflight",
  "data-sync": "preflight",
  "digital-twin": "demo",
  "evidence-closure": "demo",
  "latest-report": "handover",
  "delivery-archive": "handover",
  "control-execution-evidence": "risk",
  "audit-trail": "risk"
};

export function buildReleaseAcceptanceChecklist(manifest: DeliveryPackageManifest): ReleaseAcceptanceChecklist {
  return {
    checklistId: `${manifest.packageId}-acceptance`,
    generatedAt: manifest.generatedAt,
    summary: manifest.summary,
    items: manifest.artifacts.map((artifact) => {
      const phase = phaseByArtifactId[artifact.id] ?? "handover";
      return {
        id: `accept-${artifact.id}`,
        phase,
        label: artifact.label,
        status: artifact.status,
        owner: owners[phase],
        evidence: artifact.evidence,
        action: artifact.action
      };
    })
  };
}

export function renderReleaseAcceptanceMarkdown(checklist: ReleaseAcceptanceChecklist) {
  const phaseNames: Record<ReleaseAcceptanceItem["phase"], string> = {
    preflight: "上线前门禁 / Preflight Gates",
    demo: "演示验收 / Demo Acceptance",
    handover: "交付归档 / Handover Package",
    risk: "安全审计 / Security Audit"
  };
  const lines = [
    `# AIDC Ops SaaS 内部上线验收清单`,
    "",
    `清单 ID：${checklist.checklistId}`,
    `生成时间：${checklist.generatedAt}`,
    `汇总：ready=${checklist.summary.ready}, attention=${checklist.summary.attention}, missing=${checklist.summary.missing}, status=${checklist.summary.status}`,
    ""
  ];

  (Object.keys(phaseNames) as Array<ReleaseAcceptanceItem["phase"]>).forEach((phase) => {
    const items = checklist.items.filter((item) => item.phase === phase);
    if (items.length === 0) return;
    lines.push(`## ${phaseNames[phase]}`);
    items.forEach((item) => {
      const marker = item.status === "ready" ? "[x]" : "[ ]";
      lines.push(`${marker} ${item.label} — ${item.status}`);
      lines.push(`  - 负责人：${item.owner}`);
      lines.push(`  - 证据：${item.evidence}`);
      lines.push(`  - 动作：${item.action}`);
    });
    lines.push("");
  });

  return lines.join("\n");
}
