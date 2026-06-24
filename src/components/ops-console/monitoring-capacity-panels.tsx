import { GitBranch } from "lucide-react";
import { TrendChart } from "../trend-chart";
import type { DashboardOverview } from "@/lib/types";
import type { TrendPayload } from "./types";

export function MonitoringPanel({
  trend,
  selectedPointId,
  onPointChange
}: {
  trend: TrendPayload;
  selectedPointId: string;
  onPointChange: (pointId: string) => void;
}) {
  return (
    <div id="monitoring" className="card span-8 section-anchor p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="section-eyebrow">01 LIVE TELEMETRY / 实时监控</div>
          <div className="section-title">Telemetry Trend <span>遥测趋势</span></div>
          <div className="muted text-sm">{trend.point?.name ?? "选择点位查看趋势 / Select a point to inspect trend"}</div>
        </div>
        <select className="input max-w-xs" value={selectedPointId} onChange={(event) => onPointChange(event.target.value)}>
          <option value="pt-rack-a01-power">GPU-RACK-A01 单柜功率</option>
          <option value="pt-cdu-flow">CDU-A 二次侧流量</option>
          <option value="pt-cdu-pressure">CDU-A 压差</option>
          <option value="pt-ups-load">UPS-A 负载率</option>
        </select>
      </div>
      <TrendChart samples={trend.samples} unit={trend.point?.unit ?? ""} />
    </div>
  );
}

export function CapacityRiskPanel({ overview }: { overview: DashboardOverview }) {
  return (
    <div id="capacity" className="card span-4 section-anchor p-4">
      <div className="section-eyebrow">02 CAPACITY CLOSURE / 容量闭合</div>
      <div className="section-title mb-3">Capacity & Risk Closure <span>容量与风险闭合</span></div>
      <div className="space-y-3">
        {overview.capacities.map((item) => (
          <div key={item.id} className="rounded-lg border border-slate-700 bg-slate-950/40 p-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-semibold">{item.name}</span>
              <span className={`pill severity-${item.severity.toLowerCase()}`}>{item.severity}</span>
            </div>
            <div className="mt-2 h-2 rounded bg-slate-800">
              <div className="h-2 rounded bg-sky-400" style={{ width: `${Math.min(100, Math.round((item.used / item.total) * 100))}%` }} />
            </div>
            <div className="muted mt-2 text-xs">{item.used}/{item.total}{item.unit} · {item.evidence}</div>
            <div className="capacity-management-detail">
              <span>{item.ownerTeam ?? "未定义责任组"}</span>
              <span>目标 {item.targetDate ?? "未设置"}</span>
              <em>{item.mitigation ?? "待补处置动作"}</em>
            </div>
          </div>
        ))}
        {overview.capacities.length === 0 && (
          <div className="muted rounded-lg border border-slate-700 bg-slate-950/40 p-3 text-sm">
            <GitBranch size={15} className="inline-block" /> 暂无容量风险，保持监控。
          </div>
        )}
      </div>
    </div>
  );
}
