"use client";

import { useMemo, useState } from "react";
import { AlertTriangle, Archive, FileText, ShieldCheck } from "lucide-react";
import type { DeliveryActionPlan } from "@/lib/delivery-action-plan";
import type { DeliveryPackageArtifact, DeliveryPackageManifest } from "@/lib/delivery-package";
import type { OperationsSop } from "@/lib/operations-sop";
import type { ReleaseAcceptanceChecklist } from "@/lib/release-acceptance";
import { buildDeliveryDetails, detailId, type DeliveryDetail } from "@/lib/delivery-workbench";

export function DeliveryPackagePanel(props: {
  deliveryPackageManifest: DeliveryPackageManifest;
  releaseAcceptanceChecklist: ReleaseAcceptanceChecklist;
  operationsSop: OperationsSop;
  deliveryActionPlan: DeliveryActionPlan;
  onExportDeliveryPackageManifest: () => void;
  onExportReleaseAcceptanceChecklist: () => void;
  onExportDeliveryActionPlan: () => void;
  onExportOperationsSop: () => void;
  onExportControlRollbackSop: () => void;
  onSectionSelect: (sectionId: string) => void;
}) {
  const { deliveryPackageManifest, releaseAcceptanceChecklist, operationsSop, deliveryActionPlan } = props;
  const details = useMemo(
    () => buildDeliveryDetails(deliveryPackageManifest, releaseAcceptanceChecklist, operationsSop, deliveryActionPlan),
    [deliveryActionPlan, deliveryPackageManifest, operationsSop, releaseAcceptanceChecklist]
  );
  const [selectedDetailId, setSelectedDetailId] = useState("");
  const recommendedDetail = details.find((item) => item.tone === "missing") ?? details.find((item) => item.tone === "attention") ?? details[0];
  const selectedDetail = details.find((item) => item.id === selectedDetailId) ?? recommendedDetail;

  return (
    <div className="delivery-package-panel">
      <div className="delivery-package-toolbar">
        <div>
          <div className="section-eyebrow">DELIVERY WORKBENCH / 交付工作台</div>
          <div className="mt-1 text-lg font-black">{deliveryPackageManifest.packageId}</div>
          <div className="muted mt-1 text-xs">Ready {deliveryPackageManifest.summary.ready} · Attention {deliveryPackageManifest.summary.attention} · Missing {deliveryPackageManifest.summary.missing}</div>
        </div>
        <div className="delivery-export-actions">
          <button className="btn primary" type="button" onClick={props.onExportDeliveryPackageManifest}><Archive size={15} /> 导出清单 / Manifest</button>
          <button className="btn" type="button" onClick={props.onExportReleaseAcceptanceChecklist}><FileText size={15} /> 验收清单 / Acceptance</button>
          <button className="btn" type="button" onClick={props.onExportDeliveryActionPlan}><FileText size={15} /> 行动计划 / Action</button>
          <button className="btn" type="button" onClick={props.onExportOperationsSop}><ShieldCheck size={15} /> 值班SOP / SOP</button>
          <button className="btn danger" type="button" onClick={props.onExportControlRollbackSop}><AlertTriangle size={15} /> 回滚SOP / Rollback</button>
        </div>
      </div>

      <div className="delivery-workbench-grid">
        <div className="delivery-workbench-list">
          <DeliveryArtifactGrid artifacts={deliveryPackageManifest.artifacts} selectedId={selectedDetail?.id ?? ""} onSelect={setSelectedDetailId} />
          <DeliveryActionList deliveryActionPlan={deliveryActionPlan} selectedId={selectedDetail?.id ?? ""} onSelect={setSelectedDetailId} />
        </div>
        <DeliveryDetailPanel detail={selectedDetail} onSectionSelect={props.onSectionSelect} />
      </div>

      <div className="acceptance-checklist-strip">
        {releaseAcceptanceChecklist.items.slice(0, 4).map((item) => (
          <button key={item.id} type="button" className={`acceptance-item acceptance-item-${item.status} ${selectedDetail?.id === detailId("acceptance", item.id) ? "delivery-card-selected" : ""}`} onClick={() => setSelectedDetailId(detailId("acceptance", item.id))}>
            <span>{item.phase}</span>
            <b>{item.label}</b>
            <em>{item.owner}</em>
          </button>
        ))}
      </div>
      <div className="ops-sop-strip">
        {operationsSop.sections.map((section) => (
          <button key={section.id} type="button" className={`ops-sop-item ops-sop-item-${section.severity} ${selectedDetail?.id === detailId("sop", section.id) ? "delivery-card-selected" : ""}`} onClick={() => setSelectedDetailId(detailId("sop", section.id))}>
            <span>{section.title}</span>
            <b>{section.owner}</b>
            <em>{section.escalation}</em>
          </button>
        ))}
      </div>
    </div>
  );
}

