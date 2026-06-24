"use client";

import { BarChart3, ClipboardList, Database, Gauge, LineChart, ServerCog, Target } from "lucide-react";
import { useMemo } from "react";
import { buildCapacityManagementOverview, type ManagedCapacityPlan } from "@/lib/capacity-management";
import { getManagementProcessLink } from "@/lib/management-process-links";
import type { DashboardOverview } from "@/lib/types";
import { MetricEvidence } from "./metric-evidence";

interface CapacityManagementPanelProps {
  overview: DashboardOverview;
  onFocusCapacity: () => void;
  onFocusWorkOrders: () => void;
  onFocusReports: () => void;
  onSectionSelect: (sectionId: string) => void;
}

export function CapacityManagementPanel({ overview, onFocusCapacity, onFocusWorkOrders, onFocusReports, onSectionSelect }: CapacityManagementPanelProps) {
  const capacityManagement = useMemo(() => buildCapacityManagementOverview(overview), [overview]);
  const topPlans = capacityManagement.plans.slice(0, 6);

  return (
    <section id="capacity-management" className="card capacity-management-panel span-12 section-anchor">
      <div className="capacity-management-head">
        <div>
          <div className="section-eyebrow">CAPACITY MANAGEMENT SYSTEM / 容量管理体系</div>
          <div className="section-title">Capacity Planning Command Board <span>数据中心运维容量管理制度与流程</span></div>
          <div className="section-subtitle">科学规划容量、精准监控使用、优化资源配置、保障业务发展。</div>
          <div className="section-subtitle-zh">按“需求收集 → 容量分析 → 容量规划 → 容量实施 → 容量监控 → 容量评估 → 持续优化”闭合容量全生命周期。</div>
        </div>
        <div className="capacity-summary-grid">
          <SummaryStat label="管理对象" value={capacityManagement.summary.managedItems} tone="ok" />
          <SummaryStat label="容量缺口" value={capacityManagement.summary.capacityGaps} tone={capacityManagement.summary.capacityGaps > 0 ? "warn" : "ok"} />
          <SummaryStat label="高风险缺口" value={capacityManagement.summary.severeGaps} tone={capacityManagement.summary.severeGaps > 0 ? "critical" : "ok"} />
          <SummaryStat label="园区规划利用率" value={`${capacityManagement.summary.campusUtilizationRate.value}%`} tone="warn" />
          <SummaryStat label="受监控机柜利用率" value={capacityManagement.summary.monitoredRackUtilizationRate.quality === "unavailable" ? "暂无数据" : `${capacityManagement.summary.monitoredRackUtilizationRate.value}%`} tone={capacityManagement.summary.monitoredRackUtilizationRate.status === "fail" ? "critical" : capacityManagement.summary.monitoredRackUtilizationRate.status === "warn" ? "warn" : "ok"} />
        </div>
      </div>

      <div className="capacity-lifecycle" aria-label="容量管理生命周期">
        {capacityManagement.lifecycle.map((stage) => {
          const processLink = getManagementProcessLink("capacity", stage.id);
          return (
            <button key={stage.id} type="button" title={processLink.reason} onClick={() => onSectionSelect(processLink.targetSection)}>
              <span>{stage.index}</span>
              <b>{stage.title}</b>
              <em>{stage.description}</em>
              <small className="management-process-link">{processLink.label}</small>
              <strong>{stage.activeCount} active</strong>
            </button>
          );
        })}
      </div>

      <div className="capacity-management-grid">
        <div className="capacity-card capacity-plan-card">
          <div className="capacity-card-title">
            <ClipboardList size={17} />
            <span>容量规划队列 / Capacity Planning Queue</span>
          </div>
          <div className="capacity-plan-list">
            {topPlans.map((plan) => (
              <CapacityPlanItem key={plan.id} plan={plan} onFocusCapacity={onFocusCapacity} onFocusWorkOrders={onFocusWorkOrders} />
            ))}
          </div>
        </div>

        <div className="capacity-card">
          <div className="capacity-card-title">
            <Database size={17} />
            <span>容量维度 / Dimensions</span>
          </div>
          <div className="capacity-dimension-list">
            {capacityManagement.dimensions.map((dimension) => (
              <div key={dimension.dimension}>
                <b>{dimension.dimension}</b>
                <span>{dimension.scope}</span>
                <em>{dimension.indicators.join(" / ")}</em>
              </div>
            ))}
          </div>
        </div>

        <div className="capacity-card">
          <div className="capacity-card-title">
            <Gauge size={17} />
            <span>管理基线 / Baselines</span>
          </div>
          <div className="capacity-baseline-table">
            {capacityManagement.baselines.slice(0, 7).map((baseline) => (
              <div key={`${baseline.category}-${baseline.indicator}`}>
                <b>{baseline.indicator}</b>
                <span>{baseline.category}</span>
                <em>建议 {baseline.recommended} · 预警 {baseline.warning} · 严重 {baseline.critical}</em>
              </div>
            ))}
          </div>
        </div>

        <div className="capacity-card">
          <div className="capacity-card-title">
            <Target size={17} />
            <span>KPI / 考核指标</span>
          </div>
          <div className="capacity-kpi-list">
            {capacityManagement.kpis.map((kpi) => (
              <div key={kpi.label} className={`capacity-kpi capacity-kpi-${kpi.status}`}>
                <span>{kpi.label}</span>
                <b>{kpi.value}</b>
                <em>目标 {kpi.target}</em>
                <MetricEvidence metric={kpi} />
              </div>
            ))}
          </div>
        </div>

        <div className="capacity-card">
          <div className="capacity-card-title">
            <ServerCog size={17} />
            <span>角色职责 / Roles</span>
          </div>
          <div className="capacity-role-list">
            {capacityManagement.roles.map((role) => (
              <div key={role.role}>
                <b>{role.role}</b>
                <span>{role.responsibilities.slice(0, 2).join(" / ")}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="capacity-demand-strip">
        {capacityManagement.demandTypes.map((item) => (
          <div key={item.type}>
            <b>{item.type}</b>
            <span>{item.description}</span>
            <em>{item.examples.join(" / ")}</em>
          </div>
        ))}
      </div>

      <div className="capacity-support-row">
        <div className="capacity-card">
          <div className="capacity-card-title">
            <LineChart size={17} />
            <span>报表输出 / Reports</span>
          </div>
          <div className="capacity-report-list">
            {capacityManagement.reports.map((report) => (
              <span key={report.name}>{report.name} · {report.cycle}</span>
            ))}
          </div>
        </div>
        <div className="capacity-card">
          <div className="capacity-card-title">
            <Database size={17} />
            <span>工具与数据源 / Tools</span>
          </div>
          <div className="capacity-tool-list">
            {capacityManagement.tools.map((tool) => (
              <span key={tool.name}>{tool.name} · {tool.dataSource}</span>
            ))}
          </div>
        </div>
        <div className="capacity-card">
          <div className="capacity-card-title">
            <BarChart3 size={17} />
            <span>持续改进 / Improvement</span>
          </div>
          <div className="capacity-improvement-actions">
            {capacityManagement.improvementActions.map((action) => (
              <button key={action} type="button" onClick={action.includes("报告") || action.includes("规划") ? onFocusReports : onFocusCapacity}>
                {action}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="capacity-pdca-strip">
        {capacityManagement.pdca.map((phase) => (
          <div key={phase.phase}>
            <span>{phase.phase}</span>
            <b>{phase.title}</b>
            <em>{phase.actions.join(" / ")}</em>
          </div>
        ))}
      </div>

      <div className="capacity-value-strip">
        {capacityManagement.values.map((value) => (
          <span key={value}>{value}</span>
        ))}
      </div>
    </section>
  );
}

function SummaryStat({ label, value, tone }: { label: string; value: number | string; tone: "ok" | "warn" | "critical" | "action" }) {
  return (
    <div className={`capacity-summary-stat capacity-summary-${tone}`}>
      <span>{label}</span>
      <b>{value}</b>
    </div>
  );
}

function CapacityPlanItem({
  plan,
  onFocusCapacity,
  onFocusWorkOrders
}: {
  plan: ManagedCapacityPlan;
  onFocusCapacity: () => void;
  onFocusWorkOrders: () => void;
}) {
  return (
    <div className={`capacity-plan-item capacity-plan-${plan.severity.toLowerCase()}`}>
      <div>
        <span className={`pill severity-${plan.severity.toLowerCase()}`}>{plan.severity}</span>
        <b>{plan.title}</b>
        <em>{plan.dimension} · {plan.owner} · {plan.demandType}</em>
      </div>
      <p>{plan.recommendation}</p>
      <div className="capacity-plan-meter">
        <span>利用率 {plan.utilizationPercent}%</span>
        <i style={{ width: `${Math.min(100, plan.utilizationPercent)}%` }} />
      </div>
      <div className="capacity-plan-meta">
        <span>{plan.stage}</span>
        <span>缺口 {plan.gapPercent}%</span>
        <span>{plan.targetDate}</span>
      </div>
      <div className="capacity-plan-actions">
        <button type="button" onClick={onFocusCapacity}>容量项 {plan.linkedCapacityIds.length}</button>
        <button type="button" onClick={onFocusWorkOrders} disabled={plan.linkedWorkOrderIds.length === 0} title={plan.linkedWorkOrderIds.length === 0 ? "当前容量计划暂无关联工单" : "查看关联工单"}>工单 {plan.linkedWorkOrderIds.length}</button>
      </div>
    </div>
  );
}
