/**
 * Data processing helpers for dataset upload and analysis.
 * Use for parsing CSV/JSON, inferring column types, and quick stats.
 */

export type ColumnType = "numeric" | "categorical" | "datetime";

export interface DatasetSummary {
  rowCount: number;
  columnCount: number;
  columnTypes: Record<string, ColumnType>;
  missingValues: Record<string, number>;
  memorySizeKB: number;
}

/**
 * Infer column type from a sample of values.
 */
export function inferColumnType(values: unknown[]): ColumnType {
  if (values.length === 0) return "categorical";
  const sample = values.slice(0, 10).filter((v) => v != null && v !== "");
  if (sample.length === 0) return "categorical";
  const allNumeric = sample.every((v) => !Number.isNaN(Number(v)));
  if (allNumeric) return "numeric";
  const allDates = sample.every((v) => {
    if (typeof v !== "string") return false;
    const d = new Date(v);
    return !Number.isNaN(d.getTime());
  });
  if (allDates) return "datetime";
  return "categorical";
}

/**
 * Parse CSV string into rows of string cells. Handles quoted fields.
 */
export function parseCSV(content: string): string[][] {
  const lines = content.trim().split(/\r?\n/).filter((line) => line.trim());
  if (lines.length === 0) return [];
  const rows: string[][] = [];
  for (const line of lines) {
    const row: string[] = [];
    let i = 0;
    while (i < line.length) {
      if (line[i] === '"') {
        let end = i + 1;
        while (end < line.length) {
          if (line[end] === '"' && line[end + 1] !== '"') break;
          if (line[end] === '"' && line[end + 1] === '"') end++;
          end++;
        }
        row.push(line.slice(i + 1, end).replace(/""/g, '"'));
        i = end + 1;
        if (line[i] === ",") i++;
        continue;
      }
      const comma = line.indexOf(",", i);
      const value = comma === -1 ? line.slice(i) : line.slice(i, comma);
      row.push(value.trim());
      i = comma === -1 ? line.length : comma + 1;
    }
    rows.push(row);
  }
  return rows;
}

/**
 * Parse JSON string into array of objects. Assumes array of row objects.
 */
export function parseJSON(content: string): Record<string, unknown>[] {
  const parsed = JSON.parse(content) as unknown;
  if (!Array.isArray(parsed)) return [Object(parsed) as Record<string, unknown>];
  return parsed as Record<string, unknown>[];
}

/**
 * Build dataset summary from raw content (CSV or JSON).
 */
export function getDatasetSummary(
  content: string,
  format: "csv" | "json"
): DatasetSummary {
  const memorySizeKB = Math.round(
    new Blob([content]).size / 1024
  );
  let columnNames: string[] = [];
  let rows: unknown[][] = [];

  if (format === "csv") {
    const raw = parseCSV(content);
    if (raw.length === 0)
      return {
        rowCount: 0,
        columnCount: 0,
        columnTypes: {},
        missingValues: {},
        memorySizeKB,
      };
    columnNames = raw[0];
    rows = raw.slice(1).map((row) => {
      const out: unknown[] = [];
      for (let i = 0; i < columnNames.length; i++) out.push(row[i] ?? "");
      return out;
    });
  } else {
    const arr = parseJSON(content);
    if (arr.length === 0)
      return {
        rowCount: 0,
        columnCount: 0,
        columnTypes: {},
        missingValues: {},
        memorySizeKB,
      };
    columnNames = [...new Set(arr.flatMap((o) => Object.keys(o)))];
    rows = arr.map((row) =>
      columnNames.map((col) => (row[col] ?? null))
    );
  }

  const columnTypes: Record<string, ColumnType> = {};
  const missingValues: Record<string, number> = {};
  for (const col of columnNames) {
    const colIndex = columnNames.indexOf(col);
    const values = rows.map((r) => r[colIndex]);
    columnTypes[col] = inferColumnType(values);
    missingValues[col] = values.filter(
      (v) => v == null || v === ""
    ).length;
  }

  return {
    rowCount: rows.length,
    columnCount: columnNames.length,
    columnTypes,
    missingValues,
    memorySizeKB,
  };
}

