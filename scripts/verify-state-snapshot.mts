import assert from "node:assert/strict";
import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const directory = mkdtempSync(join(tmpdir(), "aidc-runtime-state-"));
const stateFile = join(directory, "state.json");
process.env.AIDC_STATE_FILE = stateFile;

const checks: Array<{ id: string; label: string; ok: boolean; evidence: string }> = [];

function check(id: string, label: string, ok: boolean, evidence: string) {
  checks.push({ id, label, ok, evidence });
}

try {
  const store = await import("../src/lib/store.ts");
  const snapshots = await import("../src/lib/state-snapshot.ts");

  const initial = store.getState();
  store.audit("持久化验收", "manager", "snapshot.runtime.verify", initial.site.id, { source: "verify-state-snapshot" });

  check("snapshot-file-created", "审计写入后生成状态快照", existsSync(stateFile), stateFile);

  const restored = snapshots.loadStateSnapshotFile(stateFile);
  assert(restored);
  const auditLog = restored.auditLogs.find((item) => item.action === "snapshot.runtime.verify");
  check(
    "snapshot-restored-audit",
    "状态快照可恢复审计链路",
    auditLog?.actor === "持久化验收" && auditLog.targetId === initial.site.id,
    auditLog?.id ?? "missing"
  );

  const sync = store.syncDashboardData();
  const synced = snapshots.loadStateSnapshotFile(stateFile);
  check(
    "snapshot-restored-sync",
    "状态快照保留同步后的容量/告警结果",
    Boolean(synced && synced.alarms.length >= initial.alarms.length && synced.capacities.length >= initial.capacities.length),
    `alarms=${synced?.alarms.length ?? 0}, capacities=${synced?.capacities.length ?? 0}, generated=${sync.summary.generatedAlarms}`
  );
} catch (error) {
  check("snapshot-runtime", "运行时快照验收脚本执行", false, error instanceof Error ? error.message : String(error));
} finally {
  rmSync(directory, { recursive: true, force: true });
}

const result = {
  ok: checks.every((item) => item.ok),
  generatedAt: new Date().toISOString(),
  stateFile,
  checks
};

console.log(JSON.stringify(result, null, 2));
if (!result.ok) process.exit(1);
