"use client";

import {
  AlertTriangle,
  Archive,
  Bell,
  ClipboardCheck,
  Database,
  FileText,
  Gauge,
  GitBranch,
  HardDriveUpload,
  ShieldCheck,
  Workflow,
  type LucideIcon
} from "lucide-react";
import { useMemo, useState } from "react";
import {
  buildNavigationGroupSummaries,
  buildNavigationSignals,
  demoFlowSteps,
  flattenNavigationSections,
  sidebarGroups,
  type OpsNavigationIcon
} from "@/lib/ops-navigation";
import { readinessLabel, readinessPillClass } from "@/lib/release-format";
import type { ReleaseGateStatus } from "@/lib/release-readiness";
import type { UserRole } from "@/lib/types";

interface OpsSidebarProps {
  releaseStatus: ReleaseGateStatus;
  activeAlarms: number;
  p0RiskCount: number;
  openWorkOrderCount: number;
  pendingRecommendationCount: number;
  lastSyncedAt: string | null;
  computeModuleCount: number;
  pue: number;
  pueTarget: number;
  role: UserRole;
  activeSection: string;
  onSectionSelect: (sectionId: string) => void;
}

const navigationIconMap: Record<OpsNavigationIcon, LucideIcon> = {
  alert: AlertTriangle,
  archive: Archive,
  bell: Bell,
  clipboard: ClipboardCheck,
  database: Database,
  file: FileText,
  gauge: Gauge,
  gitBranch: GitBranch,
  hardDriveUpload: HardDriveUpload,
  shield: ShieldCheck,
  workflow: Workflow
};

const platformModules = [
  { label: "首页", sectionId: "overview", metric: "Home" },
  { label: "总览", sectionId: "digital-twin", metric: "Twin" },
  { label: "基础设施监控", sectionId: "infrastructure", metric: "125MW" },
  { label: "智能运维", sectionId: "alarms", metric: "AI Ops" },
  { label: "能效管理", sectionId: "energy-efficiency", metric: "PUE" },
  { label: "容量管理", sectionId: "capacity-management", metric: "Plan" },
  { label: "资产管理", sectionId: "infrastructure", metric: "Asset" },
  { label: "工单管理", sectionId: "workorders", metric: "WO" },
  { label: "知识体系", sectionId: "knowledge", metric: "50" },
  { label: "报表中心", sectionId: "reports", metric: "Report" },
  { label: "系统管理", sectionId: "delivery", metric: "Gate" }
];

