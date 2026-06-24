import { Archive, Database, FileText, HardDriveUpload, RefreshCcw, ShieldCheck, Thermometer } from "lucide-react";
import type { buildDeliveryActionPlan } from "@/lib/delivery-action-plan";
import type { buildDeliveryPackageManifest } from "@/lib/delivery-package";
import type { buildEvidenceAuditSummary } from "@/lib/evidence-audit";
import type { buildOperationsSop } from "@/lib/operations-sop";
import type { buildReleaseAcceptanceChecklist } from "@/lib/release-acceptance";
import type { AuditLog, Report, UserRole } from "@/lib/types";
import { Panel, TableScroller } from "./chrome";
import { DeliveryPackagePanel } from "./delivery-package-panel";
import type { GeneratedReportPayload } from "./types";

type DeliveryPackageManifest = ReturnType<typeof buildDeliveryPackageManifest>;
type DeliveryActionPlan = ReturnType<typeof buildDeliveryActionPlan>;
type ReleaseAcceptanceChecklist = ReturnType<typeof buildReleaseAcceptanceChecklist>;
type OperationsSop = ReturnType<typeof buildOperationsSop>;
type EvidenceAuditSummary = ReturnType<typeof buildEvidenceAuditSummary>;
type AuditFilterState = {
  actor: string;
  role: UserRole | "";
  action: string;
  targetId: string;
  requestId: string;
  tenantId: string;
  sinceHours: number;
};

const auditContextFields = new Set(["requestId", "tenantId", "tokenId", "authMode", "sourceIp"]);

export function ReportsPanel({
  report,
  role,
  busy,
  deliveryPackageManifest,
  releaseAcceptanceChecklist,
  operationsSop,
  deliveryActionPlan,
  onGenerateReport,
  onExportReportMarkdown,
  onSyncArchive,
  onImportFile,
  onExportDeliveryPackageManifest,
  onExportReleaseAcceptanceChecklist,
  onExportDeliveryActionPlan,
  onExportOperationsSop,
  onExportControlRollbackSop,
  onSectionSelect
}: {
  report: GeneratedReportPayload | null;
  role: UserRole;
  busy: boolean;
  deliveryPackageManifest: DeliveryPackageManifest;
  releaseAcceptanceChecklist: ReleaseAcceptanceChecklist;
  operationsSop: OperationsSop;
  deliveryActionPlan: DeliveryActionPlan;
  onGenerateReport: (type: Report["type"]) => void;
  onExportReportMarkdown: () => void;
  onSyncArchive: () => void;
  onImportFile: (kind: "assets" | "points", file?: File) => void;
  onExportDeliveryPackageManifest: () => void;
  onExportReleaseAcceptanceChecklist: () => void;
  onExportDeliveryActionPlan: () => void;
  onExportOperationsSop: () => void;
  onExportControlRollbackSop: () => void;
  onSectionSelect: (sectionId: string) => void;
}) {
  return (
    <Panel id="reports" title="Import, Report & Local Archive" titleZh="导入、报告与本地归档" icon={<Database size={18} />} className="span-12" subtitle="Import base data, generate reports and prepare local delivery artifacts for GitHub release packages." subtitleZh="导入基础数据，生成报告，并纳入本地交付归档与 GitHub 发布包。">
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="rounded-lg border border-slate-700 bg-slate-950/40 p-3">
          <div className="mb-2 flex items-center gap-2 font-semibold"><HardDriveUpload size={16} /> Asset / Rack Import 资产/机柜导入</div>
          <input className="input" type="file" accept=".csv,.xlsx" disabled={role === "viewer"} title={role === "viewer" ? "Viewer 仅允许查看" : "导入资产和机柜数据；支持 CSV/.xlsx，最大 5MiB"} onChange={(event) => onImportFile("assets", event.target.files?.[0])} />
          <div className="muted mt-2 text-xs">字段示例：id,name,roomId,powerKw,designPowerKw,weightKg</div>
        </div>
        <div className="rounded-lg border border-slate-700 bg-slate-950/40 p-3">
          <div className="mb-2 flex items-center gap-2 font-semibold"><Thermometer size={16} /> Point Import 点表导入</div>
          <input className="input" type="file" accept=".csv,.xlsx" disabled={role === "viewer"} title={role === "viewer" ? "Viewer 仅允许查看" : "导入点表数据；支持 CSV/.xlsx，最大 5MiB"} onChange={(event) => onImportFile("points", event.target.files?.[0])} />
          <div className="muted mt-2 text-xs">字段示例：id,name,assetId,unit,address,warning,critical</div>
        </div>
        <div className="rounded-lg border border-slate-700 bg-slate-950/40 p-3">
          <div className="mb-2 flex items-center gap-2 font-semibold"><FileText size={16} /> Report Center 报告中心</div>
          <div className="flex flex-wrap gap-2">
            <button className="btn" disabled={busy || role === "viewer"} title={role === "viewer" ? "Viewer 仅允许查看" : "生成风险报告"} onClick={() => onGenerateReport("risk")}>风险报告 / Risk</button>
            <button className="btn" disabled={busy || role === "viewer"} title={role === "viewer" ? "Viewer 仅允许查看" : "生成容量报告"} onClick={() => onGenerateReport("capacity")}>容量报告 / Capacity</button>
            <button className="btn" disabled={busy || !report} title={!report ? "请先生成报告" : "下载当前报告 Markdown"} onClick={onExportReportMarkdown}>下载报告 / Download</button>
            <button className="btn primary" disabled={busy || !report || role !== "manager"} title={role !== "manager" ? "只有 manager 可以执行本地归档" : !report ? "请先生成报告" : "同步到本地交付归档"} onClick={onSyncArchive}>本地归档 / Archive</button>
          </div>
        </div>
      </div>
      {report && <pre className="mt-4 max-h-72 overflow-auto rounded-lg border border-slate-700 bg-slate-950 p-4 text-xs leading-6 text-slate-200">{report.markdown}</pre>}
      <DeliveryPackagePanel
        deliveryPackageManifest={deliveryPackageManifest}
        releaseAcceptanceChecklist={releaseAcceptanceChecklist}
        operationsSop={operationsSop}
        deliveryActionPlan={deliveryActionPlan}
        onExportDeliveryPackageManifest={onExportDeliveryPackageManifest}
        onExportReleaseAcceptanceChecklist={onExportReleaseAcceptanceChecklist}
        onExportDeliveryActionPlan={onExportDeliveryActionPlan}
        onExportOperationsSop={onExportOperationsSop}
        onExportControlRollbackSop={onExportControlRollbackSop}
        onSectionSelect={onSectionSelect}
      />
    </Panel>
  );
}

