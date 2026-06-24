import { Cloud, FileText, Menu, PanelLeftClose, RefreshCcw, UserRound } from "lucide-react";
import type { UserRole } from "@/lib/types";

export function CommandTopbar({
  commandTime,
  role,
  busy,
  connected,
  sidebarCollapsed,
  onSidebarToggle,
  onOpenConnection,
  onRefresh,
  onGenerateReport
}: {
  commandTime: string;
  role: UserRole;
  busy: boolean;
  connected: boolean;
  sidebarCollapsed: boolean;
  onSidebarToggle: () => void;
  onOpenConnection: () => void;
  onRefresh: () => void;
  onGenerateReport: () => void;
}) {
  return (
    <div className="command-topbar">
      <div className="command-brand">
        <button
          className="command-sidebar-toggle"
          type="button"
          aria-label={sidebarCollapsed ? "展开侧栏" : "收起侧栏"}
          aria-expanded={!sidebarCollapsed}
          onClick={onSidebarToggle}
        >
          {sidebarCollapsed ? <Menu size={18} /> : <PanelLeftClose size={18} />}
        </button>
        <Cloud size={24} />
        <div>
          <strong>数据中心智能运维管理平台</strong>
          <span>Data Center Intelligent Operations Platform</span>
        </div>
      </div>
      <div className="command-topbar-actions">
        <span className={`connection-state ${connected ? "online" : "pending"}`}>
          <i />
          {connected ? "已连接" : "待认证"}
        </span>
        <button className="command-action" type="button" onClick={onOpenConnection}>
          <UserRound size={16} />
          <span>{role}</span>
        </button>
        <button className="command-action" type="button" disabled={busy} onClick={onRefresh}>
          <RefreshCcw size={16} />
          <span>同步</span>
        </button>
        <button className="command-action primary" type="button" disabled={busy || role === "viewer"} title={role === "viewer" ? "Viewer 仅允许查看" : "生成运维日报"} onClick={onGenerateReport}>
          <FileText size={16} />
          <span>日报</span>
        </button>
        <time>{commandTime}</time>
      </div>
    </div>
  );
}
