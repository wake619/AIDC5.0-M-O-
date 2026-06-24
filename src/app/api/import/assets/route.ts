import { NextResponse } from "next/server";
import { requireWriteAccess, resolveApiRequestContext } from "@/lib/api-security";
import { apiError } from "@/lib/api-errors";
import { parseTabularFile, TabularImportError } from "@/lib/importers";
import { ImportValidationError, normalizeImportedRacks } from "@/lib/import-normalizers";
import { auditFromContext, createId, getState } from "@/lib/store";

export async function POST(request: Request) {
  const requestContext = resolveApiRequestContext(request);
  const securityError = requireWriteAccess(requestContext, "import.assets");
  if (securityError) return securityError;

  const form = await request.formData();
  const file = form.get("file");
  if (!(file instanceof File)) return apiError("Missing file", "IMPORT_FILE_REQUIRED", 400, { field: "file" });

  let rows: Awaited<ReturnType<typeof parseTabularFile>>;
  try {
    rows = await parseTabularFile(file);
  } catch (error) {
    if (error instanceof TabularImportError) {
      return apiError(error.message, error.code, 400, error.details);
    }
    throw error;
  }
  const state = getState();
  let imported: ReturnType<typeof normalizeImportedRacks>;
  try {
    imported = normalizeImportedRacks(rows, createId);
  } catch (error) {
    if (error instanceof ImportValidationError) {
      return apiError(error.message, "IMPORT_VALIDATION_FAILED", 400, error.details);
    }
    throw error;
  }
  const duplicateIds = imported.filter((rack) => state.racks.some((existing) => existing.id === rack.id)).map((rack) => rack.id);
  const unknownRooms = imported.filter((rack) => !state.rooms.some((room) => room.id === rack.roomId)).map((rack) => rack.roomId);
  if (duplicateIds.length || unknownRooms.length) {
    return apiError("机柜导入与现有资产台账冲突", "IMPORT_REFERENCE_CONFLICT", 409, {
      duplicateIds: [...new Set(duplicateIds)],
      unknownRooms: [...new Set(unknownRooms)],
      tenantId: requestContext.tenantId
    });
  }

  state.racks.unshift(...imported);
  auditFromContext(requestContext, "import.assets", file.name, { count: imported.length });
  return NextResponse.json({ imported: imported.length, racks: imported }, { status: 201 });
}
