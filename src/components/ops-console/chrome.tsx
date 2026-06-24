import type { ReactNode } from "react";

export function Metric({
  icon,
  label,
  labelZh,
  value,
  note
}: {
  icon: ReactNode;
  label: string;
  labelZh: string;
  value: ReactNode;
  note: string;
}) {
  return (
    <div className="card metric span-3">
      <div className="flex items-center justify-between">
        <div>
          <div className="metric-label-en">{label}</div>
          <div className="metric-label-zh">{labelZh}</div>
        </div>
        <div className="text-sky-300">{icon}</div>
      </div>
      <div className="metric-value">{value}</div>
      <div className="muted mt-2 text-sm">{note}</div>
    </div>
  );
}

export function Panel({
  id,
  title,
  titleZh,
  icon,
  className,
  subtitle,
  subtitleZh,
  children
}: {
  id?: string;
  title: string;
  titleZh: string;
  icon: ReactNode;
  className: string;
  subtitle?: string;
  subtitleZh?: string;
  children: ReactNode;
}) {
  return (
    <div id={id} className={`card section-anchor panel-card p-4 ${className}`}>
      <div className="panel-heading">
        <div className="panel-heading-icon">{icon}</div>
        <div>
          <div className="section-title">{title} <span>{titleZh}</span></div>
          {subtitle && <div className="section-subtitle">{subtitle}</div>}
          {subtitleZh && <div className="section-subtitle-zh">{subtitleZh}</div>}
        </div>
      </div>
      {children}
    </div>
  );
}

export function TableScroller({ children }: { children: ReactNode }) {
  return <div className="ops-table-scroll">{children}</div>;
}