export function OpsSidebar({
  releaseStatus,
  activeAlarms,
  p0RiskCount,
  openWorkOrderCount,
  pendingRecommendationCount,
  lastSyncedAt,
  computeModuleCount,
  pue,
  pueTarget,
  role,
  activeSection,
  onSectionSelect
}: OpsSidebarProps) {
  const [navQuery, setNavQuery] = useState("");
  const navigationSections = useMemo(() => flattenNavigationSections(), []);
  const navigationSignals = useMemo(
    () =>
      buildNavigationSignals({
        releaseStatus,
        activeAlarms,
        p0RiskCount,
        openWorkOrderCount,
        pendingRecommendationCount,
        computeModuleCount,
        lastSyncedAt,
        pue,
        pueTarget
      }),
    [activeAlarms, computeModuleCount, lastSyncedAt, openWorkOrderCount, p0RiskCount, pendingRecommendationCount, pue, pueTarget, releaseStatus]
  );
  const navigationGroupSummaries = useMemo(() => buildNavigationGroupSummaries(sidebarGroups, navigationSignals), [navigationSignals]);
  const activeNavigationItem = navigationSections.find((item) => item.sectionId === activeSection) ?? navigationSections[0];
  const activeSignal = activeNavigationItem ? navigationSignals[activeNavigationItem.signalKey] : null;
  const filteredSidebarGroups = useMemo(() => {
    const query = navQuery.trim().toLowerCase();
    if (!query) return sidebarGroups;

    return sidebarGroups
      .map((group) => ({
        ...group,
        items: group.items.filter(({ label, note }) => {
          const haystack = `${label.en} ${label.zh} ${note.en} ${note.zh} ${group.title.en} ${group.title.zh}`.toLowerCase();
          return haystack.includes(query);
        })
      }))
      .filter((group) => group.items.length > 0);
  }, [navQuery]);
  const currentDemoIndex = demoFlowSteps.findIndex((step) => step.sectionId === activeSection);
  const nextDemoStep = demoFlowSteps[(currentDemoIndex >= 0 ? currentDemoIndex + 1 : 0) % demoFlowSteps.length];

  function scrollToSection(sectionId: string) {
    onSectionSelect(sectionId);
  }

  return (
    <aside className="sidebar">
      <div className="sidebar-brand">
        <div className="brand-mark">
          <Gauge size={24} color="#38bdf8" />
        </div>
        <div>
          <div className="brand-title">AIDC OPS</div>
          <div className="brand-subtitle">智能化运维管理平台 / Intelligent Operations SaaS</div>
        </div>
      </div>

      <div className="sidebar-platform-card">
        <div className="eyebrow-label">平台模块 / Platform Modules</div>
        <div className="platform-module-list">
          {platformModules.map((module) => (
            <button
              key={`${module.label}-${module.sectionId}`}
              type="button"
              className={activeSection === module.sectionId ? "active" : ""}
              onClick={() => scrollToSection(module.sectionId)}
            >
              <span>{module.label}</span>
              <em>{module.metric}</em>
            </button>
          ))}
        </div>
      </div>

      <div className="sidebar-delivery-card">
        <div className="eyebrow-label">今日交付状态 / Today&apos;s Delivery</div>
        <div className="mt-2 flex items-center justify-between gap-2">
          <span className={`pill ${readinessPillClass(releaseStatus)}`}>{readinessLabel(releaseStatus)}</span>
          <span className="text-xs text-slate-300">Commercial Demo</span>
        </div>
        <div className="mt-3 grid grid-cols-3 gap-2 text-center">
          <div>
            <div className="text-lg font-bold">{activeAlarms}</div>
            <div className="muted text-[11px]">告警 / Alarms</div>
          </div>
          <div>
            <div className="text-lg font-bold">{p0RiskCount}</div>
            <div className="muted text-[11px]">P0 风险 / Risk</div>
          </div>
          <div>
            <div className="text-lg font-bold">{openWorkOrderCount}</div>
            <div className="muted text-[11px]">工单 / Tickets</div>
          </div>
        </div>
        <div className="sidebar-status-grid">
          <div>
            <span>Sync</span>
            <b>{lastSyncedAt ? new Date(lastSyncedAt).toLocaleTimeString("zh-CN", { hour: "2-digit", minute: "2-digit" }) : "--:--"}</b>
          </div>
          <div>
            <span>Topo</span>
            <b>{computeModuleCount} MOD</b>
          </div>
          <div>
            <span>Role</span>
            <b>{role}</b>
          </div>
        </div>
        {activeNavigationItem && (
          <div className="sidebar-active-section">
            <span>Current Section / 当前功能</span>
            <b>{activeNavigationItem.label.en}</b>
            <em>{activeNavigationItem.label.zh} · {activeNavigationItem.note.zh}</em>
            {activeSignal && (
              <strong className={`nav-signal nav-signal-${activeSignal.tone}`}>
                {activeSignal.value} · {activeSignal.label.zh}
              </strong>
            )}
          </div>
        )}
      </div>

      <div className="sidebar-search-card">
        <label className="eyebrow-label" htmlFor="nav-search">功能搜索 / Function Search</label>
        <input
          id="nav-search"
          className="input mt-2"
          value={navQuery}
          placeholder="搜索监控、工单、报告..."
          onChange={(event) => setNavQuery(event.target.value)}
        />
        <div className="muted mt-2 text-xs">
          {navQuery.trim() ? `匹配 ${filteredSidebarGroups.reduce((total, group) => total + group.items.length, 0)} 个功能` : "用于客户演示时快速定位功能板块"}
        </div>
        <div className="function-map" aria-label="功能区路径 / Function map">
          {sidebarGroups.map((group) => {
            const summary = navigationGroupSummaries[group.phase];
            const isGroupActive = group.items.some((item) => item.href.slice(1) === activeSection);
            return (
              <button
                key={group.phase}
                className={`function-map-step ${isGroupActive ? "active" : ""} function-map-step-${summary.tone}`}
                type="button"
                onClick={() => scrollToSection(group.items[0].href.slice(1))}
                aria-label={`${group.title.zh}: ${summary.label.zh}`}
              >
                <span>{group.phase}</span>
                <b>{group.title.zh}</b>
              </button>
            );
          })}
        </div>
      </div>

      <nav className="sidebar-nav" aria-label="AIDC Ops 功能区导航">
        {filteredSidebarGroups.map((group) => (
          <div key={group.title.en} className="nav-group">
            <div className="nav-group-title">
              <span><em>{group.phase}</em>{group.title.en}</span>
              <small>{group.title.zh}</small>
              <strong className={`nav-group-signal nav-signal-${navigationGroupSummaries[group.phase].tone}`}>
                {navigationGroupSummaries[group.phase].attentionCount}/{navigationGroupSummaries[group.phase].totalItems} · {navigationGroupSummaries[group.phase].label.zh}
              </strong>
            </div>
            <div className="nav-group-intent">{group.intent.zh} / {group.intent.en}</div>
            <div className="space-y-1">
              {group.items.map(({ href, label, note, icon, signalKey }, itemIndex) => {
                const Icon = navigationIconMap[icon];
                const isActive = activeSection === href.slice(1);
                const signal = navigationSignals[signalKey];
                return (
                  <a
                    key={href}
                    className={`nav-link ${isActive ? "active" : ""}`}
                    href={href}
                    aria-current={isActive ? "location" : undefined}
                    onClick={(event) => {
                      event.preventDefault();
                      scrollToSection(href.slice(1));
                    }}
                  >
                    <span className="nav-link-index">{group.phase}.{itemIndex + 1}</span>
                    <Icon size={16} />
                    <span className="min-w-0 flex-1">
                      <span className="nav-link-heading">
                        <span className="nav-link-en">{label.en}</span>
                        <span className={`nav-signal nav-signal-${signal.tone}`} aria-label={`${signal.label.en}: ${signal.value}`}>
                          {signal.value}
                        </span>
                      </span>
                      <span className="nav-link-zh">{label.zh}</span>
                      <span className="nav-note">{note.zh} / {note.en}</span>
                    </span>
                  </a>
                );
              })}
            </div>
          </div>
        ))}
        {filteredSidebarGroups.length === 0 && (
          <div className="nav-empty-state">未找到匹配功能 / No matching function</div>
        )}
      </nav>

      <div className="workflow-card">
        <div className="eyebrow-label">标准演示路径 / Demo Trajectory</div>
        <button className="demo-next-button" type="button" onClick={() => scrollToSection(nextDemoStep.sectionId)}>
          Next / 下一步：{nextDemoStep.en} · {nextDemoStep.zh}
        </button>
        <div className="mt-3 space-y-2">
          {demoFlowSteps.map((step, index) => (
            <button
              key={`${step.en}-${index}`}
              className={`workflow-step ${activeSection === step.sectionId ? "active" : ""}`}
              type="button"
              onClick={() => scrollToSection(step.sectionId)}
            >
              <span>{String(index + 1).padStart(2, "0")}</span>
              <b>{step.en}</b>
              <em>{step.zh}</em>
            </button>
          ))}
        </div>
      </div>
    </aside>
  );
}