export type ImputeMethod = "mean" | "median" | "mode" | "remove_row" | "fixed";

/**
 * Impute missing values in a column and return summary of the resulting dataset.
 * Use after summarizeDataset when the user chooses an imputation method.
 */
export function imputeDataset(
  content: string,
  format: "csv" | "json",
  column: string,
  method: ImputeMethod,
  fixedValue?: number
): DatasetSummary {
  let columnNames: string[] = [];
  let rows: unknown[][] = [];

  if (format === "csv") {
    const raw = parseCSV(content);
    if (raw.length < 2) return getDatasetSummary(content, format);
    columnNames = raw[0];
    const colIndex = columnNames.indexOf(column);
    if (colIndex === -1) return getDatasetSummary(content, format);
    rows = raw.slice(1).map((row) => {
      const out: unknown[] = [];
      for (let i = 0; i < columnNames.length; i++) out.push(row[i] ?? "");
      return out;
    });
  } else {
    const arr = parseJSON(content);
    if (arr.length === 0) return getDatasetSummary(content, format);
    columnNames = [...new Set(arr.flatMap((o) => Object.keys(o)))];
    const colIndex = columnNames.indexOf(column);
    if (colIndex === -1) return getDatasetSummary(content, format);
    rows = arr.map((row) => columnNames.map((col) => row[col] ?? null));
  }

  const colIndex = columnNames.indexOf(column);
  const values = rows.map((r) => r[colIndex]);
  const filled = [...values];
  const numericValues = values
    .filter((v) => v != null && v !== "" && !Number.isNaN(Number(v)))
    .map((v) => Number(v));

  let fillValue: unknown = null;
  if (method === "remove_row") {
    rows = rows.filter((_, i) => values[i] != null && values[i] !== "");
    filled.length = 0;
    for (let i = 0; i < rows.length; i++) filled.push(rows[i][colIndex]);
  } else if (method === "mean" && numericValues.length > 0) {
    fillValue = numericValues.reduce((a, b) => a + b, 0) / numericValues.length;
  } else if (method === "median" && numericValues.length > 0) {
    const sorted = [...numericValues].sort((a, b) => a - b);
    fillValue = sorted[Math.floor(sorted.length / 2)];
  } else if (method === "mode") {
    const counts: Record<string, number> = {};
    values.forEach((v) => {
      const s = String(v ?? "");
      if (s) counts[s] = (counts[s] ?? 0) + 1;
    });
    const entries = Object.entries(counts);
    fillValue = entries.length ? entries.reduce((a, b) => (a[1] >= b[1] ? a : b))[0] : "";
  } else if (method === "fixed") {
    fillValue = fixedValue ?? 0;
  }

  if (method !== "remove_row" && fillValue !== null) {
    for (let i = 0; i < filled.length; i++) {
      if (filled[i] == null || filled[i] === "") filled[i] = fillValue;
    }
    for (let ri = 0; ri < rows.length; ri++) {
      rows[ri] = [...rows[ri]];
      rows[ri][colIndex] = filled[ri];
    }
  }

  const columnTypes: Record<string, ColumnType> = {};
  const missingValues: Record<string, number> = {};
  for (let c = 0; c < columnNames.length; c++) {
    const col = columnNames[c];
    const colValues = rows.map((r) => r[c]);
    columnTypes[col] = inferColumnType(colValues);
    missingValues[col] = colValues.filter((v) => v == null || v === "").length;
  }

  const memorySizeKB = Math.round(new Blob([content]).size / 1024);
  return {
    rowCount: rows.length,
    columnCount: columnNames.length,
    columnTypes,
    missingValues,
    memorySizeKB,
  };
}
