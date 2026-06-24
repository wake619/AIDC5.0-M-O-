import type { UserRole } from "./types";

export function canManageControl(role: UserRole) {
  return role === "manager";
}
