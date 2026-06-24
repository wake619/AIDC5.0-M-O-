"use client";

import { LayoutGrid, MoveRight } from "lucide-react";
import { getWorkspaceById, getWorkspaceNavigationSections, opsWorkspaces, type OpsWorkspaceId } from "@/lib/ops-workspace";

interface OpsWorkspaceSwitcherProps {
  activeWorkspace: OpsWorkspaceId;
  activeSection: string;
  onWorkspaceSelect: (workspaceId: OpsWorkspaceId) => void;
  onSectionSelect: (sectionId: string) => void;
}

export function OpsWorkspaceSwitcher({ activeWorkspace, activeSection, onWorkspaceSelect, onSectionSelect }: OpsWorkspaceSwitcherProps) {
  const activeWorkspaceSections = getWorkspaceNavigationSections(activeWorkspace);
  const currentWorkspace = getWorkspaceById(activeWorkspace);

  return (
    <section className="ops-workspace-switcher" aria-label="交付工作区切换">
      <div className="ops-workspace-switcher-head">
        <div>
          <div className="section-eyebrow">TASK WORKSPACE / 任务工作区</div>
          <div className="section-title">{currentWorkspace.titleEn} <span>{currentWorkspace.title}</span></div>
          <div className="section-subtitle-zh">{currentWorkspace.guidance}</div>
        </div>
        <div className="ops-workspace-hint">
          <LayoutGrid size={16} />
          <span>当前仅渲染 {currentWorkspace.sections.length} 个相关模块，降低长页滚动和认知负担。</span>
        </div>
      </div>

      <div className="ops-workspace-grid" aria-label="工作区快速切换">
        {opsWorkspaces.map((workspace) => (
          <button
            key={workspace.id}
            type="button"
            className={workspace.id === activeWorkspace ? "active" : ""}
            onClick={() => onWorkspaceSelect(workspace.id)}
          >
            <span>{workspace.titleEn}</span>
            <strong>{workspace.title}</strong>
            <small>{workspace.sections.length} 个模块</small>
          </button>
        ))}
      </div>

      <div className="ops-workspace-section-rail" aria-label="当前工作区模块">
        {activeWorkspaceSections.map((section) => (
          <button
            key={section.sectionId}
            type="button"
            className={section.sectionId === activeSection ? "active" : ""}
            onClick={() => onSectionSelect(section.sectionId)}
          >
            {section.label.zh}
          </button>
        ))}
        <MoveRight size={15} />
      </div>
    </section>
  );
}
