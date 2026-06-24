"use client";

import { ClipboardCheck, FileText, GitBranch, UsersRound } from "lucide-react";
import { buildEventManagementOverview, type ManagedEvent } from "@/lib/event-management";
import { getManagementProcessLink } from "@/lib/management-process-links";
import type { DashboardOverview } from "@/lib/types";
import { MetricEvidence } from "./metric-evidence";

interface EventManagementPanelProps {
  overview: DashboardOverview;
  onFocusAlarms: () => void;
  onFocusWorkOrders: () => void;
  onFocusReports: () => void;
  onSectionSelect: (sectionId: string) => void;
}

export function EventManagementPanel({ overview, onFocusAlarms, onFocusWorkOrders, onFocusReports, onSectionSelect }: EventManagementPanelProps) {
  const eventManagement = buildEventManagementOverview(overview);
  const topEvents = eventManagement.events.slice(0, 5);

  return (
    <section id="events" className="card event-management-panel span-12 section-anchor">
      <div className="event-management-head">
        <div>
          <div className="section-eyebrow">EVENT MANAGEMENT SYSTEM / 事件管理体系</div>
          <div className="section-title">Event Lifecycle Command Board <span>数据中心运维事件管理制度与流程</span></div>
          <div className="section-subtitle">快速响应、科学处理、持续改进、保障业务连续性。</div>
          <div className="section-subtitle-zh">按“监测识别 → 记录分类 → 分派响应 → 处理恢复 → 验证关闭 → 复盘改进”承接告警、工单、报告和知识库。</div>
        </div>
        <div className="event-summary-grid">
          <SummaryStat label="活动事件" value={eventManagement.summary.activeEvents} tone={eventManagement.summary.activeEvents > 0 ? "warn" : "ok"} />
          <SummaryStat label="重大事件" value={eventManagement.summary.majorEvents} tone={eventManagement.summary.majorEvents > 0 ? "critical" : "ok"} />
          <SummaryStat label="超时事件" value={eventManagement.summary.overdueEvents} tone={eventManagement.summary.overdueEvents > 0 ? "critical" : "ok"} />
          <SummaryStat label="待验证" value={eventManagement.summary.verifyingEvents} tone={eventManagement.summary.verifyingEvents > 0 ? "action" : "ok"} />
        </div>
      </div>

      <div className="event-lifecycle" aria-label="事件管理生命周期">
        {eventManagement.lifecycle.map((stage) => {
          const processLink = getManagementProcessLink("event", stage.id);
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

      <div className="event-management-grid">
        <div className="event-card event-queue">
          <div className="event-card-title">
            <ClipboardCheck size={17} />
            <span>事件队列 / Active Event Queue</span>
          </div>
          <div className="event-list">
            {topEvents.map((event) => (
              <EventQueueItem key={event.id} event={event} onFocusAlarms={onFocusAlarms} onFocusWorkOrders={onFocusWorkOrders} />
            ))}
            {topEvents.length === 0 && <div className="event-empty-state">当前无活动事件 / No active events.</div>}
          </div>
        </div>

        <div className="event-card">
          <div className="event-card-title">
            <GitBranch size={17} />
            <span>分级标准 / Severity Standard</span>
          </div>
          <div className="event-severity-table">
            {eventManagement.severityPolicies.map((policy) => (
              <div key={policy.severity}>
                <b className={`event-severity event-severity-${policy.severity.toLowerCase()}`}>{policy.severity}</b>
                <span>{policy.name}</span>
                <em>{policy.responseTargetMinutes}分钟响应 · {policy.resolutionTargetHours}小时解决</em>
                <small>{policy.escalation}</small>
              </div>
            ))}
          </div>
        </div>

        <div className="event-card">
          <div className="event-card-title">
            <UsersRound size={17} />
            <span>角色职责 / Roles</span>
          </div>
          <div className="event-role-list">
            {eventManagement.roles.slice(0, 6).map((role) => (
              <div key={role.role}>
                <b>{role.role}</b>
                <span>{role.responsibilities.slice(0, 2).join(" / ")}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="event-card">
          <div className="event-card-title">
            <FileText size={17} />
            <span>KPI 与改进 / KPI & Improvement</span>
          </div>
          <div className="event-kpi-list">
            {eventManagement.kpis.map((kpi) => (
              <div key={kpi.label} className={`event-kpi event-kpi-${kpi.status}`}>
                <span>{kpi.label}</span>
                <b>{kpi.value}</b>
                <em>目标 {kpi.target}</em>
                <MetricEvidence metric={kpi} />
              </div>
            ))}
          </div>
          <div className="event-improvement-actions">
            {eventManagement.improvementActions.slice(0, 3).map((action) => (
              <button key={action} type="button" onClick={action.includes("报告") || action.includes("RCA") ? onFocusReports : onFocusWorkOrders}>
                {action}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="event-support-systems">
        {eventManagement.supportSystems.map((system) => (
          <div key={system.name}>
            <b>{system.name}</b>
            <span>{system.purpose}</span>
            <em>{system.handoff}</em>
          </div>
        ))}
      </div>
    </section>
  );
}

function SummaryStat({ label, value, tone }: { label: string; value: number; tone: "ok" | "warn" | "critical" | "action" }) {
  return (
    <div className={`event-summary-stat event-summary-${tone}`}>
      <span>{label}</span>
      <b>{value}</b>
    </div>
  );
}

function EventQueueItem({
  event,
  onFocusAlarms,
  onFocusWorkOrders
}: {
  event: ManagedEvent;
  onFocusAlarms: () => void;
  onFocusWorkOrders: () => void;
}) {
  return (
    <div className={`event-queue-item event-queue-${event.severity.toLowerCase()}`}>
      <div>
        <span className={`event-severity event-severity-${event.severity.toLowerCase()}`}>{event.severity}</span>
        <b>{event.title}</b>
        <em>{event.category} · {event.domain} · {event.owner}</em>
      </div>
      <p>{event.nextAction}</p>
      <div className="event-queue-meta">
        <span>{event.stage}</span>
        <span>{event.minutesOpen}min</span>
        <span>{event.overdue ? "超时" : "时限内"}</span>
      </div>
      <div className="event-queue-actions">
        <button type="button" onClick={onFocusAlarms} disabled={event.linkedAlarmIds.length === 0} title={event.linkedAlarmIds.length === 0 ? "当前事件暂无关联告警" : "查看关联告警"}>告警 {event.linkedAlarmIds.length}</button>
        <button type="button" onClick={onFocusWorkOrders} disabled={event.linkedWorkOrderIds.length === 0} title={event.linkedWorkOrderIds.length === 0 ? "当前事件暂无关联工单" : "查看关联工单"}>工单 {event.linkedWorkOrderIds.length}</button>
      </div>
    </div>
  );
}
