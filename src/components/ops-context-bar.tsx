"use client";

import { ChevronDown, LayoutGrid, Route } from "lucide-react";
import { getDeliveryScenarioById, opsDeliveryScenarios, type OpsDeliveryScenarioId } from "@/lib/ops-delivery-scenarios";
import { getWorkspaceById, getWorkspaceNavigationSections, opsWorkspaces, type OpsWorkspaceId } from "@/lib/ops-workspace";

export function OpsContextBar({
  activeWorkspace,
  activeScenario,
  activeSection,
  expanded,
  onWorkspaceSelect,
  onScenarioSelect,
  onSectionSelect,
  onExpandedChange
}: {
  activeWorkspace: OpsWorkspaceId;
  activeScenario: OpsDeliveryScenarioId;
  activeSection: string;
  expanded: boolean;
  onWorkspaceSelect: (workspaceId: OpsWorkspaceId) => void;
  onScenarioSelect: (scenarioId: OpsDeliveryScenarioId) => void;
  onSectionSelect: (sectionId: string, scenarioId?: OpsDeliveryScenarioId) => void;
  onExpandedChange: (expanded: boolean) => void;
}) {
  const workspace = getWorkspaceById(activeWorkspace);
  const scenario = getDeliveryScenarioById(activeScenario);
  const sections = getWorkspaceNavigationSections(activeWorkspace);

  return (
    <section className="ops-context-bar" aria-label="任务上下文导航">
      <div className="ops-context-primary">
        <div className="ops-context-label">
          <LayoutGrid size={15} />
          <span>工作区</span>
        </div>
        <div className="ops-context-tabs" aria-label="工作区切换">
          {opsWorkspaces.map((item) => (
            <button
              key={item.id}
              type="button"
              className={item.id === activeWorkspace ? "active" : ""}
              aria-pressed={item.id === activeWorkspace}
              onClick={() => onWorkspaceSelect(item.id)}
            >
              {item.title}
            </button>
          ))}
        </div>
        <div className="ops-context-current">
          <strong>{workspace.title}</strong>
          <span>{workspace.intent}</span>
        </div>
        <button className={`ops-context-expand ${expanded ? "active" : ""}`} type="button" aria-expanded={expanded} onClick={() => onExpandedChange(!expanded)}>
          路径
          <ChevronDown size={14} />
        </button>
      </div>

      <div className="ops-context-sections" aria-label="当前工作区模块">
        {sections.map((section) => (
          <button
            key={section.sectionId}
            type="button"
            className={section.sectionId === activeSection ? "active" : ""}
            aria-current={section.sectionId === activeSection ? "page" : undefined}
            onClick={() => onSectionSelect(section.sectionId)}
          >
            {section.label.zh}
          </button>
        ))}
      </div>

      {expanded && (
        <div className="ops-context-expanded">
          <div className="ops-context-label">
            <Route size={15} />
            <span>交付场景</span>
          </div>
          <div className="ops-context-scenarios">
            {opsDeliveryScenarios.map((item) => (
              <button
                key={item.id}
                type="button"
                className={item.id === activeScenario ? "active" : ""}
                aria-pressed={item.id === activeScenario}
                onClick={() => onScenarioSelect(item.id)}
              >
                <strong>{item.title}</strong>
                <span>{item.primaryAction}</span>
              </button>
            ))}
          </div>
          <div className="ops-context-steps">
            {scenario.steps.map((step, index) => (
              <button
                key={`${scenario.id}-${step.sectionId}`}
                type="button"
                className={step.sectionId === activeSection ? "active" : ""}
                aria-current={step.sectionId === activeSection ? "step" : undefined}
                onClick={() => onSectionSelect(step.sectionId, scenario.id)}
              >
                <i>{index + 1}</i>
                <span>{step.label}</span>
              </button>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
