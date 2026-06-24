import type { DashboardOverview } from "@/lib/types";

export function OverviewHero({ overview }: { overview: DashboardOverview }) {
  return (
    <header id="overview" className="hero section-anchor">
      <div>
        <div className="hero-kicker">{overview.site.location} · AIDC INTELLIGENT OPERATIONS SAAS</div>
        <h1 className="hero-title">
          Mission Control for High-Density AIDC
          <span>{overview.site.name} 高密智算运维指挥中心</span>
        </h1>
        <div className="hero-copy">Monitor, dispatch, verify, approve, report and audit in one operational launch sequence.</div>
        <div className="hero-copy-zh">按“监控发现 → 告警派单 → 证据复核 → 审批执行 → 报告归档 → 审计留痕”组织商业交付页面。</div>
      </div>
    </header>
  );
}
