/**
 * POST /api/run-sql
 * Run SQL on CSV (or JSON array) content. Uses sql.js in-memory (no React Native deps).
 * Body: { csvContent?: string, jsonContent?: string, sql: string }
 * Use "FROM data" or "FROM ?" in SQL to query the dataset.
 */

import { runSqlOnRows } from "@/lib/run-sql-on-rows";
import { parseToRowObjects } from "@/utils/data";
import { NextRequest, NextResponse } from "next/server";

export const maxDuration = 60;

const MAX_ROWS = 10_000;
const MAX_CONTENT_LENGTH = 5 * 1024 * 1024; // 5MB

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { csvContent, jsonContent, sql } = body as {
      csvContent?: string;
      jsonContent?: string;
      sql?: string;
    };

    if (!sql || typeof sql !== "string") {
      return NextResponse.json(
        { error: "Missing or invalid 'sql' in body" },
        { status: 400 }
      );
    }

    let content: string;
    let format: "csv" | "json";
    if (jsonContent != null && typeof jsonContent === "string") {
      content = jsonContent;
      format = "json";
    } else if (csvContent != null && typeof csvContent === "string") {
      content = csvContent;
      format = "csv";
    } else {
      return NextResponse.json(
        { error: "Provide either csvContent or jsonContent" },
        { status: 400 }
      );
    }

    if (content.length > MAX_CONTENT_LENGTH) {
      return NextResponse.json(
        { error: "Content too large (max 5MB)" },
        { status: 400 }
      );
    }

    const rows = parseToRowObjects(content, format);
    const result = await runSqlOnRows(rows, sql, MAX_ROWS);

    if (result.error) {
      return NextResponse.json(
        { error: "SQL execution failed", detail: result.error, rows: [], columns: [] },
        { status: 400 }
      );
    }

    return NextResponse.json({ rows: result.rows, columns: result.columns });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return NextResponse.json(
      { error: "SQL execution failed", detail: message },
      { status: 500 }
    );
  }
}
