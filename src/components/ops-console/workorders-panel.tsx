import { CheckCircle2, ClipboardCheck, GitBranch, Workflow } from "lucide-react";
import { allowedNextStatuses, buildEvidenceClosureSummary } from "@/lib/work-order-policy";
import type { Domain, Severity, WorkOrder, WorkOrderStatus } from "@/lib/types";
import { Panel, TableScroller } from "./chrome";

export function WorkOrdersPanel({
  workOrders,
  focusedAlarmIds,
  focusedDomains,
  currentTimeMs,
  filters,
  busy,
  onFilterChange,
  onStart,
  onClose,
  onOpenEditor,
  startWorkOrderReason,
  closeWorkOrderReason
}: {
  workOrders: WorkOrder[];
  focusedAlarmIds: string[];
  focusedDomains: string[];
  currentTimeMs: number;
  filters: {
    query: string;
    status: WorkOrderStatus | "";
    domain: Domain | "";
    severity: Severity | "";
    includeClosed: boolean;
  };
  busy: boolean;
  onFilterChange: (patch: Partial<typeof filters>) => void;
  onStart: (order: WorkOrder) => void;
  onClose: (order: WorkOrder) => void;
  onOpenEditor: (order: WorkOrder) => void;
  startWorkOrderReason: (order: WorkOrder) => string;
  closeWorkOrderReason: (order: WorkOrder) => string;
}) {
  return (
    <Panel id="workorders" title="Work Order Closure" titleZh="工单闭环" icon={<ClipboardCheck size={18} />} className="span-12" subtitle="Evidence-controlled state path: open → in_progress → pending_review → closed." subtitleZh="按 open → in_progress → pending_review → closed 管控证据。">
      {focusedDomains.length > 0 && <div className="twin-focus-note">数字孪生上下文：{focusedDomains.join(" / ")}，已用于工单筛选与高亮。</div>}
      <WorkOrderFilters filters={filters} onFilterChange={onFilterChange} />
      <TableScroller>
        <table className="table ops-responsive-table workorders-responsive-table">
          <thead><tr><th>Priority / 优先级</th><th>Task / 任务</th><th>Close Condition / 关闭条件</th><th>Due / 到期</th><th>Evidence / 证据</th><th>Action / 操作</th></tr></thead>
          <tbody>
            {workOrders.map((order) => {
              const overdue = Date.parse(order.dueAt) < currentTimeMs && order.status !== "closed";
              const nextStatuses = allowedNextStatuses(order.status);
              const evidenceSummary = buildEvidenceClosureSummary(order);
              const startReason = startWorkOrderReason(order);
              const closeReason = closeWorkOrderReason(order);
              const disabledReason = startReason || closeReason;
              const isTwinFocused = Boolean(order.alarmId && focusedAlarmIds.includes(order.alarmId)) || focusedDomains.includes(order.domain);
              return (
                <tr key={order.id} className={isTwinFocused ? "focused-row" : ""}>
                  <td data-label="优先级 / Priority"><span className={`pill severity-${order.severity.toLowerCase()}`}>{order.severity}</span></td>
                  <td data-label="任务 / Task">
                    <div className="font-semibold">{order.title}</div>
                    <div className="muted mt-1">{order.status} · {order.assignee} · {order.domain}</div>
                    <div className="muted mt-1 text-xs">复核：{order.reviewer ?? "未指定"} · 升级：{order.escalationLevel ?? "L1"} · {order.managementCheckpoint ?? "未设置管理复核节点"}</div>
                    {order.businessImpact && <div className="muted mt-1 text-xs">业务影响：{order.businessImpact}</div>}
                    {isTwinFocused && <div className="twin-row-note">来自 3D 数字孪生联动 / Linked from 3D twin</div>}
                    <div className="muted mt-1 text-xs">{nextStatuses.length ? `允许下一步：${nextStatuses.join(" / ")}` : "终态，无后续流转"}</div>
                  </td>
                  <td data-label="关闭条件 / Close">{order.closeCondition}</td>
                  <td data-label="到期 / Due"><div className={`text-sm ${overdue ? "text-amber-300" : ""}`}>{new Date(order.dueAt).toLocaleString("zh-CN")}</div>{overdue && <div className="muted mt-1 text-xs">已超时</div>}</td>
                  <td data-label="证据 / Evidence" className="text-sm">
                    <div>{evidenceSummary.submittedCount}/{evidenceSummary.requiredCount}</div>
                    <div className="evidence-progress compact"><i style={{ width: `${evidenceSummary.completionPercent}%` }} /></div>
                    {evidenceSummary.missing.length > 0 && <div className="muted mt-1 text-xs">缺少：{evidenceSummary.missing.join("、")}</div>}
                  </td>
                  <td data-label="操作 / Action" className="ops-responsive-actions">
                    <div className="ops-action-buttons">
                      <button className="btn" disabled={Boolean(startReason)} title={startReason || "开始处理工单"} onClick={() => onStart(order)}><GitBranch size={15} /> 开始 / Start</button>
                      <button className="btn" disabled={busy} title={busy ? "系统处理中" : "编辑证据"} onClick={() => onOpenEditor(order)}><Workflow size={15} /> 证据 / Evidence</button>
                      <button className="btn success" disabled={Boolean(closeReason)} title={closeReason || "关闭工单"} onClick={() => onClose(order)}><CheckCircle2 size={15} /> 关闭 / Close</button>
                    </div>
                    {disabledReason && <div className="ops-action-hint is-blocked">{disabledReason}</div>}
                  </td>
                </tr>
              );
            })}
            {workOrders.length === 0 && <tr className="ops-responsive-empty"><td colSpan={6} className="muted py-6 text-center text-sm">暂无匹配工单。可从“告警中心”转工单或调整筛选条件。</td></tr>}
          </tbody>
        </table>
      </TableScroller>
    </Panel>
  );
}

