"use client";

import { useEffect, useRef } from "react";
import * as echarts from "echarts/core";
import { LineChart } from "echarts/charts";
import { GridComponent, TooltipComponent } from "echarts/components";
import { CanvasRenderer } from "echarts/renderers";
import type { TelemetrySample } from "@/lib/types";

echarts.use([LineChart, GridComponent, TooltipComponent, CanvasRenderer]);

interface TrendChartProps {
  samples: TelemetrySample[];
  unit: string;
}

export function TrendChart({ samples, unit }: TrendChartProps) {
  const ref = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!ref.current) return;
    const chart = echarts.init(ref.current);
    chart.setOption({
      grid: { top: 20, right: 16, bottom: 28, left: 42 },
      tooltip: { trigger: "axis" },
      xAxis: {
        type: "category",
        boundaryGap: false,
        data: samples.map((sample) => new Date(sample.timestamp).toLocaleTimeString("zh-CN", { hour: "2-digit", minute: "2-digit" })),
        axisLine: { lineStyle: { color: "#334155" } },
        axisLabel: { color: "#8fa1b3" }
      },
      yAxis: {
        type: "value",
        name: unit,
        splitLine: { lineStyle: { color: "#223044" } },
        axisLabel: { color: "#8fa1b3" }
      },
      series: [
        {
          data: samples.map((sample) => sample.value),
          type: "line",
          smooth: true,
          symbol: "none",
          lineStyle: { color: "#38bdf8", width: 3 },
          areaStyle: { color: "rgba(56, 189, 248, 0.16)" }
        }
      ]
    });
    const resizeObserver = new ResizeObserver(() => chart.resize());
    resizeObserver.observe(ref.current);
    return () => {
      resizeObserver.disconnect();
      chart.dispose();
    };
  }, [samples, unit]);

  return <div ref={ref} style={{ height: 260, width: "100%" }} />;
}
