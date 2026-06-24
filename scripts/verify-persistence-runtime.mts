import {
  getPersistenceRuntimeStatus,
  persistenceRuntimeEvidence,
  persistenceRuntimeReady
} from "../src/lib/persistence-runtime.ts";

interface PersistenceRuntimeCheck {
  id: string;
  label: string;
  ok: boolean;
  evidence: string;
}

const previousMode = process.env.AIDC_PERSISTENCE_MODE;
const previousDatabaseUrl = process.env.DATABASE_URL;
const previousStateFile = process.env.AIDC_STATE_FILE;
const checks: PersistenceRuntimeCheck[] = [];

function check(id: string, label: string, ok: boolean, evidence: string) {
  checks.push({ id, label, ok, evidence });
}

try {
  delete process.env.AIDC_PERSISTENCE_MODE;
  delete process.env.AIDC_STATE_FILE;
  delete process.env.DATABASE_URL;
  const memory = getPersistenceRuntimeStatus(null);
  check("memory-default", "默认运行态明确标记为内存模式", memory.mode === "memory" && !persistenceRuntimeReady(memory), persistenceRuntimeEvidence(memory));

  process.env.AIDC_STATE_FILE = ".data/aidc-state.json";
  const snapshot = getPersistenceRuntimeStatus(null);
  check(
    "snapshot-mode",
    "配置快照文件后进入 snapshot-file 模式",
    snapshot.mode === "snapshot-file" && snapshot.path === ".data/aidc-state.json" && !persistenceRuntimeReady(snapshot),
    persistenceRuntimeEvidence(snapshot)
  );

  delete process.env.AIDC_STATE_FILE;
  process.env.AIDC_PERSISTENCE_MODE = "prisma-postgres";
  delete process.env.DATABASE_URL;
  const missingDatabase = getPersistenceRuntimeStatus(null);
  check(
    "prisma-missing-database",
    "Prisma 模式缺少 DATABASE_URL 时不允许视为 ready",
    missingDatabase.mode === "prisma-postgres" && !missingDatabase.databaseUrlConfigured && !persistenceRuntimeReady(missingDatabase),
    persistenceRuntimeEvidence(missingDatabase)
  );

  process.env.DATABASE_URL = "postgresql://aidc:aidc@localhost:5432/aidc";
  const configured = getPersistenceRuntimeStatus(null);
  check(
    "prisma-client-gate",
    "Prisma 模式同时暴露 DATABASE_URL 与 Client 可用性门禁",
    configured.mode === "prisma-postgres" &&
      configured.databaseUrlConfigured &&
      persistenceRuntimeReady(configured) === configured.prismaClientAvailable,
    persistenceRuntimeEvidence(configured)
  );
} finally {
  if (previousMode === undefined) delete process.env.AIDC_PERSISTENCE_MODE;
  else process.env.AIDC_PERSISTENCE_MODE = previousMode;
  if (previousDatabaseUrl === undefined) delete process.env.DATABASE_URL;
  else process.env.DATABASE_URL = previousDatabaseUrl;
  if (previousStateFile === undefined) delete process.env.AIDC_STATE_FILE;
  else process.env.AIDC_STATE_FILE = previousStateFile;
}

const result = {
  ok: checks.every((item) => item.ok),
  generatedAt: new Date().toISOString(),
  checks
};

console.log(JSON.stringify(result, null, 2));
if (!result.ok) process.exit(1);
