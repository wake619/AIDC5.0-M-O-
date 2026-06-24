import ExcelJS from "exceljs";

export const TABULAR_IMPORT_LIMITS = {
  maxFileBytes: 5 * 1024 * 1024,
  maxRows: 5000,
  maxColumns: 50
} as const;

export type TabularImportErrorCode =
  | "IMPORT_FILE_TOO_LARGE"
  | "IMPORT_FORMAT_UNSUPPORTED"
  | "IMPORT_EMPTY_FILE"
  | "IMPORT_ROW_LIMIT_EXCEEDED"
  | "IMPORT_COLUMN_LIMIT_EXCEEDED"
  | "IMPORT_DUPLICATE_HEADER"
  | "IMPORT_FORMULA_NOT_ALLOWED"
  | "IMPORT_CELL_TYPE_INVALID";

export class TabularImportError extends Error {
  readonly code: TabularImportErrorCode;
  readonly details: Record<string, unknown>;

  constructor(
    message: string,
    code: TabularImportErrorCode,
    details: Record<string, unknown> = {}
  ) {
    super(message);
    this.name = "TabularImportError";
    this.code = code;
    this.details = details;
  }
}

export function parseCsv(text: string) {
  return rowsToRecords(parseCsvRows(text));
}

export async function parseTabularFile(file: File) {
  assertSupportedFile(file);
  if (file.size > TABULAR_IMPORT_LIMITS.maxFileBytes) {
    throw new TabularImportError("导入文件超过 5MiB 限制", "IMPORT_FILE_TOO_LARGE", {
      actualBytes: file.size,
      maxBytes: TABULAR_IMPORT_LIMITS.maxFileBytes
    });
  }

  if (file.name.toLowerCase().endsWith(".csv")) {
    return parseCsv(await file.text());
  }

  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(await file.arrayBuffer());
  const worksheet = workbook.worksheets[0];
  if (!worksheet || worksheet.actualRowCount === 0) {
    throw new TabularImportError("导入工作簿的首个工作表为空", "IMPORT_EMPTY_FILE");
  }
  if (worksheet.actualRowCount - 1 > TABULAR_IMPORT_LIMITS.maxRows) {
    throw new TabularImportError("导入数据超过 5000 行限制", "IMPORT_ROW_LIMIT_EXCEEDED", {
      actualRows: worksheet.actualRowCount - 1,
      maxRows: TABULAR_IMPORT_LIMITS.maxRows
    });
  }
  if (worksheet.actualColumnCount > TABULAR_IMPORT_LIMITS.maxColumns) {
    throw new TabularImportError("导入数据超过 50 列限制", "IMPORT_COLUMN_LIMIT_EXCEEDED", {
      actualColumns: worksheet.actualColumnCount,
      maxColumns: TABULAR_IMPORT_LIMITS.maxColumns
    });
  }

  const rows: unknown[][] = [];
  worksheet.eachRow({ includeEmpty: true }, (row, rowNumber) => {
    const values: unknown[] = [];
    for (let columnNumber = 1; columnNumber <= worksheet.actualColumnCount; columnNumber += 1) {
      const cell = row.getCell(columnNumber);
      if (cell.formula) {
        throw new TabularImportError("导入文件不得包含公式单元格", "IMPORT_FORMULA_NOT_ALLOWED", {
          row: rowNumber,
          column: columnNumber,
          address: cell.address
        });
      }
      values.push(normalizeCellValue(cell.value, rowNumber, columnNumber));
    }
    rows.push(values);
  });
  return rowsToRecords(rows);
}

function assertSupportedFile(file: File) {
  const extension = file.name.toLowerCase().split(".").pop();
  if (extension !== "csv" && extension !== "xlsx") {
    throw new TabularImportError("仅支持 CSV 或 .xlsx 文件，已停止支持 .xls", "IMPORT_FORMAT_UNSUPPORTED", {
      fileName: file.name,
      supportedFormats: ["csv", "xlsx"]
    });
  }
}

function parseCsvRows(text: string) {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;

  for (let index = 0; index < text.length; index += 1) {
    const character = text[index];
    const nextCharacter = text[index + 1];
    if (character === "\"") {
      if (quoted && nextCharacter === "\"") {
        cell += "\"";
        index += 1;
      } else {
        quoted = !quoted;
      }
      continue;
    }
    if (character === "," && !quoted) {
      row.push(cell.trim());
      cell = "";
      continue;
    }
    if ((character === "\n" || character === "\r") && !quoted) {
      if (character === "\r" && nextCharacter === "\n") index += 1;
      row.push(cell.trim());
      if (row.some((value) => value !== "")) rows.push(row);
      row = [];
      cell = "";
      continue;
    }
    cell += character;
  }
  row.push(cell.trim());
  if (row.some((value) => value !== "")) rows.push(row);
  return rows;
}

function rowsToRecords(rows: unknown[][]) {
  if (rows.length === 0) {
    throw new TabularImportError("导入文件为空", "IMPORT_EMPTY_FILE");
  }
  if (rows.length - 1 > TABULAR_IMPORT_LIMITS.maxRows) {
    throw new TabularImportError("导入数据超过 5000 行限制", "IMPORT_ROW_LIMIT_EXCEEDED", {
      actualRows: rows.length - 1,
      maxRows: TABULAR_IMPORT_LIMITS.maxRows
    });
  }

  const headers = rows[0].map((value) => String(value ?? "").trim());
  if (headers.length === 0 || headers.every((header) => header === "")) {
    throw new TabularImportError("导入文件缺少表头", "IMPORT_EMPTY_FILE");
  }
  if (headers.length > TABULAR_IMPORT_LIMITS.maxColumns) {
    throw new TabularImportError("导入数据超过 50 列限制", "IMPORT_COLUMN_LIMIT_EXCEEDED", {
      actualColumns: headers.length,
      maxColumns: TABULAR_IMPORT_LIMITS.maxColumns
    });
  }

  const emptyHeader = headers.findIndex((header) => header === "");
  const duplicateHeaders = headers.filter((header, index) => header !== "" && headers.indexOf(header) !== index);
  if (emptyHeader >= 0 || duplicateHeaders.length > 0) {
    throw new TabularImportError("表头必须非空且唯一", "IMPORT_DUPLICATE_HEADER", {
      emptyColumn: emptyHeader >= 0 ? emptyHeader + 1 : undefined,
      duplicateHeaders: [...new Set(duplicateHeaders)]
    });
  }

  return rows.slice(1).map((row) =>
    Object.fromEntries(headers.map((header, index) => [header, row[index] ?? ""]))
  );
}

function normalizeCellValue(value: ExcelJS.CellValue, row: number, column: number): string | number | boolean {
  if (value === null || value === undefined) return "";
  if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") return value;
  if (value instanceof Date) return value.toISOString();
  if ("text" in value && typeof value.text === "string") return value.text;
  if ("richText" in value) return value.richText.map((part) => part.text).join("");
  if ("hyperlink" in value && typeof value.hyperlink === "string") return value.text;

  throw new TabularImportError("导入文件包含不支持的单元格类型", "IMPORT_CELL_TYPE_INVALID", {
    row,
    column,
    valueType: typeof value
  });
}
