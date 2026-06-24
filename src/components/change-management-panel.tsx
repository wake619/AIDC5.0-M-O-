"use client";

import { CalendarClock, ClipboardList, FileCheck2, ShieldAlert, UsersRound } from "lucide-react";
import { useMemo } from "react";
import { buildChangeManagementOverview, type ManagedChange } from "@/lib/change-management";
import { getManagementProcessLink } from "@/lib/management-process-links";
import type { DashboardOverview } from "@/lib/types";
import { MetricEvidence } from "./metric-evidence";

interface ChangeManagementPanelProps {
  overview: DashboardOverview;
  onFocusControl: () => void;
  onFocusWorkOrders: () => void;
  onFocusReports: () => void;
  onSectionSelect: (sectionId: string) => void;
}

export function ChangeManagementPanel({ overview, onFocusControl, onFocusWorkOrders, onFocusReports, onSectionSelect }: ChangeManagementPanelProps) {
  const changeManagement = useMemo(() => buildChangeManagementOverview(overview), [overview]);
  const topChanges = changeManagement.changes.slice(0, 5);

  return (
    <section id="changes" className="card change-management-panel span-12 section-anchor">
      <div className="change-management-head">
        <div>
          <div className="section-eyebrow">CHANGE MANAGEMENT SYSTEM / 变更管理体系</div>
          <div className="section-title">Change Governance Command Board <span>数据中心运维变更管理制度与流程</span></div>
          <div className="section-subtitle">规范变更流程、控制变更风险、保障业务连续、持续优化改进。</div>
          <div className="section-subtitle-zh">按“申请 → 风险评估 → 审批 → 计划 → 实施 → 验证 → 关闭”承接控制建议、容量风险、工单和审计证据。</div>
        </div>
        <div className="change-summary-grid">
          <SummaryStat label="活动变更" value={changeManagement.summary.activeChanges} tone={changeManagement.summary.activeChanges > 0 ? "action" : "ok"} />
          <SummaryStat label="待评审/审批" value={changeManagement.summary.approvalRequired} tone={changeManagement.summary.approvalRequired > 0 ? "warn" : "ok"} />
          <SummaryStat label="高风险" value={changeManagement.summary.highRiskChanges} tone={changeManagement.summary.highRiskChanges > 0 ? "critical" : "ok"} />
          <SummaryStat label="回退就绪" value={`${changeManagement.summary.rollbackReadyPercent}%`} tone={changeManagement.summary.rollbackReadyPercent === 100 ? "ok" : "warn"} />
        </div>
      </div>

      <div className="change-lifecycle" aria-label="变更管理生命周期">
        {changeManagement.lifecycle.map((stage) => {
          const processLink = getManagementProcessLink("change", stage.id);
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

      <div className="change-management-grid">
        <div className="change-card change-queue">
          <div className="change-card-title">
            <ClipboardList size={17} />
            <span>变更队列 / Governed Change Queue</span>
          </div>
          <div className="change-list">
            {topChanges.map((change) => (
              <ChangeQueueItem key={change.id} change={change} onFocusControl={onFocusControl} onFocusWorkOrders={onFocusWorkOrders} />
            ))}
            {topChanges.length === 0 && <div className="change-empty-state">当前无活动变更 / No active changes.</div>}
          </div>
        </div>

        <div className="change-card">
          <div className="change-card-title">
            <ShieldAlert size={17} />
            <span>分类与分级 / Classification</span>
          </div>
          <div className="change-classification-table">
            {changeManagement.classifications.map((policy) => (
              <div key={policy.classId}>
                <b className={`change-class change-class-${policy.classId.toLowerCase()}`}>{policy.classId}</b>
                <span>{policy.name}</span>
                <em>{policy.definition}</em>
                <small>{policy.approval}</small>
              </div>
            ))}
          </div>
        </div>

        <div className="change-card">
          <div className="change-card-title">
            <CalendarClock size={17} />
            <span>窗口与风险 / Window & Risk</span>
          </div>
          <div className="change-window-grid">
            {changeManagement.windows.map((window) => (
              <div key={window.environment}>
                <b>{window.environment}</b>
                <span>{window.window}</span>
                <em>{window.rule}</em>
              </div>
            ))}
          </div>
          <div className="change-risk-list">
            {changeManagement.riskDimensions.slice(0, 4).map((dimension) => (
              <span key={dimension.name}>{dimension.name} · {dimension.weight}%</span>
            ))}
          </div>
        </div>

        <div className="change-card">
          <div className="change-card-title">
            <FileCheck2 size={17} />
            <span>KPI 与记录 / KPI & Records</span>
          </div>
          <div className="change-kpi-list">
            {changeManagement.kpis.map((kpi) => (
              <div key={kpi.label} className={`change-kpi change-kpi-${kpi.status}`}>
                <span>{kpi.label}</span>
                <b>{kpi.value}</b>
                <em>目标 {kpi.target}</em>
                <MetricEvidence metric={kpi} />
              </div>
            ))}
          </div>
          <div className="change-records">
            {changeManagement.records.slice(0, 5).map((record) => (
              <span key={record}>{record}</span>
            ))}
          </div>
        </div>

        <div className="change-card change-roles">
          <div className="change-card-title">
            <UsersRound size={17} />
            <span>角色职责 / Roles</span>
          </div>
          <div className="change-role-list">
            {changeManagement.roles.slice(0, 7).map((role) => (
              <div key={role.role}>
                <b>{role.role}</b>
                <span>{role.responsibilities.slice(0, 2).join(" / ")}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="change-control-strip">
        {changeManagement.controls.map((control) => (
          <span key={control}>{control}</span>
        ))}
      </div>

      <div className="change-support-systems">
        {changeManagement.supportSystems.map((system) => (
          <div key={system.name}>
            <b>{system.name}</b>
            <span>{system.purpose}</span>
            <em>{system.evidence}</em>
          </div>
        ))}
      </div>

      <div className="change-improvement-actions">
        {changeManagement.improvementActions.map((action) => (
          <button key={action} type="button" onClick={action.includes("审批") || action.includes("回退") ? onFocusControl : onFocusReports}>
            {action}
          </button>
        ))}
      </div>
    </section>
  );
}

function SummaryStat({ label, value, tone }: { label: string; value: number | string; tone: "ok" | "warn" | "critical" | "action" }) {
  return (
    <div className={`change-summary-stat change-summary-${tone}`}>
      <span>{label}</span>
      <b>{value}</b>
    </div>
  );
}

function ChangeQueueItem({
  change,
  onFocusControl,
  onFocusWorkOrders
}: {
  change: ManagedChange;
  onFocusControl: () => void;
  onFocusWorkOrders: () => void;
}) {
  return (
    <div className={`change-queue-item change-queue-${change.classId.toLowerCase()}`}>
      <div>
        <span className={`change-class change-class-${change.classId.toLowerCase()}`}>{change.classId}</span>
        <b>{change.title}</b>
        <em>{change.domain} · {change.owner} · 风险 {change.riskScore}</em>
      </div>
      <p>{change.nextAction}</p>
      <div className="change-queue-meta">
        <span>{change.stage}</span>
        <span>{change.plannedWindow}</span>
        <span>{change.rollbackReady ? "回退就绪" : "缺回退方案"}</span>
      </div>
      <div className="change-queue-actions">
        <button type="button" onClick={onFocusControl}>审批/控制 {change.linkedRecommendationIds.length}</button>
        <button type="button" onClick={onFocusWorkOrders} disabled={change.linkedWorkOrderIds.length === 0} title={change.linkedWorkOrderIds.length === 0 ? "当前变更暂无关联工单" : "查看关联工单"}>工单 {change.linkedWorkOrderIds.length}</button>
      </div>
    </div>
  );
}
