"use client";

import { ArrowLeft, ArrowRight, LocateFixed } from "lucide-react";
import type { OpsNavigationSection } from "@/lib/ops-navigation";

interface OpsSectionJumpbarProps {
  sections: OpsNavigationSection[];
  activeSection: string;
  onSectionSelect: (sectionId: string) => void;
}

export function OpsSectionJumpbar({ sections, activeSection, onSectionSelect }: OpsSectionJumpbarProps) {
  const activeIndex = Math.max(0, sections.findIndex((section) => section.sectionId === activeSection));
  const activeItem = sections[activeIndex] ?? sections[0];
  const previousItem = sections[(activeIndex - 1 + sections.length) % sections.length];
  const nextItem = sections[(activeIndex + 1) % sections.length];

  if (!activeItem) return null;

  return (
    <section className="section-jumpbar" aria-label="当前功能区导航">
      <div className="section-jumpbar-current">
        <LocateFixed size={16} />
        <div>
          <span>当前模块 / Current Section</span>
          <strong>{activeItem.phase} · {activeItem.label.zh}</strong>
          <em>{activeItem.note.zh} / {activeItem.label.en}</em>
        </div>
      </div>
      <div className="section-jumpbar-map" aria-label="功能区进度">
        {sections.map((section, index) => (
          <button
            key={section.sectionId}
            type="button"
            className={section.sectionId === activeSection ? "active" : ""}
            onClick={() => onSectionSelect(section.sectionId)}
            aria-label={`跳转到 ${section.label.zh}`}
          >
            <span>{String(index + 1).padStart(2, "0")}</span>
          </button>
        ))}
      </div>
      <div className="section-jumpbar-actions">
        <button type="button" onClick={() => onSectionSelect(previousItem.sectionId)}>
          <ArrowLeft size={14} />
          {previousItem.label.zh}
        </button>
        <button type="button" className="primary" onClick={() => onSectionSelect(nextItem.sectionId)}>
          {nextItem.label.zh}
          <ArrowRight size={14} />
        </button>
      </div>
    </section>
  );
}
