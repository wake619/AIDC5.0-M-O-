"use client";

import { Bell, Building2, ClipboardCheck, Cpu, Database, Gauge, HardDriveUpload, MonitorCheck } from "lucide-react";
import type { DeliveryQualityAssessment } from "@/lib/delivery-quality";
import type { ManagementSummary } from "@/lib/management-metrics";
import type { DashboardOverview } from "@/lib/types";

interface CommandKpiStripProps {
  overview: DashboardOverview;
  onlinePointRate: string;
  openWorkOrderCount: number;
}

interface ManagementCommandStripProps {
  managementSummary: ManagementSummary;
  onWorkOrdersFocus: () => void;
}

interface DeliveryQualityStripProps {
  deliveryQuality: DeliveryQualityAssessment;
  onSectionFocus: (sectionId: string) => void;
}

export function CommandKpiStrip({ overview, onlinePointRate, openWorkOrderCount }: CommandKpiStripProps) {
  return (
    <section className="command-kpi-strip" aria-label="Operational inventory and status">
      <CommandKpi icon={<Building2 size={24} />} label="数据中心" value={overview.inventory.dataCenters} unit="个" tone="blue" />
      <CommandKpi icon={<Database size={24} />} label="机房" value={overview.inventory.rooms} unit="个" tone="cyan" />
      <CommandKpi icon={<HardDriveUpload size={24} />} label="IT机柜" value={overview.inventory.racks} unit="个" tone="green" />
      <CommandKpi icon={<Cpu size={24} />} label="资产设备" value={overview.inventory.assets} unit="台" tone="blue" />
      <CommandKpi icon={<MonitorCheck size={24} />} label="在线点位" value={`${onlinePointRate}%`} unit="在线率" tone="green" />
      <CommandKpi icon={<Gauge size={24} />} label="PUE" value={overview.metrics.pue} unit="当前" tone="blue" />
      <CommandKpi icon={<Bell size={24} />} label="今日告警" value={overview.metrics.activeAlarms} unit="未处理" tone="orange" />
      <CommandKpi icon={<ClipboardCheck size={24} />} label="今日工单" value={openWorkOrderCount} unit="待处理" tone="orange" />
    </section>
  );
}

export function ManagementCommandStrip({ managementSummary, onWorkOrdersFocus }: ManagementCommandStripProps) {
  return (
    <section className="management-command-strip" aria-label="Management closure summary">
      <div className="management-score-card">
        <span>Management Score / 管理评分</span>
        <b>{managementSummary.score}</b>
        <em>责任覆盖 {managementSummary.ownerCoveragePercent}%</em>
      </div>
      <div className="management-mini-grid">
        <ManagementMetric label="SLA超时" value={managementSummary.activeSlaBreaches} tone={managementSummary.activeSlaBreaches > 0 ? "danger" : "ok"} />
        <ManagementMetric label="临期事项" value={managementSummary.dueSoonItems} tone={managementSummary.dueSoonItems > 0 ? "warn" : "ok"} />
        <ManagementMetric label="升级项" value={managementSummary.escalationItems} tone={managementSummary.escalationItems > 0 ? "warn" : "ok"} />
        <ManagementMetric label="审批项" value={managementSummary.approvalItems} tone={managementSummary.approvalItems > 0 ? "warn" : "ok"} />
      </div>
      <div className="management-focus-list">
        {managementSummary.workOrderSignals.slice(0, 2).map((signal) => (
          <button key={signal.id} type="button" onClick={onWorkOrdersFocus}>
            <strong>{signal.id}</strong>
            <span>{signal.assignee} / {signal.reviewer}</span>
            <em>{signal.slaStatus === "overdue" ? "已超时" : signal.slaStatus === "due_soon" ? "即将到期" : "SLA正常"} · 证据 {signal.evidenceCompletionPercent}%</em>
          </button>
        ))}
      </div>
    </section>
  );
}

export function DeliveryQualityStrip({ deliveryQuality, onSectionFocus }: DeliveryQualityStripProps) {
  return (
    <section className={`delivery-quality-strip delivery-quality-${deliveryQuality.status}`} aria-label="Delivery quality accelerator">
      <div className="delivery-quality-score">
        <span>Delivery Quality / 交付质量</span>
        <b>{deliveryQuality.score}</b>
        <em>{deliveryQuality.status}</em>
      </div>
      <div className="delivery-quality-dimensions">
        {deliveryQuality.dimensions.map((dimension) => (
          <button key={dimension.id} type="button" onClick={() => onSectionFocus(sectionForDimension(dimension.id))}>
            <span>{dimension.label}</span>
            <b>{dimension.score}</b>
            <em>{dimension.status}</em>
          </button>
        ))}
      </div>
      <div className="delivery-quality-actions">
        <strong>加速动作</strong>
        {(deliveryQuality.accelerationActions.length ? deliveryQuality.accelerationActions : ["当前无阻断动作，保持门禁、证据和发布包自动化。"]).slice(0, 2).map((action) => (
          <span key={action}>{action}</span>
        ))}
      </div>
    </section>
  );
}

function CommandKpi({
  icon,
  label,
  value,
  unit,
  tone
}: {
  icon: React.ReactNode;
  label: string;
  value: React.ReactNode;
  unit: string;
  tone: "blue" | "cyan" | "green" | "orange";
}) {
  return (
    <div className={`command-kpi command-kpi-${tone}`}>
      <div className="command-kpi-icon">{icon}</div>
      <div>
        <span>{label}</span>
        <strong>{value}</strong>
        <em>{unit}</em>
      </div>
    </div>
  );
}

function ManagementMetric({
  label,
  value,
  tone
}: {
  label: string;
  value: number;
  tone: "ok" | "warn" | "danger";
}) {
  return (
    <div className={`management-metric management-metric-${tone}`}>
      <span>{label}</span>
      <b>{value}</b>
    </div>
  );
}

function sectionForDimension(dimensionId: string) {
  if (dimensionId === "evidence") return "audit";
  if (dimensionId === "correlation") return "overview";
  return "delivery";
}
