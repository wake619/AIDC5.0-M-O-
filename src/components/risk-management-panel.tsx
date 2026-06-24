"use client";

import { BarChart3, ClipboardList, Radar, ShieldAlert, Target, UsersRound } from "lucide-react";
import { useMemo } from "react";
import { getManagementProcessLink } from "@/lib/management-process-links";
import { buildRiskManagementOverview, type ManagedRisk, type RiskLevel } from "@/lib/risk-management";
import type { DashboardOverview } from "@/lib/types";
import { MetricEvidence } from "./metric-evidence";

interface RiskManagementPanelProps {
  overview: DashboardOverview;
  onFocusAlarms: () => void;
  onFocusCapacity: () => void;
  onFocusControl: () => void;
  onFocusReports: () => void;
  onSectionSelect: (sectionId: string) => void;
}

export function RiskManagementPanel({ overview, onFocusAlarms, onFocusCapacity, onFocusControl, onFocusReports, onSectionSelect }: RiskManagementPanelProps) {
  const riskManagement = useMemo(() => buildRiskManagementOverview(overview), [overview]);
  const topRisks = riskManagement.risks.slice(0, 6);

  return (
    <section id="risks" className="card risk-management-panel span-12 section-anchor">
      <div className="risk-management-head">
        <div>
          <div className="section-eyebrow">RISK MANAGEMENT SYSTEM / 风险管理体系</div>
          <div className="section-title">Risk Governance Command Board <span>数据中心运维风险管理制度与流程</span></div>
          <div className="section-subtitle">识别风险、评估风险、控制风险、监控风险、持续改进、保障业务安全稳定运行。</div>
          <div className="section-subtitle-zh">按“识别 → 分析 → 评估 → 应对 → 监控 → 评审 → 改进”联动容量、告警、工单、控制建议和报告。</div>
        </div>
        <div className="risk-summary-grid">
          <SummaryStat label="活动风险" value={riskManagement.summary.totalRisks} tone={riskManagement.summary.totalRisks > 0 ? "action" : "ok"} />
          <SummaryStat label="高等级风险" value={riskManagement.summary.highRisks} tone={riskManagement.summary.highRisks > 0 ? "critical" : "ok"} />
          <SummaryStat label="已接受风险" value={riskManagement.summary.acceptedRisks} tone={riskManagement.summary.acceptedRisks > 0 ? "warn" : "ok"} />
          <SummaryStat label="处置完成率" value={`${riskManagement.summary.controlCompletionRate}%`} tone={riskManagement.summary.controlCompletionRate >= 95 ? "ok" : "warn"} />
        </div>
      </div>

      <div className="risk-lifecycle" aria-label="风险管理生命周期">
        {riskManagement.lifecycle.map((stage) => {
          const processLink = getManagementProcessLink("risk", stage.id);
          return (
            <button key={stage.id} type="button" title={processLink.reason} onClick={() => onSectionSelect(processLink.targetSection)}>
              <span>{stage.index}</span>
              <b>{stage.title}</b>
              <em>{stage.description}</em>
              <small className="management-process-link">{processLink.label}</small>
              <strong>{stage.activeCount} active</strong>
            </button>
          );
        })}
      </div>

      <div className="risk-management-grid">
        <div className="risk-card risk-register-card">
          <div className="risk-card-title">
            <ClipboardList size={17} />
            <span>风险台账 / Risk Register</span>
          </div>
          <div className="risk-register-list">
            {topRisks.map((risk) => (
              <RiskRegisterItem key={risk.id} risk={risk} onFocusAlarms={onFocusAlarms} onFocusCapacity={onFocusCapacity} onFocusControl={onFocusControl} />
            ))}
          </div>
        </div>

        <div className="risk-card">
          <div className="risk-card-title">
            <Radar size={17} />
            <span>风险评估矩阵 / Risk Matrix</span>
          </div>
          <div className="risk-matrix" aria-label="风险矩阵">
            {riskManagement.matrix.map((cell) => (
              <div key={`${cell.impact}-${cell.likelihood}`} className={`risk-matrix-cell risk-level-${levelClass(cell.level)}`}>
                <span>{cell.impact}×{cell.likelihood}</span>
                <b>{cell.count}</b>
              </div>
            ))}
          </div>
          <div className="risk-level-legend">
            {riskManagement.levelPolicies.map((policy) => (
              <span key={policy.level} className={`risk-level-pill risk-level-${levelClass(policy.level)}`}>{policy.level}</span>
            ))}
          </div>
        </div>

        <div className="risk-card">
          <div className="risk-card-title">
            <ShieldAlert size={17} />
            <span>应对策略 / Response</span>
          </div>
          <div className="risk-strategy-list">
            {riskManagement.strategyPolicies.map((policy) => (
              <div key={policy.strategy}>
                <b>{policy.strategy}</b>
                <span>{policy.description}</span>
                <em>{policy.examples.join(" / ")}</em>
              </div>
            ))}
          </div>
        </div>

        <div className="risk-card">
          <div className="risk-card-title">
            <Target size={17} />
            <span>KRI 考核指标 / KRI</span>
          </div>
          <div className="risk-kri-list">
            {riskManagement.kris.map((kri) => (
              <div key={kri.label} className={`risk-kri risk-kri-${kri.status}`}>
                <span>{kri.label}</span>
                <b>{kri.value}</b>
                <em>目标 {kri.target}</em>
                <MetricEvidence metric={kri} />
              </div>
            ))}
          </div>
        </div>

        <div className="risk-card">
          <div className="risk-card-title">
            <UsersRound size={17} />
            <span>角色职责 / Roles</span>
          </div>
          <div className="risk-role-list">
            {riskManagement.roles.map((role) => (
              <div key={role.role}>
                <b>{role.role}</b>
                <span>{role.responsibilities.join(" / ")}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="risk-category-strip">
        {riskManagement.categories.map((category) => (
          <div key={category.category}>
            <b>{category.category}</b>
            <span>{category.scope}</span>
            <em>{category.count} 项</em>
          </div>
        ))}
      </div>

      <div className="risk-support-row">
        <div className="risk-card">
          <div className="risk-card-title">
            <BarChart3 size={17} />
            <span>工具方法 / Tools</span>
          </div>
          <div className="risk-method-list">
            {riskManagement.methods.map((method) => (
              <span key={method.name}>{method.name} · {method.purpose}</span>
            ))}
          </div>
        </div>
        <div className="risk-card">
          <div className="risk-card-title">
            <ShieldAlert size={17} />
            <span>支撑体系 / Guarantees</span>
          </div>
          <div className="risk-guarantee-list">
            {riskManagement.governanceGuarantees.map((item) => (
              <span key={item.name}>{item.name} · {item.description}</span>
            ))}
          </div>
        </div>
        <div className="risk-card">
          <div className="risk-card-title">
            <Target size={17} />
            <span>持续改进 / Improvement</span>
          </div>
          <div className="risk-improvement-actions">
            {riskManagement.improvementActions.map((action) => (
              <button key={action} type="button" onClick={action.includes("处置") || action.includes("控制") ? onFocusControl : onFocusReports}>
                {action}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="risk-value-strip">
        {riskManagement.values.map((value) => (
          <span key={value}>{value}</span>
        ))}
      </div>
    </section>
  );
}

function SummaryStat({ label, value, tone }: { label: string; value: number | string; tone: "ok" | "warn" | "critical" | "action" }) {
  return (
    <div className={`risk-summary-stat risk-summary-${tone}`}>
      <span>{label}</span>
      <b>{value}</b>
    </div>
  );
}

function RiskRegisterItem({
  risk,
  onFocusAlarms,
  onFocusCapacity,
  onFocusControl
}: {
  risk: ManagedRisk;
  onFocusAlarms: () => void;
  onFocusCapacity: () => void;
  onFocusControl: () => void;
}) {
  return (
    <div className={`risk-register-item risk-register-${levelClass(risk.level)}`}>
      <div>
        <span className={`risk-level-pill risk-level-${levelClass(risk.level)}`}>{risk.level}</span>
        <b>{risk.title}</b>
        <em>{risk.category} · {risk.owner} · {risk.strategy}</em>
      </div>
      <p>{risk.mitigation}</p>
      <div className="risk-register-meta">
        <span>可能性 {risk.likelihood}</span>
        <span>影响 {risk.impact}</span>
        <span>分值 {risk.score}</span>
        <span>{risk.reviewCycle}</span>
      </div>
      <div className="risk-register-actions">
        <button type="button" onClick={onFocusAlarms} disabled={risk.linkedAlarmIds.length === 0} title={risk.linkedAlarmIds.length === 0 ? "当前风险暂无关联告警" : "查看关联告警"}>告警 {risk.linkedAlarmIds.length}</button>
        <button type="button" onClick={onFocusCapacity} disabled={risk.linkedCapacityIds.length === 0} title={risk.linkedCapacityIds.length === 0 ? "当前风险暂无关联容量项" : "查看关联容量项"}>容量 {risk.linkedCapacityIds.length}</button>
        <button type="button" onClick={onFocusControl} disabled={risk.linkedRecommendationIds.length === 0} title={risk.linkedRecommendationIds.length === 0 ? "当前风险暂无关联控制建议" : "查看关联控制建议"}>控制 {risk.linkedRecommendationIds.length}</button>
      </div>
    </div>
  );
}

function levelClass(level: RiskLevel) {
  if (level === "极高") return "extreme";
  if (level === "高") return "high";
  if (level === "中") return "medium";
  if (level === "低") return "low";
  return "minimal";
}
