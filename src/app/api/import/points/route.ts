import { NextResponse } from "next/server";
import { requireWriteAccess, resolveApiRequestContext } from "@/lib/api-security";
import { apiError } from "@/lib/api-errors";
import { parseTabularFile, TabularImportError } from "@/lib/importers";
import { ImportValidationError, normalizeImportedPoints } from "@/lib/import-normalizers";
import { auditFromContext, createId, getState } from "@/lib/store";

export async function POST(request: Request) {
  const requestContext = resolveApiRequestContext(request);
  const securityError = requireWriteAccess(requestContext, "import.points");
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
  let imported: ReturnType<typeof normalizeImportedPoints>;
  try {
    imported = normalizeImportedPoints(rows, createId);
  } catch (error) {
    if (error instanceof ImportValidationError) {
      return apiError(error.message, "IMPORT_VALIDATION_FAILED", 400, error.details);
    }
    throw error;
  }
  const duplicateIds = imported.filter((point) => state.points.some((existing) => existing.id === point.id)).map((point) => point.id);
  const unknownAssets = imported.filter((point) => !state.assets.some((asset) => asset.id === point.assetId)).map((point) => point.assetId);
  if (duplicateIds.length || unknownAssets.length) {
    return apiError("点表导入与现有资产台账冲突", "IMPORT_REFERENCE_CONFLICT", 409, {
      duplicateIds: [...new Set(duplicateIds)],
      unknownAssets: [...new Set(unknownAssets)],
      tenantId: requestContext.tenantId
    });
  }

  state.points.unshift(...imported);
  auditFromContext(requestContext, "import.points", file.name, { count: imported.length });
  return NextResponse.json({ imported: imported.length, points: imported }, { status: 201 });
}
