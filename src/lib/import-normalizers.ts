import type { Rack, SensorPoint } from "./types";

type Row = Record<string, unknown>;

export class ImportValidationError extends Error {
  readonly details: Record<string, unknown>;

  constructor(message: string, details: Record<string, unknown>) {
    super(message);
    this.name = "ImportValidationError";
    this.details = details;
  }
}

function text(value: unknown, fallback: string) {
  const next = String(value ?? "").trim();
  return next.length ? next : fallback;
}

function numberValue(value: unknown, fallback = 0) {
  const next = Number(value);
  return Number.isFinite(next) ? next : fallback;
}

function optionalThreshold(value: unknown) {
  const next = Number(value);
  return Number.isFinite(next) && next !== 0 ? next : undefined;
}

export function normalizeImportedRacks(rows: Row[], createId: (prefix: string) => string): Rack[] {
  const racks: Rack[] = rows.map((row) => ({
    id: text(row.id, createId("rack")),
    roomId: text(row.roomId, "room-a1"),
    name: text(row.name ?? row.rackName, "Imported Rack"),
    powerKw: numberValue(row.powerKw),
    designPowerKw: numberValue(row.designPowerKw, 250),
    weightKg: numberValue(row.weightKg),
    liquidCooling: text(row.liquidCooling, "true").toLowerCase() !== "false",
    networkPortsUsed: numberValue(row.networkPortsUsed),
    networkPortsTotal: numberValue(row.networkPortsTotal, 96)
  }));
  assertUniqueIds(racks.map((rack) => rack.id), "rack");
  const invalid = racks.filter(
    (rack) =>
      rack.powerKw < 0 ||
      rack.designPowerKw <= 0 ||
      rack.weightKg < 0 ||
      rack.networkPortsUsed < 0 ||
      rack.networkPortsTotal <= 0 ||
      rack.networkPortsUsed > rack.networkPortsTotal
  );
  if (invalid.length) {
    throw new ImportValidationError("机柜导入包含非法容量或端口数据", {
      ids: invalid.map((rack) => rack.id)
    });
  }
  return racks;
}

export function normalizeImportedPoints(rows: Row[], createId: (prefix: string) => string): SensorPoint[] {
  const points: SensorPoint[] = rows.map((row) => ({
    id: text(row.id, createId("pt")),
    assetId: text(row.assetId, "cdu-a"),
    name: text(row.name ?? row.pointName, "Imported Point"),
    unit: text(row.unit, ""),
    protocol: "Manual",
    address: text(row.address, ""),
    sampleIntervalSec: numberValue(row.sampleIntervalSec, 60),
    thresholds: {
      warning: optionalThreshold(row.warning),
      critical: optionalThreshold(row.critical),
      lowWarning: optionalThreshold(row.lowWarning),
      lowCritical: optionalThreshold(row.lowCritical)
    }
  }));
  assertUniqueIds(points.map((point) => point.id), "point");
  const invalid = points.filter((point) => {
    const { warning, critical, lowWarning, lowCritical } = point.thresholds;
    return point.sampleIntervalSec <= 0 ||
      (warning !== undefined && critical !== undefined && warning >= critical) ||
      (lowWarning !== undefined && lowCritical !== undefined && lowCritical >= lowWarning);
  });
  if (invalid.length) {
    throw new ImportValidationError("点表导入包含非法采样周期或阈值顺序", {
      ids: invalid.map((point) => point.id)
    });
  }
  return points;
}

function assertUniqueIds(ids: string[], entity: string) {
  const seen = new Set<string>();
  const duplicates = ids.filter((id) => {
    if (seen.has(id)) return true;
    seen.add(id);
    return false;
  });
  if (duplicates.length) {
    throw new ImportValidationError(`导入文件包含重复 ${entity} ID`, {
      duplicates: [...new Set(duplicates)]
    });
  }
}
