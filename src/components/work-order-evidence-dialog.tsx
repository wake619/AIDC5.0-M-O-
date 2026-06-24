"use client";

import type { WorkOrder } from "@/lib/types";
import { buildEvidenceClosureSummary } from "@/lib/work-order-policy";

interface WorkOrderEvidenceDialogProps {
  workOrder: WorkOrder;
  evidence: string[];
  source: "twin" | null;
  busy: boolean;
  locked: boolean;
  reviewReason: string;
  onClose: () => void;
  onToggleEvidence: (item: string) => void;
  onSave: () => void;
  onSubmitReview: () => void;
}

export function WorkOrderEvidenceDialog({
  workOrder,
  evidence,
  source,
  busy,
  locked,
  reviewReason,
  onClose,
  onToggleEvidence,
  onSave,
  onSubmitReview
}: WorkOrderEvidenceDialogProps) {
  const summary = buildEvidenceClosureSummary(workOrder, evidence);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4" onClick={onClose}>
      <div className="work-order-dialog" onClick={(event) => event.stopPropagation()}>
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="text-sm font-semibold">工单证据与复核 / Evidence Review</div>
            <div className="muted mt-1 text-xs">{workOrder.title}</div>
            {source === "twin" && (
              <div className="twin-row-note">来自 3D 数字孪生联动，已自动打开优先处置工单 / Opened from 3D twin context</div>
            )}
          </div>
          <button className="btn" disabled={busy} onClick={onClose}>
            关闭 / Close
          </button>
        </div>

        <div className="evidence-summary-card">
          <div>
            <span>Evidence Closure / 证据闭合</span>
            <b>{summary.submittedCount}/{summary.requiredCount}</b>
          </div>
          <div className="evidence-progress">
            <i style={{ width: `${summary.completionPercent}%` }} />
          </div>
          <em>
            {summary.isComplete
              ? "证据齐套，可提交复核 / Complete and ready for review"
              : `缺少：${summary.missing.join("、")} / Missing evidence`}
          </em>
        </div>

        <div className="mt-4 space-y-2">
          {workOrder.evidenceRequired.map((item) => {
            const checked = evidence.includes(item);
            return (
              <label key={item} className="evidence-check-row">
                <input type="checkbox" checked={checked} disabled={locked} onChange={() => onToggleEvidence(item)} />
                <span>{item}</span>
              </label>
            );
          })}
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          <button
            className="btn"
            disabled={busy || locked}
            title={locked ? "工单已关闭，证据不可变更" : "保存证据"}
            onClick={onSave}
          >
            保存证据 / Save Evidence
          </button>
          <button className="btn primary" disabled={Boolean(reviewReason)} title={reviewReason || "提交复核"} onClick={onSubmitReview}>
            提交复核 / Submit Review
          </button>
        </div>
        <div className="muted mt-2 text-xs">
          {reviewReason || "规则：证据齐套后才可提交复核；只有 manager 可在复核后关闭。"}
        </div>
      </div>
    </div>
  );
}