function DeliveryArtifactGrid({ artifacts, selectedId, onSelect }: { artifacts: DeliveryPackageArtifact[]; selectedId: string; onSelect: (id: string) => void }) {
  return (
    <div className="delivery-artifact-grid">
      {artifacts.map((artifact) => {
        const id = detailId("artifact", artifact.id);
        return (
          <button key={artifact.id} type="button" className={`delivery-artifact-card delivery-artifact-${artifact.status} ${selectedId === id ? "delivery-card-selected" : ""}`} aria-pressed={selectedId === id} onClick={() => onSelect(id)}>
            <div className="flex items-center justify-between gap-2"><b>{artifact.label}</b><span>{artifact.status}</span></div>
            <p>{artifact.evidence}</p>
            <em>{artifact.action}</em>
          </button>
        );
      })}
    </div>
  );
}

function DeliveryActionList({ deliveryActionPlan, selectedId, onSelect }: { deliveryActionPlan: DeliveryActionPlan; selectedId: string; onSelect: (id: string) => void }) {
  return (
    <div className="delivery-action-plan" aria-label="Delivery action plan">
      <div className="delivery-action-plan-head">
        <div>
          <div className="section-eyebrow">ACTION PLAN / 交付行动计划</div>
          <b>{deliveryActionPlan.summary.total} 项待跟进 · P0 {deliveryActionPlan.summary.p0} · P1 {deliveryActionPlan.summary.p1}</b>
        </div>
        <span className={`pill readiness-${deliveryActionPlan.status}`}>{deliveryActionPlan.status}</span>
      </div>
      <div className="delivery-action-list">
        {deliveryActionPlan.items.slice(0, 5).map((item) => {
          const id = detailId("action", item.id);
          return (
            <button key={item.id} type="button" className={`delivery-action-item delivery-action-${item.priority.toLowerCase()} ${selectedId === id ? "delivery-card-selected" : ""}`} aria-pressed={selectedId === id} onClick={() => onSelect(id)}>
              <span>{item.priority}</span>
              <div>
                <b>{item.title}</b>
                <em>{item.owner} · {new Date(item.dueAt).toLocaleString("zh-CN")} · {item.source}</em>
                <p>{item.action}</p>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function DeliveryDetailPanel({ detail, onSectionSelect }: { detail?: DeliveryDetail; onSectionSelect: (sectionId: string) => void }) {
  if (!detail) {
    return <div className="delivery-detail-panel"><div className="section-eyebrow">DELIVERY DETAIL / 交付详情</div><p className="muted mt-2 text-xs">暂无可展示的交付项。</p></div>;
  }

  return (
    <aside className={`delivery-detail-panel delivery-detail-${detail.tone}`} aria-live="polite">
      <div className="delivery-detail-head">
        <div>
          <div className="section-eyebrow">{detail.source}</div>
          <b>{detail.title}</b>
        </div>
        <span>{detail.status}</span>
      </div>
      <div className="delivery-detail-meta">
        <div><span>Owner / 负责人</span><b>{detail.owner}</b></div>
        <div><span>Context / 上下文</span><b>{detail.meta}</b></div>
      </div>
      <div className="delivery-detail-block"><span>Evidence / 证据</span><p>{detail.evidence}</p></div>
      <div className="delivery-detail-block"><span>Next Action / 下一步</span><p>{detail.action}</p></div>
      {detail.checks.length > 0 && (
        <div className="delivery-detail-block">
          <span>Checklist / 检查项</span>
          <ul>{detail.checks.slice(0, 4).map((check) => <li key={check}>{check}</li>)}</ul>
        </div>
      )}
      <div className="delivery-detail-actions">
        <button className="btn primary" type="button" onClick={() => onSectionSelect(detail.targetSection)}>定位模块 / {detail.targetLabel}</button>
      </div>
    </aside>
  );
}
