export const requiredPersistenceModels = [
  "Site",
  "Room",
  "Rack",
  "Asset",
  "SensorPoint",
  "TelemetrySample",
  "AlarmEvent",
  "CapacitySnapshot",
  "WorkOrder",
  "ProblemCase",
  "ControlRecommendation",
  "Report",
  "AuditLog",
  "OpsStateSnapshot"
] as const;

export const requiredPersistenceEnums = [
  "Severity",
  "AlarmLevel",
  "Domain",
  "UserRole",
  "WorkOrderStatus",
  "RecommendationStatus",
  "AssetType",
  "AssetStatus",
  "SensorProtocol",
  "AlarmStatus",
  "ProblemCaseStatus",
  "ReportType",
  "ArchiveSyncStatus"
] as const;

export const requiredPersistenceRelationFields = [
  { model: "Room", field: "site" },
  { model: "Rack", field: "room" },
  { model: "Asset", field: "site" },
  { model: "Asset", field: "room" },
  { model: "Asset", field: "rack" },
  { model: "SensorPoint", field: "asset" },
  { model: "TelemetrySample", field: "point" },
  { model: "AlarmEvent", field: "point" },
  { model: "AlarmEvent", field: "asset" },
  { model: "CapacitySnapshot", field: "site" },
  { model: "WorkOrder", field: "alarm" },
  { model: "ControlRecommendation", field: "targetAsset" }
] as const;

export interface PersistenceSchemaReadiness {
  ok: boolean;
  modelCount: number;
  enumCount: number;
  missingModels: string[];
  missingEnums: string[];
  missingRelationFields: string[];
}

function extractBlockNames(schema: string, kind: "model" | "enum") {
  return new Set(Array.from(schema.matchAll(new RegExp(`^${kind}\\s+(\\w+)\\s+{`, "gm")), (match) => match[1]));
}

function extractModelBody(schema: string, model: string) {
  const match = schema.match(new RegExp(`model\\s+${model}\\s+{([\\s\\S]*?)\\n}`, "m"));
  return match?.[1] ?? "";
}

export function evaluatePersistenceSchemaReadiness(schema: string): PersistenceSchemaReadiness {
  const models = extractBlockNames(schema, "model");
  const enums = extractBlockNames(schema, "enum");
  const missingModels = requiredPersistenceModels.filter((model) => !models.has(model));
  const missingEnums = requiredPersistenceEnums.filter((enumName) => !enums.has(enumName));
  const missingRelationFields = requiredPersistenceRelationFields
    .filter(({ model, field }) => !new RegExp(`^\\s*${field}\\s+\\w+\\??\\s+@relation`, "m").test(extractModelBody(schema, model)))
    .map(({ model, field }) => `${model}.${field}`);

  return {
    ok: missingModels.length === 0 && missingEnums.length === 0 && missingRelationFields.length === 0,
    modelCount: models.size,
    enumCount: enums.size,
    missingModels,
    missingEnums,
    missingRelationFields
  };
}
