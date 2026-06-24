"use client";

import { BarChart3, ClipboardCheck, DatabaseZap, Gauge, ShieldCheck, Wrench } from "lucide-react";
import { useMemo } from "react";
import { getManagementProcessLink } from "@/lib/management-process-links";
import { buildPpmMaintenanceOverview, type ManagedPpmTask } from "@/lib/ppm-maintenance";
import type { DashboardOverview } from "@/lib/types";
import { MetricEvidence } from "./metric-evidence";

interface PpmMaintenancePanelProps {
  overview: DashboardOverview;
  onFocusAlarms: () => void;
  onFocusWorkOrders: () => void;
  onFocusReports: () => void;
  onSectionSelect: (sectionId: string) => void;
}

export function PpmMaintenancePanel({ overview, onFocusAlarms, onFocusWorkOrders, onFocusReports, onSectionSelect }: PpmMaintenancePanelProps) {
  const ppm = useMemo(() => buildPpmMaintenanceOverview(overview), [overview]);
  const topTasks = ppm.tasks.slice(0, 6);

  return (
    <section id="ppm" className="card ppm-maintenance-panel span-12 section-anchor">
      <div className="ppm-maintenance-head">
        <div>
          <div className="section-eyebrow">PPM MAINTENANCE SYSTEM / 预防性维护管理体系</div>
          <div className="section-title">Planned Preventive Maintenance Board <span>数据中心运维 PPM 维护制度与流程</span></div>
          <div className="section-subtitle">预防为主、计划驱动、降低风险、提升可用性、延长设备寿命、优化运营成本。</div>
          <div className="section-subtitle-zh">按“策略计划 → 任务工单 → 执行记录 → 结果验证 → 问题改进 → 绩效评估”管理维护闭环。</div>
        </div>
        <div className="ppm-summary-grid">
          <SummaryStat label="计划任务" value={ppm.summary.plannedTasks} tone={ppm.summary.plannedTasks > 0 ? "action" : "ok"} />
          <SummaryStat label="临近/待派" value={ppm.summary.dueSoonTasks} tone={ppm.summary.dueSoonTasks > 0 ? "warn" : "ok"} />
          <SummaryStat label="关键任务" value={ppm.summary.criticalTasks} tone={ppm.summary.criticalTasks > 0 ? "critical" : "ok"} />
          <SummaryStat label="设备可用率" value={`${ppm.summary.equipmentAvailability}%`} tone={ppm.summary.equipmentAvailability >= 99.9 ? "ok" : "warn"} />
        </div>
      </div>

      <div className="ppm-lifecycle" aria-label="PPM 维护管理生命周期">
        {ppm.lifecycle.map((stage) => {
          const processLink = getManagementProcessLink("ppm", stage.id);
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

      <div className="ppm-management-grid">
        <div className="ppm-card ppm-task-card">
          <div className="ppm-card-title">
            <ClipboardCheck size={17} />
            <span>维护任务队列 / PPM Task Queue</span>
          </div>
          <div className="ppm-task-list">
            {topTasks.map((task) => (
              <PpmTaskItem key={task.id} task={task} onFocusAlarms={onFocusAlarms} onFocusWorkOrders={onFocusWorkOrders} />
            ))}
          </div>
        </div>

        <div className="ppm-card">
          <div className="ppm-card-title">
            <Wrench size={17} />
            <span>维护类型 / Maintenance Types</span>
          </div>
          <div className="ppm-type-table">
            {ppm.typePolicies.map((policy) => (
              <div key={policy.type}>
                <b className={`ppm-type ppm-type-${policy.type.toLowerCase()}`}>{policy.type}</b>
                <span>{policy.name}</span>
                <em>{policy.typicalCycle}</em>
                <small>{policy.examples.slice(0, 3).join(" / ")}</small>
              </div>
            ))}
          </div>
        </div>

        <div className="ppm-card">
          <div className="ppm-card-title">
            <ShieldCheck size={17} />
            <span>维护级别 / Levels</span>
          </div>
          <div className="ppm-level-table">
            {ppm.levelPolicies.map((policy) => (
              <div key={policy.level}>
                <b className={`ppm-level ppm-level-${policy.level.toLowerCase()}`}>{policy.level}</b>
                <span>{policy.name}</span>
                <em>{policy.responseTarget} 响应 · {policy.resolutionTarget} 解决</em>
                <small>{policy.frequency}</small>
              </div>
            ))}
          </div>
        </div>

        <div className="ppm-card">
          <div className="ppm-card-title">
            <Gauge size={17} />
            <span>KPI 与绩效 / KPI</span>
          </div>
          <div className="ppm-kpi-list">
            {ppm.kpis.map((kpi) => (
              <div key={kpi.label} className={`ppm-kpi ppm-kpi-${kpi.status}`}>
                <span>{kpi.label}</span>
                <b>{kpi.value}</b>
                <em>目标 {kpi.target}</em>
                <MetricEvidence metric={kpi} />
              </div>
            ))}
          </div>
        </div>

        <div className="ppm-card ppm-role-card">
          <div className="ppm-card-title">
            <DatabaseZap size={17} />
            <span>数据记录 / Records</span>
          </div>
          <div className="ppm-record-list">
            {ppm.records.map((record) => (
              <div key={record.name}>
                <b>{record.name}</b>
                <span>{record.retention}</span>
                <em>{record.purpose}</em>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="ppm-covered-systems">
        {ppm.coveredSystems.map((system) => (
          <div key={`${system.name}-${system.domain}`}>
            <b>{system.name}</b>
            <span>{system.scope}</span>
            <em>{system.keyAssets.join(" / ")}</em>
          </div>
        ))}
      </div>

      <div className="ppm-pdca-strip">
        {ppm.pdca.map((phase) => (
          <div key={phase.phase}>
            <span>{phase.phase}</span>
            <b>{phase.title}</b>
            <em>{phase.actions.join(" / ")}</em>
          </div>
        ))}
      </div>

      <div className="ppm-support-row">
        <div className="ppm-card">
          <div className="ppm-card-title">
            <BarChart3 size={17} />
            <span>关键输入输出 / Inputs & Outputs</span>
          </div>
          <div className="ppm-io-list">
            {ppm.inputsOutputs.map((item) => (
              <span key={`${item.input}-${item.output}`}>{item.input} → {item.output}</span>
            ))}
          </div>
        </div>
        <div className="ppm-card">
          <div className="ppm-card-title">
            <DatabaseZap size={17} />
            <span>工具系统 / Support Systems</span>
          </div>
          <div className="ppm-tool-list">
            {ppm.supportSystems.map((system) => (
              <span key={system.name}>{system.name} · {system.output}</span>
            ))}
          </div>
        </div>
        <div className="ppm-card">
          <div className="ppm-card-title">
            <Wrench size={17} />
            <span>持续改进 / Improvement</span>
          </div>
          <div className="ppm-improvement-actions">
            {ppm.improvementActions.map((action) => (
              <button key={action} type="button" onClick={action.includes("任务") || action.includes("SOP") ? onFocusWorkOrders : onFocusReports}>
                {action}
              </button>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

function SummaryStat({ label, value, tone }: { label: string; value: number | string; tone: "ok" | "warn" | "critical" | "action" }) {
  return (
    <div className={`ppm-summary-stat ppm-summary-${tone}`}>
      <span>{label}</span>
      <b>{value}</b>
    </div>
  );
}

function PpmTaskItem({
  task,
  onFocusAlarms,
  onFocusWorkOrders
}: {
  task: ManagedPpmTask;
  onFocusAlarms: () => void;
  onFocusWorkOrders: () => void;
}) {
  return (
    <div className={`ppm-task-item ppm-task-${task.level.toLowerCase()}`}>
      <div>
        <span className={`ppm-level ppm-level-${task.level.toLowerCase()}`}>{task.level}</span>
        <b>{task.title}</b>
        <em>{task.system} · {task.owner} · {task.frequency}</em>
      </div>
      <p>{task.nextAction}</p>
      <div className="ppm-task-meta">
        <span>{task.type}</span>
        <span>{task.stage}</span>
        <span>{task.dueText}</span>
      </div>
      <div className="ppm-task-actions">
        <button type="button" onClick={onFocusAlarms} disabled={task.linkedAlarmIds.length === 0} title={task.linkedAlarmIds.length === 0 ? "当前维护任务暂无关联告警" : "查看关联告警"}>告警 {task.linkedAlarmIds.length}</button>
        <button type="button" onClick={onFocusWorkOrders} disabled={task.linkedWorkOrderIds.length === 0} title={task.linkedWorkOrderIds.length === 0 ? "当前维护任务暂无关联工单" : "查看关联工单"}>工单 {task.linkedWorkOrderIds.length}</button>
      </div>
    </div>
  );
}
