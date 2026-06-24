"use client";

import { Activity, BarChart3, ClipboardCheck, DatabaseZap, Gauge, Leaf, Lightbulb, Target, Zap } from "lucide-react";
import { useMemo } from "react";
import { buildEnergyEfficiencyOverview, type EnergyOptimizationAction } from "@/lib/energy-efficiency-management";
import { getManagementProcessLink } from "@/lib/management-process-links";
import type { DashboardOverview } from "@/lib/types";
import { MetricEvidence } from "./metric-evidence";

interface EnergyEfficiencyPanelProps {
  overview: DashboardOverview;
  onFocusCapacity: () => void;
  onFocusWorkOrders: () => void;
  onFocusReports: () => void;
  onSectionSelect: (sectionId: string) => void;
}

export function EnergyEfficiencyPanel({ overview, onFocusCapacity, onFocusWorkOrders, onFocusReports, onSectionSelect }: EnergyEfficiencyPanelProps) {
  const energy = useMemo(() => buildEnergyEfficiencyOverview(overview), [overview]);
  const topActions = energy.actions.slice(0, 6);

  return (
    <section id="energy-efficiency" className="card energy-efficiency-panel span-12 section-anchor">
      <div className="energy-efficiency-head">
        <div>
          <div className="section-eyebrow">ENERGY EFFICIENCY MANAGEMENT / 能效管理体系</div>
          <div className="section-title">Energy Efficiency Command Board <span>数据中心运维能效管理制度与流程</span></div>
          <div className="section-subtitle">精细管理、持续优化、降低 PUE、提升能效，实现绿色低碳运营。</div>
          <div className="section-subtitle-zh">按“能效规划 → 数据采集 → 能效监控 → 能效分析 → 能效优化 → 绩效评估 → 持续改进”闭合 PDCA。</div>
        </div>
        <div className="energy-summary-grid">
          <SummaryStat label="PUE" value={energy.summary.pue.toFixed(2)} tone={energy.summary.pueGap > 0.08 ? "critical" : energy.summary.pueGap > 0 ? "warn" : "ok"} />
          <SummaryStat label="DCiE" value={`${energy.summary.dciePercent}%`} tone={energy.summary.dciePercent >= 80 ? "ok" : "warn"} />
          <SummaryStat label="IT负载率" value={`${energy.summary.itLoadRate}%`} tone={energy.summary.itLoadRate >= 70 ? "ok" : "warn"} />
          <SummaryStat label="绩效评分" value={energy.summary.performanceScore} tone={energy.summary.performanceScore >= 85 ? "ok" : "warn"} />
        </div>
      </div>

      <div className="energy-lifecycle" aria-label="能效管理PDCA生命周期">
        {energy.lifecycle.map((stage) => {
          const processLink = getManagementProcessLink("energy", stage.id);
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

      <div className="energy-management-grid">
        <div className="energy-card energy-action-card">
          <div className="energy-card-title">
            <Lightbulb size={17} />
            <span>能效优化动作 / Optimization Queue</span>
          </div>
          <div className="energy-action-list">
            {topActions.map((action) => (
              <EnergyActionItem key={action.id} action={action} onFocusCapacity={onFocusCapacity} onFocusWorkOrders={onFocusWorkOrders} />
            ))}
          </div>
        </div>

        <div className="energy-card">
          <div className="energy-card-title">
            <Gauge size={17} />
            <span>关键指标体系 / Indicators</span>
          </div>
          <div className="energy-indicator-list">
            {energy.indicators.map((indicator) => (
              <div key={indicator.code} className={`energy-indicator energy-indicator-${indicator.status}`}>
                <span>{indicator.code}</span>
                <b>{indicator.value}</b>
                <em>{indicator.name} · 目标 {indicator.target}</em>
                <small>{indicator.quality === "unavailable" ? "暂无实测数据" : indicator.formula} · {indicator.source}</small>
              </div>
            ))}
          </div>
        </div>

        <div className="energy-card">
          <div className="energy-card-title">
            <BarChart3 size={17} />
            <span>能耗结构 / Energy Mix</span>
          </div>
          <div className="energy-mix-list">
            {energy.energyMix.map((item) => (
              <div key={item.name} className="energy-mix-item">
                <div>
                  <b>{item.name}</b>
                  <span>{item.percent}% · {item.loadKw.toLocaleString("zh-CN")} kW</span>
                </div>
                <i style={{ width: `${Math.min(100, item.percent)}%` }} />
                <em>{item.note}</em>
              </div>
            ))}
          </div>
        </div>

        <div className="energy-card">
          <div className="energy-card-title">
            <Target size={17} />
            <span>KPI / 考核指标</span>
          </div>
          <div className="energy-kpi-list">
            {energy.kpis.map((kpi) => (
              <div key={kpi.label} className={`energy-kpi energy-kpi-${kpi.status}`}>
                <span>{kpi.label}</span>
                <b>{kpi.value}</b>
                <em>目标 {kpi.target}</em>
                <MetricEvidence metric={kpi} />
              </div>
            ))}
          </div>
        </div>

        <div className="energy-card">
          <div className="energy-card-title">
            <ClipboardCheck size={17} />
            <span>角色职责 / Roles</span>
          </div>
          <div className="energy-role-list">
            {energy.roles.map((role) => (
              <div key={role.role}>
                <b>{role.role}</b>
                <span>{role.responsibilities.slice(0, 2).join(" / ")}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="energy-support-row">
        <div className="energy-card">
          <div className="energy-card-title">
            <DatabaseZap size={17} />
            <span>监控与数据平台 / Platforms</span>
          </div>
          <div className="energy-platform-list">
            {energy.platforms.map((platform) => (
              <span key={platform.name}>{platform.name} · {platform.purpose}</span>
            ))}
          </div>
        </div>
        <div className="energy-card">
          <div className="energy-card-title">
            <Activity size={17} />
            <span>制度保障 / Guarantees</span>
          </div>
          <div className="energy-guarantee-list">
            {energy.guarantees.map((guarantee) => (
              <span key={guarantee.title}>{guarantee.title} · {guarantee.description}</span>
            ))}
          </div>
        </div>
        <div className="energy-card">
          <div className="energy-card-title">
            <Zap size={17} />
            <span>持续改进 / Improvement</span>
          </div>
          <div className="energy-improvement-actions">
            {energy.improvementActions.map((action) => (
              <button key={action} type="button" onClick={action.includes("工单") ? onFocusWorkOrders : action.includes("报告") || action.includes("绩效") ? onFocusReports : onFocusCapacity}>
                {action}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="energy-pdca-strip">
        {energy.pdca.map((phase) => (
          <div key={phase.phase}>
            <span>{phase.phase}</span>
            <b>{phase.title}</b>
            <em>{phase.actions.join(" / ")}</em>
          </div>
        ))}
      </div>

      <div className="energy-value-strip">
        {energy.values.map((value) => (
          <span key={value}>
            <Leaf size={14} />
            {value}
          </span>
        ))}
      </div>
    </section>
  );
}

function SummaryStat({ label, value, tone }: { label: string; value: number | string; tone: "ok" | "warn" | "critical" }) {
  return (
    <div className={`energy-summary-stat energy-summary-${tone}`}>
      <span>{label}</span>
      <b>{value}</b>
    </div>
  );
}

function EnergyActionItem({
  action,
  onFocusCapacity,
  onFocusWorkOrders
}: {
  action: EnergyOptimizationAction;
  onFocusCapacity: () => void;
  onFocusWorkOrders: () => void;
}) {
  return (
    <div className={`energy-action-item energy-action-${action.severity.toLowerCase()}`}>
      <div>
        <span className={`pill severity-${action.severity.toLowerCase()}`}>{action.severity}</span>
        <b>{action.title}</b>
        <em>{action.type} · {action.owner} · 节能 {action.expectedSavingPercent}%</em>
      </div>
      <p>{action.measure}</p>
      <div className="energy-action-meta">
        <span>{action.stage}</span>
        <span>{action.status}</span>
        <span>{action.trigger}</span>
      </div>
      <div className="energy-action-actions">
        <button type="button" onClick={onFocusCapacity}>容量 {action.linkedCapacityIds.length}</button>
        <button type="button" onClick={onFocusWorkOrders} disabled={action.linkedWorkOrderIds.length === 0} title={action.linkedWorkOrderIds.length === 0 ? "当前能效动作暂无关联工单" : "查看关联工单"}>工单 {action.linkedWorkOrderIds.length}</button>
      </div>
    </div>
  );
}
