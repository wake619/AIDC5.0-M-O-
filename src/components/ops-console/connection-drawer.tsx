"use client";

import { useEffect } from "react";
import { KeyRound, ShieldCheck, X } from "lucide-react";
import type { ApiSessionPayload } from "./types";
import type { UserRole } from "@/lib/types";

export function ConnectionDrawer({
  open,
  apiToken,
  role,
  session,
  onApiTokenChange,
  onRoleChange,
  onClose
}: {
  open: boolean;
  apiToken: string;
  role: UserRole;
  session: ApiSessionPayload | null;
  onApiTokenChange: (value: string) => void;
  onRoleChange: (role: UserRole) => void;
  onClose: () => void;
}) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose, open]);

  if (!open) return null;
  const roleLocked = session?.authMode === "api-token";

  return (
    <div className="connection-drawer-layer" role="presentation" onMouseDown={(event) => {
      if (event.target === event.currentTarget) onClose();
    }}>
      <aside className="connection-drawer" role="dialog" aria-modal="true" aria-labelledby="connection-drawer-title">
        <header>
          <div>
            <span>SECURE CONTEXT</span>
            <h2 id="connection-drawer-title">连接与身份</h2>
          </div>
          <button type="button" aria-label="关闭连接与身份面板" onClick={onClose}>
            <X size={18} />
          </button>
        </header>
        <div className="connection-summary">
          <ShieldCheck size={20} />
          <div>
            <strong>{session?.actor ?? "演示操作人"}</strong>
            <span>{session?.authMode ?? "demo-headers"} · {session?.tenantId ?? "demo-tenant"}</span>
          </div>
        </div>
        <label>
          <span>当前角色 / Active Role</span>
          <select className="input" value={role} disabled={roleLocked} onChange={(event) => onRoleChange(event.target.value as UserRole)}>
            <option value="manager">运维负责人 / Manager</option>
            <option value="engineer">值班工程师 / Engineer</option>
            <option value="viewer">观察员 / Viewer</option>
          </select>
          <small>{roleLocked ? "角色由有效 Token 声明锁定。" : "演示模式允许切换角色。"}</small>
        </label>
        <label>
          <span>API Token / 商业门禁</span>
          <div className="connection-token-field">
            <KeyRound size={16} />
            <input className="input" type="password" value={apiToken} onChange={(event) => onApiTokenChange(event.target.value)} placeholder="AIDC_API_TOKEN（可选）" autoComplete="off" />
          </div>
          <small>Token 仅保存在当前浏览器，用于受控内网试点。</small>
        </label>
        <dl>
          <div><dt>Principal</dt><dd>{session?.actor ?? "demo"}</dd></div>
          <div><dt>Tenant</dt><dd>{session?.tenantId ?? "demo-tenant"}</dd></div>
          <div><dt>Token ID</dt><dd>{session?.tokenId ?? "not configured"}</dd></div>
          <div><dt>Request ID</dt><dd>{session?.requestId ?? "waiting"}</dd></div>
        </dl>
      </aside>
    </div>
  );
}
