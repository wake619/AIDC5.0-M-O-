import { metricEvidence, metricQualityLabel, type OperationalMetric } from "@/lib/operational-metric";

export function MetricEvidence({ metric }: { metric: OperationalMetric }) {
  return (
    <small className={`metric-evidence metric-quality-${metric.quality}`} title={`${metricEvidence(metric)} · ${metric.formula} · 更新 ${metric.updatedAt}`}>
      <span>{metricQualityLabel(metric.quality)}</span>
      {metric.source} · {metric.timeWindow}
    </small>
  );
}