function WorkOrderFilters({
  filters,
  onFilterChange
}: {
  filters: { query: string; status: WorkOrderStatus | ""; domain: Domain | ""; severity: Severity | ""; includeClosed: boolean };
  onFilterChange: (patch: Partial<typeof filters>) => void;
}) {
  return (
    <div className="mb-3 flex flex-wrap items-end gap-2">
      <div className="min-w-[220px] flex-1"><div className="muted mb-1 text-xs">Search / 搜索</div><input className="input" value={filters.query} placeholder="按工单ID/标题搜索 / Search by ID or title" onChange={(event) => onFilterChange({ query: event.target.value })} /></div>
      <SelectField label="Status / 状态" value={filters.status} onChange={(value) => onFilterChange({ status: value as WorkOrderStatus | "" })} options={["", "open", "in_progress", "pending_review", "closed"]} />
      <SelectField label="Domain / 域" value={filters.domain} onChange={(value) => onFilterChange({ domain: value as Domain | "" })} options={["", "PWR", "LC", "COOLING", "STR", "BMS", "SAF"]} />
      <SelectField label="Priority / 优先级" value={filters.severity} onChange={(value) => onFilterChange({ severity: value as Severity | "" })} options={["", "P0", "P1", "P2", "P3"]} />
      <label className="flex items-center gap-2 px-2 py-2 text-sm"><input type="checkbox" checked={filters.includeClosed} onChange={(event) => onFilterChange({ includeClosed: event.target.checked })} /><span className="muted text-xs">包含已关闭 / Closed</span></label>
    </div>
  );
}

function SelectField({ label, value, options, onChange }: { label: string; value: string; options: string[]; onChange: (value: string) => void }) {
  return (
    <div className="min-w-[120px]">
      <div className="muted mb-1 text-xs">{label}</div>
      <select className="input" value={value} onChange={(event) => onChange(event.target.value)}>
        {options.map((option) => <option key={option || "all"} value={option}>{option || "全部"}</option>)}
      </select>
    </div>
  );
}
