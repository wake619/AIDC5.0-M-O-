import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import type { OpsState } from "./store";

export const stateSnapshotVersion = 1;

export interface OpsStateSnapshot {
  version: typeof stateSnapshotVersion;
  savedAt: string;
  reason: string;
  state: OpsState;
}

export function createStateSnapshot(state: OpsState, reason: string, savedAt = new Date()): OpsStateSnapshot {
  return {
    version: stateSnapshotVersion,
    savedAt: savedAt.toISOString(),
    reason,
    state: structuredClone(state)
  };
}

export function restoreStateSnapshot(snapshot: unknown): OpsState {
  if (!snapshot || typeof snapshot !== "object") {
    throw new Error("Invalid state snapshot payload");
  }

  const candidate = snapshot as Partial<OpsStateSnapshot>;
  if (candidate.version !== stateSnapshotVersion) {
    throw new Error(`Unsupported state snapshot version: ${String(candidate.version)}`);
  }
  if (!candidate.state || typeof candidate.state !== "object") {
    throw new Error("State snapshot is missing state");
  }

  const state = candidate.state as Partial<OpsState>;
  const requiredArrays = [
    "rooms",
    "racks",
    "assets",
    "points",
    "telemetry",
    "alarms",
    "capacities",
    "workOrders",
    "problemCases",
    "recommendations",
    "reports",
    "auditLogs"
  ] as const;
  for (const key of requiredArrays) {
    if (!Array.isArray(state[key])) {
      throw new Error(`State snapshot is missing array: ${key}`);
    }
  }
  if (!state.site || typeof state.site !== "object") {
    throw new Error("State snapshot is missing site");
  }

  return structuredClone(state as OpsState);
}

export function loadStateSnapshotFile(path: string): OpsState | null {
  if (!existsSync(path)) return null;
  const parsed = JSON.parse(readFileSync(path, "utf8")) as unknown;
  return restoreStateSnapshot(parsed);
}

export function saveStateSnapshotFile(path: string, state: OpsState, reason: string, savedAt = new Date()) {
  mkdirSync(dirname(path), { recursive: true });
  const snapshot = createStateSnapshot(state, reason, savedAt);
  const tempPath = `${path}.${process.pid}.tmp`;
  writeFileSync(tempPath, JSON.stringify(snapshot, null, 2));
  renameSync(tempPath, path);
  return snapshot;
}
