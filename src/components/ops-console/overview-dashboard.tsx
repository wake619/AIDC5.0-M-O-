import type { CSSProperties } from "react";
import { AlertTriangle, Gauge, Workflow, Zap } from "lucide-react";
import type { buildEvidenceAuditSummary } from "@/lib/evidence-audit";
import type { buildOperationalCorrelation } from "@/lib/operational-correlation";
import type { DashboardOverview } from "@/lib/types";
import { Metric } from "./chrome";
import type { OpsSectionHandler, TopAlarmAsset } from "./types";

type EvidenceAuditSummary = ReturnType<typeof buildEvidenceAuditSummary>;
type OperationalCorrelationSummary = ReturnType<typeof buildOperationalCorrelation>;

export function OverviewDashboard({
  overview,
  correlationSummary,
  evidenceAuditSummary,
  activeS1Count,
  activeS2Count,
  activeS3PlusCount,
  pendingWorkOrderCount,
  closedWorkOrderCount,
  dailyEnergyKwh,
  availableCapacityMw,
  topAlarmAssets,
  onSectionSelect,
  onPointSelect
}: {
  overview: DashboardOverview;
  correlationSummary: OperationalCorrelationSummary;
  evidenceAuditSummary: EvidenceAuditSummary;
  activeS1Count: number;
  activeS2Count: number;
  activeS3PlusCount: number;
  pendingWorkOrderCount: number;
  closedWorkOrderCount: number;
  dailyEnergyKwh: number;
  availableCapacityMw: string;
  topAlarmAssets: TopAlarmAsset[];
  onSectionSelect: OpsSectionHandler;
  onPointSelect: (pointId: string) => void;
}) {
  return (
    <>
      <Metric icon={<Gauge size={20} />} label="PUE" labelZh="能源效率" value={overview.metrics.pue} note={`Target / 目标 ${overview.site.pueTarget}`} />
      <Metric icon={<Zap size={20} />} label="IT LOAD" labelZh="IT负载" value={`${overview.metrics.itLoadMw}MW`} note={`Capacity / 总容量 ${overview.site.itCapacityMw}MW`} />
      <Metric icon={<AlertTriangle size={20} />} label="ACTIVE ALARMS" labelZh="活动告警" value={overview.metrics.activeAlarms} note="S1/S2 closure first / 优先闭环" />
      <Metric icon={<Workflow size={20} />} label="CONTROL PLANS" labelZh="控制建议" value={overview.metrics.pendingRecommendations} note="Approved execution / 审批后执行" />

      <div className="correlation-panel span-12">
        <div className="correlation-head">
          <div>
            <div className="section-eyebrow">CORRELATION CLOSURE / 关联闭环</div>
            <div className="section-title">Alarm → Capacity → Ticket → Control → Case <span>告警到管理闭环链路</span></div>
          </div>
          <div className="correlation-stats">
            <span>覆盖 {correlationSummary.averageCoveragePercent}%</span>
            <span>孤立告警 {correlationSummary.orphanAlarms}</span>
            <span>孤立工单 {correlationSummary.orphanWorkOrders}</span>
            <span>复用案例 {correlationSummary.caseReuseCount}</span>
          </div>
        </div>
        <div className="correlation-flow-grid">
          {correlationSummary.flows.slice(0, 3).map((flow) => (
            <div key={flow.id} className="correlation-flow-card">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <span className={`pill severity-${flow.alarm.level.toLowerCase()}`}>{flow.alarm.level}</span>
                  <b>{flow.title}</b>
                  <em>{flow.assetName} · {flow.domain} · 覆盖 {flow.coveragePercent}%</em>
                </div>
                <button className="btn" type="button" onClick={() => onSectionSelect("alarms")}>定位</button>
              </div>
              <div className="correlation-chain">
                <button type="button" onClick={() => onSectionSelect("capacity")}>容量 {flow.capacities.length}</button>
                <button type="button" onClick={() => onSectionSelect("workorders")}>工单 {flow.workOrders.length}</button>
                <button type="button" onClick={() => onSectionSelect("control")}>控制 {flow.recommendations.length}</button>
                <button type="button" onClick={() => onSectionSelect("cases")}>案例 {flow.cases.length}</button>
              </div>
              <div className="correlation-progress">
                <span>证据 {flow.evidencePercent}%</span>
                <i style={{ width: `${flow.evidencePercent}%` }} />
              </div>
              <p>{flow.nextAction}</p>
            </div>
          ))}
        </div>
      </div>

      <CommandOverviewCards
        overview={overview}
        evidenceAuditSummary={evidenceAuditSummary}
        activeS1Count={activeS1Count}
        activeS2Count={activeS2Count}
        activeS3PlusCount={activeS3PlusCount}
        pendingWorkOrderCount={pendingWorkOrderCount}
        closedWorkOrderCount={closedWorkOrderCount}
        dailyEnergyKwh={dailyEnergyKwh}
        availableCapacityMw={availableCapacityMw}
        topAlarmAssets={topAlarmAssets}
        onSectionSelect={onSectionSelect}
        onPointSelect={onPointSelect}
      />
    </>
  );
}

