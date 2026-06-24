import { Bell, CheckCircle2, ClipboardCheck, Lock, Play, ShieldCheck, Workflow } from "lucide-react";
import { defaultControlTicketId, evaluateControlExecutionForm } from "@/lib/control-execution-form";
import { formatControlExecutionEvidence, type ControlExecutionRecord } from "@/lib/control-execution-evidence";
import type { buildManagementSummary } from "@/lib/management-metrics";
import type { AlarmEvent, ControlRecommendation, DashboardOverview, UserRole } from "@/lib/types";
import { Panel, TableScroller } from "./chrome";

type ManagementSummary = ReturnType<typeof buildManagementSummary>;

export function AlarmsPanel({
  overview,
  managementSummary,
  focusedAlarmIds,
  focusedDomains,
  role,
  busy,
  onAckAlarm,
  onCreateWorkOrder,
  onCreateRecommendation
}: {
  overview: DashboardOverview;
  managementSummary: ManagementSummary;
  focusedAlarmIds: string[];
  focusedDomains: string[];
  role: UserRole;
  busy: boolean;
  onAckAlarm: (alarm: AlarmEvent) => void;
  onCreateWorkOrder: (alarm: AlarmEvent) => void;
  onCreateRecommendation: (alarm?: AlarmEvent) => void;
}) {
  return (
    <Panel id="alarms" title="Alarm Response Center" titleZh="告警中心" icon={<Bell size={18} />} className="span-12" subtitle="Acknowledge, dispatch and generate control plans from live alarms." subtitleZh="从活动告警进入确认、转工单和控制建议。">
      {focusedAlarmIds.length > 0 && <div className="twin-focus-note">数字孪生已定位 {focusedAlarmIds.length} 条关联告警 / Digital twin context applied.</div>}
      <TableScroller>
        <table className="table ops-responsive-table alarms-responsive-table">
          <thead><tr><th>Level / 等级</th><th>Alarm / 告警</th><th>Owner & SLA / 责任</th><th>Status / 状态</th><th>Action / 动作</th></tr></thead>
          <tbody>
            {overview.alarms.map((alarm) => {
              const writeBlocked = role === "viewer";
              const isTwinFocused = focusedAlarmIds.includes(alarm.id) || focusedDomains.includes(alarm.domain);
              const alarmSignal = managementSummary.alarmSignals.find((signal) => signal.id === alarm.id);
              const actionHint = writeBlocked
                ? "当前身份为 viewer，仅允许查看告警。"
                : busy
                  ? "系统正在处理上一项操作，请稍候。"
                  : alarm.status !== "active"
                    ? `告警状态为 ${alarm.status}，无需重复确认。`
                    : "可确认告警、转工单或生成控制建议。";
              return (
                <tr key={alarm.id} className={isTwinFocused ? "focused-row" : ""}>
                  <td data-label="等级 / Level"><span className={`pill severity-${alarm.level.toLowerCase()}`}>{alarm.level}</span></td>
                  <td data-label="告警 / Alarm">
                    <div className="font-semibold">{alarm.title}</div>
                    <div className="muted mt-1">{alarm.description}</div>
                    {alarm.businessImpact && <div className="muted mt-1 text-xs">业务影响：{alarm.businessImpact}</div>}
                    {isTwinFocused && <div className="twin-row-note">来自 3D 数字孪生联动 / Linked from 3D twin</div>}
                  </td>
                  <td data-label="责任 / Owner" className="text-xs">
                    <div className="font-semibold">{alarm.ownerTeam ?? "未定义责任组"}</div>
                    <div className={`mt-1 sla-pill sla-${alarmSignal?.slaStatus ?? "ok"}`}>{alarmSignal ? `${alarmSignal.ageMinutes}/${alarmSignal.slaMinutes}分钟` : "无SLA"}</div>
                    <div className="muted mt-1">{alarm.runbook ?? "未绑定Runbook"}</div>
                  </td>
                  <td data-label="状态 / Status">{alarm.status}</td>
                  <td data-label="动作 / Action" className="ops-responsive-actions">
                    <div className="ops-action-buttons">
                      <button className="btn" disabled={busy || writeBlocked || alarm.status !== "active"} title={writeBlocked ? "Viewer 仅允许查看" : alarm.status !== "active" ? `当前状态 ${alarm.status}` : "确认活动告警"} onClick={() => onAckAlarm(alarm)}><CheckCircle2 size={15} /> 确认 / Ack</button>
                      <button className="btn" disabled={busy || writeBlocked} title={writeBlocked ? "Viewer 仅允许查看" : busy ? "系统处理中" : "创建关联工单"} onClick={() => onCreateWorkOrder(alarm)}><ClipboardCheck size={15} /> 转工单 / Ticket</button>
                      <button className="btn primary" disabled={busy || writeBlocked} title={writeBlocked ? "Viewer 仅允许查看" : busy ? "系统处理中" : "生成控制建议"} onClick={() => onCreateRecommendation(alarm)}><Workflow size={15} /> 建议 / Plan</button>
                    </div>
                    <div className={`ops-action-hint ${writeBlocked || busy ? "is-blocked" : ""}`}>{actionHint}</div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </TableScroller>
    </Panel>
  );
}

export function ControlPanel({
  recommendations,
  controlTicketIds,
  controlSecondApprovers,
  controlExecutionRecords,
  role,
  busy,
  onTicketChange,
  onSecondApproverChange,
  onApprove,
  onExecute
}: {
  recommendations: ControlRecommendation[];
  controlTicketIds: Record<string, string>;
  controlSecondApprovers: Record<string, string>;
  controlExecutionRecords: Record<string, ControlExecutionRecord>;
  role: UserRole;
  busy: boolean;
  onTicketChange: (id: string, value: string) => void;
  onSecondApproverChange: (id: string, value: string) => void;
  onApprove: (recommendation: ControlRecommendation) => void;
  onExecute: (recommendation: ControlRecommendation) => void;
}) {
  return (
    <Panel id="control" title="Control Approval" titleZh="控制建议审批" icon={<ShieldCheck size={18} />} className="span-12" subtitle="Only Manager can approve and simulate execution." subtitleZh="只允许 manager 审批并模拟执行。">
      <div className="space-y-3">
        {recommendations.map((item) => {
          const ticketId = controlTicketIds[item.id] ?? defaultControlTicketId(item);
          const secondApprover = controlSecondApprovers[item.id] ?? "";
          const executionRecord = controlExecutionRecords[item.id];
          const executionEvidenceLines = executionRecord ? formatControlExecutionEvidence(executionRecord) : [];
          const executionForm = evaluateControlExecutionForm({ ticketId, secondApprover, actor: "运维负责人" });
          const managerRequired = role !== "manager";
          const executeDisabled = busy || managerRequired || item.status !== "approved" || !executionForm.ready;
          return (
            <div key={item.id} className="rounded-lg border border-slate-700 bg-slate-950/40 p-3">
              <div className="flex items-center justify-between gap-2"><div className="font-semibold">{item.title}</div><span className={`pill severity-${item.riskLevel.toLowerCase()}`}>{item.status}</span></div>
              <div className="muted mt-2 text-sm">{item.impactScope}</div>
              <div className="mt-3 text-sm">{item.recommendation}</div>
              <div className="muted mt-2 text-xs">回退：{item.rollbackPlan}</div>
              <div className="control-management-detail"><span>窗口：{item.changeWindow ?? "待排期"}</span><span>审批：{item.approvalPolicy ?? "按控制审批边界执行"}</span><span>恢复：{item.estimatedRecoveryMinutes ? `${item.estimatedRecoveryMinutes}分钟` : "待评估"}</span></div>
              {item.status === "approved" && (
                <div className="mt-3 grid gap-2 md:grid-cols-2">
                  <label className="text-xs"><span className="muted">控制票据 / Ticket</span><input className="input mt-1" value={ticketId} placeholder="TKT-20260603-001" onChange={(event) => onTicketChange(item.id, event.target.value)} /></label>
                  <label className="text-xs"><span className="muted">第二复核人 / 2nd reviewer</span><input className="input mt-1" value={secondApprover} placeholder="安全复核人" onChange={(event) => onSecondApproverChange(item.id, event.target.value)} /></label>
                  {!executionForm.ready && <div className="muted md:col-span-2 text-xs">执行前需补齐：{executionForm.missing.join("、")}</div>}
                </div>
              )}
              {item.executionResult && <div className="mt-2 rounded-md border border-emerald-500/30 bg-emerald-500/10 p-2 text-xs text-emerald-100">{item.executionResult}</div>}
              {executionRecord && <div className="mt-2 rounded-md border border-sky-400/30 bg-sky-400/10 p-2 text-xs text-sky-50"><div className="mb-1 font-semibold">网关审计证据 / Gateway Evidence</div><ul className="space-y-1">{executionEvidenceLines.map((line) => <li key={line}>{line}</li>)}</ul></div>}
              <div className="mt-3 flex flex-wrap gap-2">
                <button className="btn success" disabled={busy || managerRequired || item.status !== "draft"} title={managerRequired ? "当前有效身份不是 manager" : busy ? "系统处理中" : item.status !== "draft" ? `当前状态 ${item.status}` : "审批控制建议"} onClick={() => onApprove(item)}><Lock size={15} /> 审批 / Approve</button>
                <button className="btn danger" disabled={executeDisabled} title={managerRequired ? "当前有效身份不是 manager" : !executionForm.ready ? `缺少：${executionForm.missing.join("、")}` : item.status !== "approved" ? `需先审批，当前为 ${item.status}` : "执行 dry-run 控制网关"} onClick={() => onExecute(item)}><Play size={15} /> 网关执行 / Gateway Execute</button>
              </div>
              {(managerRequired || busy) && <div className="ops-action-hint is-blocked">{managerRequired ? "需要 manager 身份才能审批或执行控制动作。" : "系统正在处理上一项操作，请稍候。"}</div>}
            </div>
          );
        })}
      </div>
    </Panel>
  );
}
