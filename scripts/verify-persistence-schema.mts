import { readFile } from "node:fs/promises";
import { evaluatePersistenceSchemaReadiness } from "../src/lib/persistence-readiness.ts";

const schema = await readFile("prisma/schema.prisma", "utf8");
const readiness = evaluatePersistenceSchemaReadiness(schema);

const result = {
  ok: readiness.ok,
  generatedAt: new Date().toISOString(),
  schemaPath: "prisma/schema.prisma",
  readiness
};

console.log(JSON.stringify(result, null, 2));
if (!result.ok) process.exit(1);
