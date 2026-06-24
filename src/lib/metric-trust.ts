import { buildCapacityManagementOverview } from "./capacity-management.ts";
import { buildChangeManagementOverview } from "./change-management.ts";
import { buildEnergyEfficiencyOverview } from "./energy-efficiency-management.ts";
import { buildEventManagementOverview } from "./event-management.ts";
import type { ManagementKpi, MetricQuality } from "./operational-metric.ts";
import { buildPpmMaintenanceOverview } from "./ppm-maintenance.ts";
import { buildRiskManagementOverview } from "./risk-management.ts";
import type { DashboardOverview } from "./types.ts";

export interface MetricTrustSummary {
  generatedAt: string;
  total: number;
  counts: Record<MetricQuality, number>;
  trustworthyPercent: number;
  demoDeclaration: string;
  evidence: string[];
}

export function buildMetricTrustSummary(overview: DashboardOverview, now = new Date()): MetricTrustSummary {
  const capacity = buildCapacityManagementOverview(overview);
  const energy = buildEnergyEfficiencyOverview(overview);
  const risk = buildRiskManagementOverview(overview);
  const events = buildEventManagementOverview(overview, now);
  const changes = buildChangeManagementOverview(overview);
  const ppm = buildPpmMaintenanceOverview(overview, now);
  const groups: Array<{ label: string; metrics: ManagementKpi[] }> = [
    { label: "容量", metrics: capacity.kpis },
    { label: "能效", metrics: energy.kpis },
    { label: "风险", metrics: risk.kris },
    { label: "事件", metrics: events.kpis },
    { label: "变更", metrics: changes.kpis },
    { label: "PPM", metrics: ppm.kpis }
  ];
  const metrics = groups.flatMap((group) => group.metrics);
  const counts = metrics.reduce<Record<MetricQuality, number>>(
    (summary, metric) => {
      summary[metric.quality] += 1;
      return summary;
    },
    { measured: 0, derived: 0, estimated: 0, demo: 0, unavailable: 0 }
  );
  const trustworthy = counts.measured + counts.derived;
  return {
    generatedAt: now.toISOString(),
    total: metrics.length,
    counts,
    trustworthyPercent: metrics.length ? Math.round(trustworthy / metrics.length * 100) : 0,
    demoDeclaration: "当前运行环境包含 seed 数据与规则推导；estimated/demo/unavailable 指标不得作为生产验收结论。",
    evidence: groups.map((group) => {
      const measured = group.metrics.filter((metric) => metric.quality === "measured").length;
      const derived = group.metrics.filter((metric) => metric.quality === "derived").length;
      const limited = group.metrics.length - measured - derived;
      return `${group.label}: 实测 ${measured} / 计算 ${derived} / 估算或缺失 ${limited}`;
    })
  };
}

export function renderMetricTrustSummary(summary: MetricTrustSummary) {
  return [
    `可信指标占比：${summary.trustworthyPercent}%（实测 ${summary.counts.measured}，计算 ${summary.counts.derived}）`,
    `受限指标：估算 ${summary.counts.estimated}，演示 ${summary.counts.demo}，暂无数据 ${summary.counts.unavailable}`,
    summary.demoDeclaration,
    ...summary.evidence
  ].join("\n");
}
