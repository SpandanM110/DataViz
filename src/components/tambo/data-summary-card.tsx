"use client";

import { cn } from "@/lib/utils";
import { AlertCircle, Database, Hash, Calendar, Type } from "lucide-react";
import { z } from "zod";

const columnTypeEnum = z.enum(["numeric", "categorical", "datetime"]);

export const dataSummaryCardSchema = z.object({
  rowCount: z.number().describe("Number of rows in the dataset"),
  columnCount: z.number().describe("Number of columns"),
  columnTypes: z
    .array(
      z.object({
        name: z.string().describe("Column name"),
        type: columnTypeEnum.describe("Column type"),
      }),
    )
    .describe("Type of each column"),
  missingValues: z
    .array(
      z.object({
        column: z.string().describe("Column name"),
        count: z.number().describe("Missing value count"),
      }),
    )
    .describe("Missing value count per column"),
  memorySizeKB: z.number().optional().describe("Approximate size in KB"),
});

export type DataSummaryCardProps = z.infer<typeof dataSummaryCardSchema>;

const typeIcons = {
  numeric: Hash,
  categorical: Type,
  datetime: Calendar,
};

function dataQualityScore(
  missingValues: Array<{ column: string; count: number }> | undefined,
  rowCount: number,
  columnCount: number
): { score: number; label: string; variant: "good" | "warn" | "bad" } {
  if (rowCount === 0) return { score: 0, label: "No data", variant: "bad" };
  const list = missingValues ?? [];
  const totalCells = (columnCount ?? 0) * rowCount;
  const missing = list.reduce((a, b) => a + b.count, 0);
  const pct = totalCells > 0 ? (missing / totalCells) * 100 : 0;
  const score = Math.round(100 - pct);
  if (score >= 95) return { score, label: "Excellent", variant: "good" };
  if (score >= 80) return { score, label: "Good", variant: "good" };
  if (score >= 60) return { score, label: "Fair", variant: "warn" };
  return { score, label: "Needs attention", variant: "bad" };
}

export function DataSummaryCard({
  rowCount = 0,
  columnCount = 0,
  columnTypes = [],
  missingValues = [],
  memorySizeKB,
}: DataSummaryCardProps) {
  const quality = dataQualityScore(missingValues, rowCount, columnCount);

  return (
    <div
      className={cn(
        "rounded-xl border bg-card text-card-foreground shadow-sm overflow-hidden",
        "max-w-lg"
      )}
    >
      <div className="p-4 border-b bg-muted/50 flex items-center gap-3">
        <div className="p-2 rounded-lg bg-background">
          <Database className="h-5 w-5 text-muted-foreground" />
        </div>
        <div>
          <h3 className="font-semibold">Dataset summary</h3>
          <p className="text-sm text-muted-foreground">
            {rowCount.toLocaleString()} rows × {columnCount} columns
            {memorySizeKB != null && ` · ${memorySizeKB} KB`}
          </p>
        </div>
      </div>

      <div className="p-4 space-y-4">
        <div className="flex items-center gap-2">
          <span className="text-sm font-medium">Data quality</span>
          <span
            className={cn(
              "text-sm font-semibold px-2 py-0.5 rounded-full",
              quality.variant === "good" && "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400",
              quality.variant === "warn" && "bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-400",
              quality.variant === "bad" && "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400"
            )}
          >
            {quality.score}% — {quality.label}
          </span>
        </div>

        {(columnTypes?.length ?? 0) > 0 && (
          <div>
            <p className="text-sm font-medium mb-2">Column types</p>
            <ul className="space-y-1.5 text-sm">
              {(columnTypes ?? []).map(({ name, type }, index) => {
                const Icon = typeIcons[type];
                const missing = (missingValues ?? []).find((m) => m.column === name)?.count ?? 0;
                return (
                  <li
                    key={name ? `col-${name}-${index}` : `col-${index}`}
                    className="flex items-center justify-between gap-2 py-1 border-b border-border/50 last:border-0"
                  >
                    <span className="flex items-center gap-2 font-mono text-muted-foreground">
                      {Icon && <Icon className="h-3.5 w-3.5" />}
                      {name}
                    </span>
                    <span className="flex items-center gap-2">
                      <span className="text-muted-foreground capitalize">{type}</span>
                      {missing > 0 && (
                        <span className="flex items-center gap-1 text-amber-600 dark:text-amber-400">
                          <AlertCircle className="h-3.5 w-3.5" />
                          {missing} missing
                        </span>
                      )}
                    </span>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
}
