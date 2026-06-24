import assert from "node:assert/strict";
import test from "node:test";
import ExcelJS from "exceljs";
import {
  parseCsv,
  parseTabularFile,
  TABULAR_IMPORT_LIMITS,
  TabularImportError
} from "../src/lib/importers.ts";

test("CSV import supports quoted cells and unique headers", () => {
  const rows = parseCsv('id,name,note\nrack-01,"A区, 机柜","双路供电"\n');
  assert.deepEqual(rows, [{ id: "rack-01", name: "A区, 机柜", note: "双路供电" }]);
});

test("tabular import rejects legacy xls and oversized files", async () => {
  await assert.rejects(
    () => parseTabularFile(new File(["legacy"], "legacy.xls")),
    (error: unknown) => error instanceof TabularImportError && error.code === "IMPORT_FORMAT_UNSUPPORTED"
  );
  await assert.rejects(
    () => parseTabularFile(new File([new Uint8Array(TABULAR_IMPORT_LIMITS.maxFileBytes + 1)], "large.csv")),
    (error: unknown) => error instanceof TabularImportError && error.code === "IMPORT_FILE_TOO_LARGE"
  );
});

test("tabular import rejects duplicate headers and row limits", async () => {
  await assert.rejects(
    () => parseTabularFile(new File(["id,id\n1,2"], "duplicate.csv")),
    (error: unknown) => error instanceof TabularImportError && error.code === "IMPORT_DUPLICATE_HEADER"
  );
  const text = ["id", ...Array.from({ length: TABULAR_IMPORT_LIMITS.maxRows + 1 }, (_, index) => String(index))].join("\n");
  await assert.rejects(
    () => parseTabularFile(new File([text], "too-many.csv")),
    (error: unknown) => error instanceof TabularImportError && error.code === "IMPORT_ROW_LIMIT_EXCEEDED"
  );
});

test("xlsx import reads the first sheet and rejects formulas", async () => {
  const validWorkbook = new ExcelJS.Workbook();
  validWorkbook.addWorksheet("assets").addRows([["id", "name"], ["rack-01", "A01"]]);
  validWorkbook.addWorksheet("ignored").addRows([["id"], ["rack-02"]]);
  const validBuffer = await validWorkbook.xlsx.writeBuffer();
  const rows = await parseTabularFile(new File([validBuffer], "assets.xlsx"));
  assert.deepEqual(rows, [{ id: "rack-01", name: "A01" }]);

  const formulaWorkbook = new ExcelJS.Workbook();
  const formulaSheet = formulaWorkbook.addWorksheet("points");
  formulaSheet.addRows([["id", "threshold"], ["pt-01", { formula: "1+1", result: 2 }]]);
  const formulaBuffer = await formulaWorkbook.xlsx.writeBuffer();
  await assert.rejects(
    () => parseTabularFile(new File([formulaBuffer], "formula.xlsx")),
    (error: unknown) => error instanceof TabularImportError && error.code === "IMPORT_FORMULA_NOT_ALLOWED"
  );
});
