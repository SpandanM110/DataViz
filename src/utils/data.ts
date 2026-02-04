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
 * Returns empty array on parse error.
 */
export function parseJSON(content: string): Record<string, unknown>[] {
  try {
    const parsed = JSON.parse(content) as unknown;
    if (!Array.isArray(parsed)) return [Object(parsed) as Record<string, unknown>];
    return parsed as Record<string, unknown>[];
  } catch {
    return [];
  }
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

/**
 * Parse dataset content into an array of row objects (for transformations).
 */
export function parseToRowObjects(
  content: string,
  format: "csv" | "json"
): Record<string, unknown>[] {
  if (format === "csv") {
    const raw = parseCSV(content);
    if (raw.length < 2) return [];
    const headers = raw[0];
    return raw.slice(1).map((row) => {
      const obj: Record<string, unknown> = {};
      headers.forEach((h, i) => {
        const v = row[i] ?? "";
        obj[h] = v === "" ? null : /^-?\d+(\.\d+)?$/.test(v) ? Number(v) : v;
      });
      return obj;
    });
  }
  return parseJSON(content);
}

export type FilterOperator = "gt" | "gte" | "lt" | "lte" | "eq" | "neq" | "contains";

export interface FilterCondition {
  column: string;
  operator: FilterOperator;
  value: string | number;
}

/**
 * Filter rows by a simple condition. Returns CSV string of filtered rows.
 */
export function filterDataset(
  content: string,
  format: "csv" | "json",
  condition: FilterCondition
): string {
  const rows = parseToRowObjects(content, format);
  if (rows.length === 0) return format === "csv" ? "" : "[]";
  const headers = Object.keys(rows[0] ?? {});
  const { column, operator, value } = condition;

  const filtered = rows.filter((row) => {
    const cell = row[column];
    const numCell = typeof cell === "number" ? cell : Number(cell);
    const strCell = String(cell ?? "");
    const numVal = typeof value === "number" ? value : Number(value);
    const strVal = String(value);

    switch (operator) {
      case "gt":
        return !Number.isNaN(numCell) && !Number.isNaN(numVal) && numCell > numVal;
      case "gte":
        return !Number.isNaN(numCell) && !Number.isNaN(numVal) && numCell >= numVal;
      case "lt":
        return !Number.isNaN(numCell) && !Number.isNaN(numVal) && numCell < numVal;
      case "lte":
        return !Number.isNaN(numCell) && !Number.isNaN(numVal) && numCell <= numVal;
      case "eq":
        return Number.isNaN(numVal) ? strCell === strVal : numCell === numVal;
      case "neq":
        return Number.isNaN(numVal) ? strCell !== strVal : numCell !== numVal;
      case "contains":
        return strCell.toLowerCase().includes(strVal.toLowerCase());
      default:
        return true;
    }
  });

  if (format === "json") {
    return JSON.stringify(filtered, null, 0);
  }
  return [headers.join(","), ...filtered.map((r) => headers.map((h) => String(r[h] ?? "")).join(","))].join("\n");
}

export type AggregateOp = "sum" | "count" | "mean" | "min" | "max";

export interface GroupByAggregate {
  column: string;
  agg: AggregateOp;
}

/**
 * Group by a column and optionally compute aggregates. Returns summary object and CSV of grouped result.
 */
export function groupByDataset(
  content: string,
  format: "csv" | "json",
  groupByColumn: string,
  aggregates?: GroupByAggregate[]
): { summary: Record<string, unknown>[]; csv: string } {
  const rows = parseToRowObjects(content, format);
  if (rows.length === 0) return { summary: [], csv: "" };
  const groups = new Map<string, Record<string, unknown>[]>();

  for (const row of rows) {
    const key = String(row[groupByColumn] ?? "");
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(row);
  }

  const summary: Record<string, unknown>[] = [];
  for (const [groupKey, groupRows] of groups) {
    const row: Record<string, unknown> = { [groupByColumn]: groupKey };
    if (aggregates?.length) {
      for (const { column, agg } of aggregates) {
        const key = `${agg}(${column})`;
        const values = groupRows.map((r) => r[column]).filter((v) => v != null && v !== "");
        const nums = values.map((v) => Number(v)).filter((n) => !Number.isNaN(n));
        if (agg === "count") row[key] = groupRows.length;
        else if (agg === "sum") row[key] = nums.length ? nums.reduce((a, b) => a + b, 0) : null;
        else if (agg === "mean") row[key] = nums.length ? nums.reduce((a, b) => a + b, 0) / nums.length : null;
        else if (agg === "min") row[key] = nums.length ? Math.min(...nums) : null;
        else if (agg === "max") row[key] = nums.length ? Math.max(...nums) : null;
      }
    } else {
      row["count"] = groupRows.length;
    }
    summary.push(row);
  }

  const outHeaders = Object.keys(summary[0] ?? {});
  const csv = [outHeaders.join(","), ...summary.map((r) => outHeaders.map((h) => String(r[h] ?? "")).join(","))].join("\n");
  return { summary, csv };
}

/**
 * Pivot: index column = row key, columns column = new column names, values column = values, agg = how to combine.
 */
export function pivotDataset(
  content: string,
  format: "csv" | "json",
  indexCol: string,
  columnsCol: string,
  valuesCol: string,
  agg: "sum" | "mean" | "count" = "sum"
): { summary: Record<string, unknown>[]; csv: string } {
  const rows = parseToRowObjects(content, format);
  if (rows.length === 0) return { summary: [], csv: "" };
  const pivot = new Map<string, Record<string, unknown>>();
  const colValues = new Set<string>();

  for (const row of rows) {
    const idx = String(row[indexCol] ?? "");
    const col = String(row[columnsCol] ?? "");
    const val = row[valuesCol];
    colValues.add(col);
    if (!pivot.has(idx)) pivot.set(idx, { [indexCol]: idx });
    const rec = pivot.get(idx)!;
    const numVal = typeof val === "number" ? val : Number(val);
    if (agg === "count") {
      rec[col] = ((rec[col] as number) ?? 0) + 1;
    } else if (!Number.isNaN(numVal)) {
      if (agg === "sum") rec[col] = ((rec[col] as number) ?? 0) + numVal;
      else if (agg === "mean") {
        const prev = (rec[`_${col}_n`] as number) ?? 0;
        const prevSum = (rec[col] as number) ?? 0;
        rec[col] = prevSum + numVal;
        rec[`_${col}_n`] = prev + 1;
      }
    }
  }

  if (agg === "mean") {
    for (const rec of pivot.values()) {
      for (const col of colValues) {
        const n = rec[`_${col}_n`] as number | undefined;
        if (n != null) {
          rec[col] = (rec[col] as number) / n;
          delete rec[`_${col}_n`];
        }
      }
    }
  }

  const summary = [...pivot.values()];
  const outHeaders = [indexCol, ...[...colValues].sort()];
  const csv = [outHeaders.join(","), ...summary.map((r) => outHeaders.map((h) => String(r[h] ?? "")).join(","))].join("\n");
  return { summary, csv };
}

/** Chart type for buildChartFromData */
export type ChartType = "bar" | "line" | "pie" | "scatter" | "box" | "heatmap";

export interface GraphDataConfig {
  type: "bar" | "line" | "pie" | "scatter" | "box" | "heatmap";
  labels: string[];
  datasets: Array<{ label: string; data: number[]; color?: string }>;
  scatterPoints?: Array<{ x: number; y: number; name?: string }>;
  heatmap?: { rows: string[]; cols: string[]; values: number[][] };
  boxData?: Array<{ name: string; min: number; q1: number; median: number; q3: number; max: number }>;
}

/**
 * Build chart config (Graph props) from dataset content.
 */
export function buildChartFromData(
  content: string,
  format: "csv" | "json",
  chartType: "bar" | "line" | "pie" | "scatter" | "box" | "heatmap",
  xColumn: string,
  yColumn?: string,
  groupColumn?: string,
  aggregate: "sum" | "mean" | "count" = "sum"
): { data: GraphDataConfig; title: string } {
  const rows = parseToRowObjects(content, format);
  const title = groupColumn
    ? `${aggregate}(${yColumn ?? xColumn}) by ${groupColumn}`
    : chartType === "scatter"
      ? `${yColumn ?? "Y"} vs ${xColumn}`
      : `${xColumn}${yColumn ? ` vs ${yColumn}` : ""}`;

  if (chartType === "scatter" && yColumn) {
    const xNum = rows.map((r) => Number(r[xColumn])).filter((n) => !Number.isNaN(n));
    const yNum = rows.map((r) => Number(r[yColumn])).filter((n) => !Number.isNaN(n));
    const n = Math.min(xNum.length, yNum.length);
    const scatterPoints = Array.from({ length: n }, (_, i) => ({
      x: xNum[i] ?? 0,
      y: yNum[i] ?? 0,
      name: `${xNum[i]}, ${yNum[i]}`,
    }));
    return {
      data: {
        type: "scatter",
        labels: [],
        datasets: [{ label: `${yColumn} vs ${xColumn}`, data: [] }],
        scatterPoints,
      },
      title,
    };
  }

  if (chartType === "box" && yColumn) {
    const byGroup = new Map<string, number[]>();
    for (const row of rows) {
      const key = String(row[groupColumn ?? xColumn] ?? "");
      const v = Number(row[yColumn]);
      if (!Number.isNaN(v)) {
        if (!byGroup.has(key)) byGroup.set(key, []);
        byGroup.get(key)!.push(v);
      }
    }
    const boxData = [...byGroup.entries()].map(([name, arr]) => {
      const s = [...arr].sort((a, b) => a - b);
      const q = (p: number) => s[Math.floor(p * (s.length - 1))] ?? 0;
      return {
        name,
        min: s[0] ?? 0,
        q1: q(0.25),
        median: q(0.5),
        q3: q(0.75),
        max: s[s.length - 1] ?? 0,
      };
    });
    return {
      data: {
        type: "box",
        labels: boxData.map((d) => d.name),
        datasets: [{ label: yColumn, data: boxData.map((d) => d.median) }],
        boxData,
      },
      title: `Distribution of ${yColumn} by ${groupColumn ?? xColumn}`,
    };
  }

  if (chartType === "heatmap" && groupColumn && yColumn) {
    const rowKeys = new Set<string>();
    const colKeys = new Set<string>();
    const map = new Map<string, Map<string, number[]>>();
    for (const row of rows) {
      const rk = String(row[groupColumn] ?? "");
      const ck = String(row[yColumn] ?? "");
      const v = Number(row[xColumn]);
      if (Number.isNaN(v)) continue;
      rowKeys.add(rk);
      colKeys.add(ck);
      if (!map.has(rk)) map.set(rk, new Map());
      const inner = map.get(rk)!;
      if (!inner.has(ck)) inner.set(ck, []);
      inner.get(ck)!.push(v);
    }
    const rowsArr = [...rowKeys].sort();
    const colsArr = [...colKeys].sort();
    const values = rowsArr.map((r) =>
      colsArr.map((c) => {
        const arr = map.get(r)?.get(c) ?? [];
        return aggregate === "mean"
          ? arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : 0
          : aggregate === "count"
            ? arr.length
            : arr.reduce((a, b) => a + b, 0);
      })
    );
    return {
      data: {
        type: "heatmap",
        labels: rowsArr,
        datasets: [],
        heatmap: { rows: rowsArr, cols: colsArr, values },
      },
      title: `${aggregate} of ${xColumn} by ${groupColumn} × ${yColumn}`,
    };
  }

  const groupCol = groupColumn ?? xColumn;
  const yCol = yColumn ?? xColumn;
  const { summary } = groupByDataset(content, format, groupCol, [{ column: yCol, agg: aggregate }]);
  const aggKey = `${aggregate}(${yCol})`;
  const labels = summary.map((r) => String(r[groupCol] ?? ""));
  const data = summary.map((r) => Number(r[aggKey]) ?? 0);
  const type = chartType === "pie" ? "pie" : chartType === "line" ? "line" : "bar";
  return {
    data: {
      type,
      labels,
      datasets: [{ label: aggKey, data }],
    },
    title,
  };
}

/**
 * Get first N numeric values of a column (for sparklines).
 */
export function getColumnSample(
  content: string,
  format: "csv" | "json",
  columnName: string,
  limit: number = 50
): number[] {
  const rows = parseToRowObjects(content, format);
  const values: number[] = [];
  for (const row of rows) {
    const v = row[columnName];
    const n = typeof v === "number" ? v : Number(v);
    if (!Number.isNaN(n)) values.push(n);
    if (values.length >= limit) break;
  }
  return values;
}