function CommandOverviewCards({
  overview,
  evidenceAuditSummary,
  activeS1Count,
  activeS2Count,
  activeS3PlusCount,
  pendingWorkOrderCount,
  closedWorkOrderCount,
  dailyEnergyKwh,
  availableCapacityMw,
  topAlarmAssets,
  onSectionSelect,
  onPointSelect
}: {
  overview: DashboardOverview;
  evidenceAuditSummary: EvidenceAuditSummary;
  activeS1Count: number;
  activeS2Count: number;
  activeS3PlusCount: number;
  pendingWorkOrderCount: number;
  closedWorkOrderCount: number;
  dailyEnergyKwh: number;
  availableCapacityMw: string;
  topAlarmAssets: TopAlarmAsset[];
  onSectionSelect: OpsSectionHandler;
  onPointSelect: (pointId: string) => void;
}) {
  return (
    <div className="command-overview-cards span-12">
      <div className="command-card command-card-alerts">
        <div className="command-card-head"><div><span>实时告警</span><strong>Live Alarms</strong></div><button type="button" onClick={() => onSectionSelect("alarms")}>更多 ›</button></div>
        <div className="alarm-severity-grid"><div><b>{activeS1Count}</b><span>紧急</span></div><div><b>{activeS2Count}</b><span>重要</span></div><div><b>{activeS3PlusCount}</b><span>提示</span></div></div>
        <div className="command-list">
          {overview.alarms.slice(0, 4).map((alarm) => (
            <button key={alarm.id} type="button" onClick={() => onSectionSelect("alarms")}><span className={`signal-dot severity-${alarm.level.toLowerCase()}`} /><strong>{alarm.title}</strong><em>{alarm.status}</em></button>
          ))}
        </div>
      </div>
      <div className="command-card command-card-energy">
        <div className="command-card-head"><div><span>PUE趋势</span><strong>Energy Structure</strong></div><button type="button" onClick={() => onSectionSelect("energy-efficiency")}>更多 ›</button></div>
        <div className="energy-ring" style={{ "--pue-score": `${Math.min(100, Math.round((overview.site.pueTarget / overview.metrics.pue) * 100))}%` } as CSSProperties}>
          <div><span>当前PUE</span><b>{overview.metrics.pue}</b><em>目标 ≤ {overview.site.pueTarget}</em></div>
        </div>
        <div className="energy-split"><div><span>今日总能耗</span><b>{dailyEnergyKwh.toLocaleString("zh-CN")} kWh</b></div><div><span>可用容量</span><b>{availableCapacityMw} MW</b></div></div>
        <div className="energy-quick-actions">
          {[
            ["pt-rack-a01-power", "单柜功率"],
            ["pt-ups-load", "UPS负载"],
            ["pt-cdu-flow", "CDU流量"]
          ].map(([pointId, label]) => (
            <button key={pointId} type="button" onClick={() => onPointSelect(pointId)}>{label}</button>
          ))}
        </div>
      </div>
      <div className="command-card command-card-workorders">
        <div className="command-card-head"><div><span>工单统计</span><strong>Work Order Flow</strong></div><button type="button" onClick={() => onSectionSelect("workorders")}>更多 ›</button></div>
        <div className="workorder-score"><b>{overview.workOrders.length}</b><span>总工单数</span></div>
        <div className="workorder-bars">
          <div><span>待处理</span><i style={{ width: `${Math.min(100, pendingWorkOrderCount * 18)}%` }} /><b>{pendingWorkOrderCount}</b></div>
          <div><span>已完成</span><i style={{ width: `${Math.min(100, closedWorkOrderCount * 18)}%` }} /><b>{closedWorkOrderCount}</b></div>
          <div><span>证据审计</span><i style={{ width: `${evidenceAuditSummary.averageCompletionPercent}%` }} /><b>{evidenceAuditSummary.averageCompletionPercent}%</b></div>
        </div>
      </div>
      <div className="command-card command-card-devices">
        <div className="command-card-head"><div><span>设备告警Top5</span><strong>Device Alarm Rank</strong></div><button type="button" onClick={() => onSectionSelect("alarms")}>更多 ›</button></div>
        <div className="device-alarm-top">
          {topAlarmAssets.map((asset, index) => (
            <button key={asset.id} type="button" onClick={() => onSectionSelect("alarms")}><span>{index + 1}</span><strong>{asset.label}</strong><i style={{ width: `${Math.min(100, asset.count * 18)}%` }} /><b>{asset.count}</b><em>{asset.serious} 严重</em></button>
          ))}
        </div>
      </div>
    </div>
  );
}
