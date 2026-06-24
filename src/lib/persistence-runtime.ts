import { existsSync } from "node:fs";
import { join } from "node:path";

export type PersistenceRuntimeMode = "memory" | "snapshot-file" | "prisma-postgres";

export interface PersistenceRuntimeStatus {
  mode: PersistenceRuntimeMode;
  path: string | null;
  databaseUrlConfigured: boolean;
  prismaClientAvailable: boolean;
  requestedMode: string | null;
  lastError: string | null;
}

function requestedPersistenceMode() {
  return process.env.AIDC_PERSISTENCE_MODE?.trim().toLowerCase() || null;
}

function prismaClientAvailable() {
  return existsSync(join(process.cwd(), "node_modules", "@prisma", "client"));
}

export function stateFilePath() {
  return process.env.AIDC_STATE_FILE?.trim() || "";
}

export function getPersistenceRuntimeStatus(lastError: string | null): PersistenceRuntimeStatus {
  const requestedMode = requestedPersistenceMode();
  const path = stateFilePath();
  const prismaMode = requestedMode === "prisma" || requestedMode === "prisma-postgres";

  return {
    mode: prismaMode ? "prisma-postgres" : path ? "snapshot-file" : "memory",
    path: path || null,
    databaseUrlConfigured: Boolean(process.env.DATABASE_URL?.trim()),
    prismaClientAvailable: prismaClientAvailable(),
    requestedMode,
    lastError
  };
}

export function persistenceRuntimeReady(status: PersistenceRuntimeStatus) {
  return status.mode === "prisma-postgres" && status.databaseUrlConfigured && status.prismaClientAvailable && !status.lastError;
}

export function persistenceRuntimeEvidence(status: PersistenceRuntimeStatus) {
  if (status.mode === "prisma-postgres") {
    return `mode=prisma-postgres, database=${status.databaseUrlConfigured ? "configured" : "missing"}, client=${status.prismaClientAvailable ? "available" : "missing"}`;
  }
  return `${status.mode}${status.path ? ` at ${status.path}` : ""}`;
}
