/**
 * Run a SQL SELECT on an array of row objects using sql.js (no React Native deps).
 * Table name is "data". User SQL should use "FROM data" (or we replace "FROM ?" with "FROM data").
 */

import * as path from "path";

const TABLE_NAME = "data";

function escapeCol(name: string): string {
  return '"' + String(name).replace(/"/g, '""') + '"';
}

function normalizeSql(sql: string): string {
  return sql
    .trim()
    .replace(/\s+FROM\s+\?\s*$/i, ` FROM ${TABLE_NAME}`)
    .replace(/\s+FROM\s+\?\s+/gi, ` FROM ${TABLE_NAME} `)
    .replace(/\s+FROM\s+\?$/im, ` FROM ${TABLE_NAME}`);
}

export interface RunSqlResult {
  rows: Record<string, unknown>[];
  columns: string[];
  error?: string;
}

/**
 * Run SQL SELECT on rows. Table is named "data" (use "FROM data" or "FROM ?" in SQL).
 */
export async function runSqlOnRows(
  rows: Record<string, unknown>[],
  sql: string,
  maxRows: number = 5000
): Promise<RunSqlResult> {
  const trimmed = sql.trim().toUpperCase();
  if (!trimmed.startsWith("SELECT")) {
    return { rows: [], columns: [], error: "Only SELECT queries are allowed" };
  }

  if (rows.length === 0) {
    return { rows: [], columns: [] };
  }

  const first = rows[0] as Record<string, unknown>;
  const columns = Object.keys(first);
  const quotedCols = columns.map(escapeCol);

  try {
    const initSqlJs = (await import("sql.js")).default;
    const SQL = await initSqlJs({
      locateFile: (file: string) =>
        path.join(process.cwd(), "node_modules", "sql.js", "dist", file),
    });

    const db = new SQL.Database();
    const createSql = `CREATE TABLE ${TABLE_NAME} (${quotedCols.join(", ")})`;
    db.run(createSql);

    const placeholders = columns.map(() => "?").join(",");
    const insertSql = `INSERT INTO ${TABLE_NAME} (${quotedCols.join(", ")}) VALUES (${placeholders})`;
    const stmt = db.prepare(insertSql);

    for (const row of rows) {
      const values = columns.map((col) => {
        const v = (row as Record<string, unknown>)[col];
        if (v === null || v === undefined) return null;
        return v;
      });
      stmt.run(values);
    }
    stmt.free();

    const normalized = normalizeSql(sql);
    const result = db.exec(normalized);
    db.close();

    const outColumns: string[] = [];
    const outRows: Record<string, unknown>[] = [];

    if (result.length > 0 && result[0].values) {
      const { columns: cols, values: vals } = result[0];
      outColumns.push(...(cols ?? []));
      const limited = (vals ?? []).slice(0, maxRows);
      for (const rowVals of limited) {
        const obj: Record<string, unknown> = {};
        (cols ?? []).forEach((c: string, i: number) => {
          obj[c] = rowVals[i];
        });
        outRows.push(obj);
      }
    }

    return { rows: outRows, columns: outColumns };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return { rows: [], columns: [], error: message };
  }
}
