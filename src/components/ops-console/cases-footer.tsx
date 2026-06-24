import { Archive } from "lucide-react";
import type { DashboardOverview } from "@/lib/types";
import { Panel } from "./chrome";

export function CasesPanel({ overview }: { overview: DashboardOverview }) {
  return (
    <Panel id="cases" title="Issue Case Library" titleZh="问题案例库" icon={<Archive size={18} />} className="span-12" subtitle="Reusable lessons for high-density AIDC delivery and operations." subtitleZh="沉淀高密 AIDC 交付和运维风险案例。">
      <div className="space-y-3">
        {overview.problemCases.map((item) => (
          <div key={item.id} className="rounded-lg border border-slate-700 bg-slate-950/40 p-3">
            <div className="flex items-center justify-between">
              <span className="font-mono text-sm">{item.code}</span>
              <span className={`pill severity-${item.level.toLowerCase()}`}>{item.level}</span>
            </div>
            <div className="mt-2 font-semibold">{item.title}</div>
            <div className="muted mt-1 text-sm">{item.correction}</div>
          </div>
        ))}
      </div>
    </Panel>
  );
}

export function OpsStatusFooter({
  overview,
  activeS1Count,
  activeS2Count,
  activeS3PlusCount,
  commandTime
}: {
  overview: DashboardOverview;
  activeS1Count: number;
  activeS2Count: number;
  activeS3PlusCount: number;
  commandTime: string;
}) {
  return (
    <footer className="command-bottombar" aria-label="Data center operation status">
      <div><span>数据中心</span><b>{overview.inventory.dataCenters}/{overview.inventory.dataCenters}</b></div>
      <div><span>机房</span><b>{overview.inventory.rooms}/{overview.inventory.rooms}</b></div>
      <div><span>设备</span><b>{overview.inventory.assets}/{overview.inventory.assets}</b></div>
      <div><span>告警</span><b>{overview.metrics.activeAlarms}</b></div>
      <div><span className="dot dot-critical" /> 紧急<b>{activeS1Count}</b></div>
      <div><span className="dot dot-warning" /> 重要<b>{activeS2Count}</b></div>
      <div><span className="dot dot-info" /> 提示<b>{activeS3PlusCount}</b></div>
      <div><span>运行天数</span><b>128 天</b></div>
      <div><span>系统时间</span><b>{commandTime}</b></div>
    </footer>
  );
}
