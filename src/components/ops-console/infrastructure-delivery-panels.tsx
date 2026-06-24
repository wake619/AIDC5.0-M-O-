import { HardDriveUpload, ShieldCheck } from "lucide-react";
import type { HealthReport } from "@/lib/health-readiness";
import type { InfrastructureTopology } from "@/lib/infrastructure-topology";
import { readinessLabel, readinessPillClass } from "@/lib/release-format";
import type { ReleaseReadinessGate, ReleaseReadinessSummary } from "@/lib/release-readiness";
import { Panel } from "./chrome";

export function InfrastructurePanel({ topology }: { topology: InfrastructureTopology | null }) {
  return (
    <Panel id="infrastructure" title="125MW Infrastructure Topology" titleZh="125MW 基础设施拓扑" icon={<HardDriveUpload size={18} />} className="span-12" subtitle="Compute modules, power backbone, liquid cooling loop, fabric spine and mission control links." subtitleZh="展示算力模块、供电主干、液冷环路、高速互联与运维控制链路。">
      {topology ? (
        <div className="grid gap-4 lg:grid-cols-[1fr_0.8fr]">
          <div>
            <div className="mb-3 grid gap-3 md:grid-cols-4">
              <SummaryTile label="Total Capacity / 总容量" value={`${topology.totalCapacityMw}MW`} />
              <SummaryTile label="Compute Modules / 算力模块" value={topology.summary.computeModules} />
              <SummaryTile label="Avg Load / 平均负载" value={`${topology.summary.averageModuleLoadMw}MW`} />
              <SummaryTile label="Critical / 严重模块" value={topology.summary.criticalModules} />
            </div>
            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-5">
              {topology.modules.map((module) => (
                <div key={module.id} className="rounded-lg border border-slate-700 bg-slate-950/40 p-3">
                  <div className="flex items-center justify-between gap-2">
                    <div><div className="text-sm font-black">{module.name}</div><div className="muted mt-1 text-xs">{module.zh}</div></div>
                    <span className={`pill ${riskClass(module.risk)}`}>{module.risk}</span>
                  </div>
                  <div className="mt-3 h-2 rounded bg-slate-800"><div className="h-2 rounded bg-sky-400" style={{ width: `${Math.min(100, Math.round((module.loadMw / module.capacityMw) * 100))}%` }} /></div>
                  <div className="muted mt-2 text-xs">{module.loadMw}/{module.capacityMw}MW · {module.evidence}</div>
                </div>
              ))}
            </div>
          </div>
          <div className="space-y-3">
            {topology.links.map((link) => (
              <div key={link.id} className="rounded-lg border border-slate-700 bg-slate-950/40 p-3">
                <div className="flex items-center justify-between gap-2">
                  <div><div className="font-semibold">{link.label}</div><div className="muted mt-1 text-xs">{link.zh} · {link.layer}</div></div>
                  <span className={`pill ${riskClass(link.risk)}`}>{link.risk}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="muted text-sm">正在读取基础设施拓扑 / Loading infrastructure topology.</div>
      )}
    </Panel>
  );
}

export function DeliveryReadinessPanel({
  releaseReadiness,
  releaseStatus,
  healthReport
}: {
  releaseReadiness: { summary: ReleaseReadinessSummary; gates: ReleaseReadinessGate[] } | null;
  releaseStatus: "pass" | "warn" | "fail";
  healthReport: HealthReport | null;
}) {
  return (
    <Panel id="delivery" title="Launch Readiness Gates" titleZh="交付就绪门禁" icon={<ShieldCheck size={18} />} className="span-12" subtitle="Go / No-Go before the operational demo." subtitleZh="先判断能否演示和交付，再进入监控处置细节。">
      {releaseReadiness ? (
        <div>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
            <div>
              <span className={`pill ${readinessPillClass(releaseStatus)}`}>{readinessLabel(releaseStatus)}</span>
              <span className="muted ml-3 text-sm">通过 {releaseReadiness.summary.pass} · 关注 {releaseReadiness.summary.warn} · 阻断 {releaseReadiness.summary.fail}</span>
            </div>
            <div className="muted text-xs">生成时间：{new Date(releaseReadiness.summary.generatedAt).toLocaleString("zh-CN")}</div>
          </div>
          {healthReport?.dependencies.controlAdapter && (
            <div className="mb-3 grid gap-3 lg:grid-cols-2">
              <DependencyCard title="外部控制 Adapter / External Control Adapter" detail={`mode=${healthReport.dependencies.controlAdapter.mode} · endpoint=${healthReport.dependencies.controlAdapter.endpointConfigured ? "configured" : "missing"} · signature=${healthReport.dependencies.controlAdapter.signatureConfigured ? "configured" : "missing"} · timeout=${healthReport.dependencies.controlAdapter.timeoutMs}ms`} status={healthReport.checks.find((check) => check.id === "control-adapter")?.status ?? "unknown"} action={healthReport.checks.find((check) => check.id === "control-adapter")?.action} />
              <DependencyCard title="API 访问安全 / API Access Security" detail={`mode=${healthReport.dependencies.apiSecurity.mode} · tenant=${healthReport.dependencies.apiSecurity.tenantId} · token=${healthReport.dependencies.apiSecurity.tokenConfigured ? "configured" : "missing"} · trustedHeaders=${String(healthReport.dependencies.apiSecurity.headerRoleTrusted)}`} status={healthReport.checks.find((check) => check.id === "api-security")?.status ?? "unknown"} action={healthReport.checks.find((check) => check.id === "api-security")?.action} />
            </div>
          )}
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {releaseReadiness.gates.map((gate) => (
              <div key={gate.id} className="rounded-lg border border-slate-700 bg-slate-950/40 p-3">
                <div className="flex items-center justify-between gap-2"><div className="font-semibold">{gate.label}</div><span className={`pill ${readinessPillClass(gate.status)}`}>{readinessLabel(gate.status)}</span></div>
                <div className="muted mt-2 text-xs">{gate.evidence}</div>
                <div className="mt-2 text-xs text-slate-300">{gate.action}</div>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="muted text-sm">正在读取交付就绪门禁。</div>
      )}
    </Panel>
  );
}

function SummaryTile({ label, value }: { label: string; value: string | number }) {
  return <div className="rounded-lg border border-slate-700 bg-slate-950/40 p-3"><div className="muted text-xs">{label}</div><div className="mt-1 text-2xl font-black">{value}</div></div>;
}

function DependencyCard({ title, detail, status, action }: { title: string; detail: string; status: string; action?: string }) {
  const pillClass = status === "ok" ? "ready-pass" : status === "fail" ? "ready-fail" : "ready-warn";
  return (
    <div className="rounded-lg border border-slate-700 bg-slate-950/40 p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div><div className="font-semibold">{title}</div><div className="muted mt-1 text-xs">{detail}</div></div>
        <span className={`pill ${pillClass}`}>{status}</span>
      </div>
      <div className="mt-2 text-xs text-slate-300">{action}</div>
    </div>
  );
}

function riskClass(risk: "critical" | "warning" | "normal") {
  return risk === "critical" ? "severity-p0" : risk === "warning" ? "severity-p1" : "severity-p2";
}