export function AuditPanel({
  evidenceAuditSummary,
  auditLogs,
  auditTotal,
  auditNextOffset,
  role,
  busy,
  filters,
  onFilterChange,
  onRefresh,
  onExportAuditCsv,
  onLoadMore
}: {
  evidenceAuditSummary: EvidenceAuditSummary;
  auditLogs: AuditLog[];
  auditTotal: number;
  auditNextOffset: number | null;
  role: UserRole;
  busy: boolean;
  filters: AuditFilterState;
  onFilterChange: (patch: Partial<AuditFilterState>) => void;
  onRefresh: () => void;
  onExportAuditCsv: () => void;
  onLoadMore: () => void;
}) {
  return (
    <Panel id="audit" title="Security Audit Trail" titleZh="安全审计日志" icon={<ShieldCheck size={18} />} className="span-12" subtitle="Trace critical actions and export CSV evidence for delivery review." subtitleZh="留存关键动作，支持交付复核和 CSV 导出。">
      <AuditSummary evidenceAuditSummary={evidenceAuditSummary} />
      <AuditFilters filters={filters} role={role} busy={busy} loaded={auditLogs.length} total={auditTotal} onFilterChange={onFilterChange} onRefresh={onRefresh} onExportAuditCsv={onExportAuditCsv} />
      <TableScroller>
        <table className="table ops-responsive-table audit-responsive-table">
          <thead><tr><th>Time / 时间</th><th>Actor / 操作者</th><th>Action / 动作</th><th>Target / 对象</th><th>Trace / 追踪上下文</th><th>Detail / 业务详情</th></tr></thead>
          <tbody>
            {auditLogs.map((log) => (
              <tr key={log.id}>
                <td data-label="时间 / Time" className="whitespace-nowrap">{new Date(log.createdAt).toLocaleString()}</td>
                <td data-label="操作者 / Actor"><div className="font-semibold">{log.actor}</div><div className="muted mt-1 text-xs">{log.role}</div></td>
                <td data-label="动作 / Action" className="font-mono text-xs">{log.action}</td>
                <td data-label="对象 / Target" className="font-mono text-xs">{log.targetId}</td>
                <td data-label="追踪 / Trace"><AuditTrace detail={log.detail} onFilterChange={onFilterChange} /></td>
                <td data-label="详情 / Detail" className="text-xs"><pre className="max-w-[440px] whitespace-pre-wrap break-words">{JSON.stringify(businessAuditDetail(log.detail), null, 2)}</pre></td>
              </tr>
            ))}
            {auditLogs.length === 0 && <tr className="ops-responsive-empty"><td colSpan={6} className="muted py-6 text-center text-sm">暂无审计记录。执行“转工单 / 审批 / 模拟执行 / 本地归档”等动作后会写入审计日志。</td></tr>}
          </tbody>
        </table>
      </TableScroller>
      {auditNextOffset !== null && <div className="mt-3 flex justify-center"><button className="btn" disabled={busy} onClick={onLoadMore}>加载更多 / Load More</button></div>}
    </Panel>
  );
}

