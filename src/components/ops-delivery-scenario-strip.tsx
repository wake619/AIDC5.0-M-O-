"use client";

import { CheckCircle2, Route } from "lucide-react";
import { findWorkspaceBySection } from "@/lib/ops-workspace";
import { getDeliveryScenarioById, opsDeliveryScenarios, type OpsDeliveryScenarioId } from "@/lib/ops-delivery-scenarios";

interface OpsDeliveryScenarioStripProps {
  activeScenario: OpsDeliveryScenarioId;
  activeSection: string;
  onScenarioSelect: (scenarioId: OpsDeliveryScenarioId) => void;
  onSectionSelect: (sectionId: string, scenarioId?: OpsDeliveryScenarioId) => void;
}

export function OpsDeliveryScenarioStrip({ activeScenario, activeSection, onScenarioSelect, onSectionSelect }: OpsDeliveryScenarioStripProps) {
  const scenario = getDeliveryScenarioById(activeScenario);

  return (
    <section className="ops-delivery-scenario-strip" aria-label="交付场景路径">
      <div className="ops-delivery-scenario-head">
        <div>
          <div className="section-eyebrow">DELIVERY SCENARIOS / 交付场景</div>
          <div className="section-title">Scenario Flow <span>按角色任务进入页面，而不是按模块找页面</span></div>
        </div>
        <div className="ops-delivery-scenario-current">
          <Route size={16} />
          <span>{scenario.titleEn}</span>
          <strong>{scenario.title}</strong>
          <em>{scenario.audience}</em>
          <small>{scenario.intent}</small>
        </div>
      </div>

      <div className="ops-delivery-scenario-grid">
        {opsDeliveryScenarios.map((item) => (
          <button key={item.id} type="button" className={item.id === activeScenario ? "active" : ""} onClick={() => onScenarioSelect(item.id)}>
            <span>{item.titleEn}</span>
            <strong>{item.title}</strong>
            {item.id === activeScenario && <em>{item.intent}</em>}
            <small>{item.primaryAction}</small>
          </button>
        ))}
      </div>

      <div className="ops-delivery-step-rail">
        {scenario.steps.map((step, index) => {
          const stepWorkspace = findWorkspaceBySection(step.sectionId);

          return (
            <button key={`${scenario.id}-${step.sectionId}`} type="button" className={step.sectionId === activeSection ? "active" : ""} onClick={() => onSectionSelect(step.sectionId, scenario.id)}>
              <i>{String(index + 1).padStart(2, "0")}</i>
              <span>{step.label}</span>
              <small>{stepWorkspace.title}</small>
              <em>{step.outcome}</em>
              {step.sectionId === activeSection && <CheckCircle2 size={15} />}
            </button>
          );
        })}
      </div>
    </section>
  );
}
