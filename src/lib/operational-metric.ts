export type MetricQuality = "measured" | "derived" | "estimated" | "demo" | "unavailable";
export type MetricStatus = "pass" | "warn" | "fail" | "unknown";

export interface OperationalMetric<T = number | string> {
  value: T;
  unit: string;
  source: string;
  scope: string;
  timeWindow: string;
  formula: string;
  quality: MetricQuality;
  status: MetricStatus;
  updatedAt: string;
}

export interface ManagementKpi extends OperationalMetric<string> {
  label: string;
  target: string;
}

export function operationalMetric<T>(
  value: T,
  input: Omit<OperationalMetric<T>, "value">
): OperationalMetric<T> {
  return { value, ...input };
}

export function managementKpi(
  label: string,
  value: string,
  target: string,
  input: Omit<OperationalMetric<string>, "value">
): ManagementKpi {
  return { label, value, target, ...input };
}

export function metricQualityLabel(quality: MetricQuality) {
  const labels: Record<MetricQuality, string> = {
    measured: "实测",
    derived: "计算",
    estimated: "估算",
    demo: "演示",
    unavailable: "暂无数据"
  };
  return labels[quality];
}

export function metricEvidence(metric: OperationalMetric) {
  return `${metricQualityLabel(metric.quality)} · ${metric.source} · ${metric.scope} · ${metric.timeWindow}`;
}