function AuditTrace({ detail, onFilterChange }: { detail: Record<string, unknown>; onFilterChange: (patch: Partial<AuditFilterState>) => void }) {
  const requestId = textDetail(detail, "requestId");
  const tenantId = textDetail(detail, "tenantId");
  const tokenId = textDetail(detail, "tokenId");
  const authMode = textDetail(detail, "authMode");
  const sourceIp = textDetail(detail, "sourceIp");

  if (!requestId && !tenantId) return <span className="muted text-xs">Legacy / 历史记录</span>;
  return (
    <div className="audit-trace-cell">
      <button type="button" title="按 Request ID 筛选" onClick={() => onFilterChange({ requestId })}>{requestId || "request unavailable"}</button>
      <button type="button" title="按租户筛选" onClick={() => onFilterChange({ tenantId })}>{tenantId || "tenant unavailable"}</button>
      <span>{authMode || "unknown-auth"} · {tokenId || "unknown-token"}</span>
      {sourceIp ? <span>IP {sourceIp}</span> : null}
    </div>
  );
}

function textDetail(detail: Record<string, unknown>, key: string) {
  return typeof detail[key] === "string" ? detail[key] : "";
}

function businessAuditDetail(detail: Record<string, unknown>) {
  return Object.fromEntries(Object.entries(detail).filter(([key]) => !auditContextFields.has(key)));
}

function AuditSummary({ evidenceAuditSummary }: { evidenceAuditSummary: EvidenceAuditSummary }) {
  return (
    <>
      <div className="audit-summary-strip">
        <div><span>Evidence Completion / 证据完成度</span><b>{evidenceAuditSummary.averageCompletionPercent}%</b></div>
        <div><span>Ready Review / 可复核</span><b>{evidenceAuditSummary.readyForReview}</b></div>
        <div><span>Missing Evidence / 缺失证据</span><b>{evidenceAuditSummary.incompleteEvidence}</b></div>
        <div><span>Audit Actions / 审计动作</span><b>{evidenceAuditSummary.evidenceUpdateEvents + evidenceAuditSummary.reviewEvents + evidenceAuditSummary.closeEvents}</b></div>
      </div>
      {evidenceAuditSummary.missingEvidence.length > 0 && <div className="twin-focus-note">证据缺口：{evidenceAuditSummary.missingEvidence.slice(0, 2).map((item) => `${item.id} 缺少 ${item.missing.join("、")}`).join("；")}</div>}
    </>
  );
}

function AuditFilters(props: {
  filters: AuditFilterState;
  role: UserRole;
  busy: boolean;
  loaded: number;
  total: number;
  onFilterChange: (patch: Partial<AuditFilterState>) => void;
  onRefresh: () => void;
  onExportAuditCsv: () => void;
}) {
  const { filters } = props;
  return (
    <div className="audit-filter-grid">
      <div className="min-w-[160px]"><div className="muted mb-1 text-xs">Actor / 操作者</div><input className="input" value={filters.actor} onChange={(e) => props.onFilterChange({ actor: e.target.value })} placeholder="运维负责人/工程师" /></div>
      <div className="min-w-[140px]"><div className="muted mb-1 text-xs">Role / 角色</div><select className="input" value={filters.role} onChange={(e) => props.onFilterChange({ role: e.target.value as UserRole | "" })}><option value="">全部</option><option value="manager">manager</option><option value="engineer">engineer</option><option value="viewer">viewer</option></select></div>
      <div className="min-w-[180px]"><div className="muted mb-1 text-xs">Action / 动作</div><input className="input" value={filters.action} onChange={(e) => props.onFilterChange({ action: e.target.value })} placeholder="work_order.* / control.*" /></div>
      <div className="min-w-[180px]"><div className="muted mb-1 text-xs">Target / 对象</div><input className="input" value={filters.targetId} onChange={(e) => props.onFilterChange({ targetId: e.target.value })} placeholder="id/文件名" /></div>
      <div className="min-w-[180px]"><div className="muted mb-1 text-xs">Request ID / 请求追踪</div><input className="input" value={filters.requestId} onChange={(e) => props.onFilterChange({ requestId: e.target.value })} placeholder="req-..." /></div>
      <div className="min-w-[160px]"><div className="muted mb-1 text-xs">Tenant / 租户</div><input className="input" value={filters.tenantId} onChange={(e) => props.onFilterChange({ tenantId: e.target.value })} placeholder="demo-tenant" /></div>
      <div className="min-w-[140px]"><div className="muted mb-1 text-xs">Window / 时间</div><select className="input" value={filters.sinceHours} onChange={(e) => props.onFilterChange({ sinceHours: Number(e.target.value) })}><option value={1}>近 1 小时</option><option value={6}>近 6 小时</option><option value={24}>近 24 小时</option><option value={168}>近 7 天</option><option value={0}>全部</option></select></div>
      <div className="audit-filter-actions">
        <button className="btn" disabled={props.busy} onClick={props.onRefresh}><RefreshCcw size={15} /> 刷新 / Refresh</button>
        {props.role === "manager" && <button className="btn" disabled={props.busy} onClick={props.onExportAuditCsv}><Archive size={15} /> 导出CSV / Export</button>}
        <div className="muted text-xs">已加载 {props.loaded}/{props.total}</div>
      </div>
    </div>
  );
}
