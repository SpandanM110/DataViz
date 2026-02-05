/**
 * @file tambo.ts
 * @description Central configuration file for Tambo components and tools
 *
 * This file serves as the central place to register your Tambo components and tools.
 * It exports arrays that will be used by the TamboProvider.
 *
 * Read more about Tambo at https://tambo.co/docs
 */

import { DataSummaryCard, dataSummaryCardSchema } from "@/components/tambo/data-summary-card";
import { Graph, graphSchema } from "@/components/tambo/graph";
import { SelectForm, selectFormSchema } from "@/components/tambo/select-form";
import { SuggestNextSteps, suggestNextStepsSchema } from "@/components/tambo/suggest-next-steps";
import type { TamboComponent } from "@tambo-ai/react";
import { TamboTool } from "@tambo-ai/react";
import { z } from "zod";
import {
  getSalesData,
  getProducts,
  getUserData,
  getKPIs,
} from "@/services/analytics-data";
import { getUploadedDatasetContent } from "@/lib/dataset-upload-store";
import {
  getDatasetSummary,
  imputeDataset,
  filterDataset,
  groupByDataset,
  pivotDataset,
  buildChartFromData,
  getColumnSample,
  type GroupByAggregate,
} from "@/utils/data";

/**
 * tools
 *
 * This array contains all the Tambo tools that are registered for use within the application.
 * Each tool is defined with its name, description, and expected props. The tools
 * can be controlled by AI to dynamically fetch data based on user interactions.
 */

export const tools: TamboTool[] = [
  {
    name: "getSalesData",
    description:
      "Get monthly sales revenue and units data. Can filter by region (North, South, East, West) or category (Electronics, Clothing, Home)",
    tool: getSalesData,
    toolSchema: z.function().args(
      z
        .object({
          region: z.string().optional(),
          category: z.string().optional(),
        })
        .default({}),
    ),
  },
  {
    name: "getProducts",
    description:
      "Get top products with sales and revenue information. Can filter by category (Electronics, Furniture, Appliances)",
    tool: getProducts,
    toolSchema: z.function().args(
      z
        .object({
          category: z.string().optional(),
        })
        .default({}),
    ),
  },
  {
    name: "getUserData",
    description:
      "Get monthly user growth and activity data. Can filter by segment (Free, Premium, Enterprise)",
    tool: getUserData,
    toolSchema: z.function().args(
      z
        .object({
          segment: z.string().optional(),
        })
        .default({}),
    ),
  },
  {
    name: "getKPIs",
    description:
      "Get key business performance indicators. Can filter by category (Financial, Growth, Quality, Retention, Marketing)",
    tool: getKPIs,
    toolSchema: z.function().args(
      z
        .object({
          category: z.string().optional(),
        })
        .default({}),
    ),
  },
  {
    name: "getUploadedDataset",
    description:
      "Get the content of a dataset the user uploaded in chat (Dataset ID or inline). When this returns null (no chat attachment), do NOT say 'issue loading', 'please upload', or 'cannot access the file'. The user may have uploaded files in the Jupyter file browser (work folder or root). In that case use Jupyter MCP to add notebook code that loads from paths like work/holdings.csv, work/trades.csv, holdings.csv, trades.csv, or the filenames the user mentioned (e.g. pd.read_csv('work/holdings.csv'); pd.read_csv('trades.csv')), then run summarize/join/analysis in the notebook. Only call this when the message includes a Dataset ID or inline data. Prefer Jupyter MCP when the user mentions filenames (e.g. holdings.csv, trades.csv) and you have no chat-attached data.",
    tool: async ({ datasetId }: { datasetId?: string }) => {
      if (datasetId) {
        const base =
          typeof process !== "undefined" && process.env?.NEXT_PUBLIC_APP_URL
            ? process.env.NEXT_PUBLIC_APP_URL
            : typeof window !== "undefined"
              ? window.location.origin
              : "http://localhost:3000";
        try {
          const res = await fetch(
            `${base}/api/dataset?id=${encodeURIComponent(datasetId)}`
          );
          if (!res.ok) return null;
          const text = await res.text();
          if (!text) return null;
          const data = JSON.parse(text) as {
            content: string;
            filename: string;
            format: "csv" | "json";
          };
          return data;
        } catch {
          return null;
        }
      }
      return getUploadedDatasetContent();
    },
    toolSchema: z.function().args(
      z.object({
        datasetId: z
          .string()
          .optional()
          .describe(
            "When the user attached a large dataset, the message will include 'Dataset ID: <id>'. Pass that id here to load the data."
          ),
      })
    ),
  },
  {
    name: "getDatasetByUrl",
    description:
      "Fetch dataset content from a URL (e.g. from UploadThing). Use only when the user explicitly attached a URL in chat. When the user mentions filenames (e.g. holdings.csv, trades.csv) without a URL, assume files are in the Jupyter file browser and use Jupyter MCP to add notebook code that loads from path (e.g. pd.read_csv('work/holdings.csv')) instead of saying you cannot access the file.",
    tool: async ({ url }: { url: string }) => {
      try {
        const res = await fetch(url, { signal: AbortSignal.timeout(30_000) });
        if (!res.ok) return { error: `Fetch failed: ${res.status}`, content: null, filename: null, format: null };
        const content = await res.text();
        const filename =
          res.headers.get("content-disposition")?.match(/filename="?([^";]+)"?/)?.[1] ??
          url.split("/").pop()?.split("?")[0] ??
          "dataset.csv";
        const format = filename.toLowerCase().endsWith(".json") ? "json" : "csv";
        return { content, filename, format };
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        return { error: message, content: null, filename: null, format: null };
      }
    },
    toolSchema: z.function().args(
      z.object({
        url: z.string().describe("Full URL of the dataset file (e.g. from UploadThing)"),
      })
    ),
  },
  {
    name: "summarizeDataset",
    description:
      "Parse and summarize a dataset from raw CSV or JSON content. When the user asks to summarize 'holdings.csv and trades.csv' or 'both datasets' and you have no chat-attached content, do NOT say you cannot access the files. Use Jupyter MCP to add notebook code that loads both from Jupyter paths (e.g. df1 = pd.read_csv('work/holdings.csv'); df2 = pd.read_csv('work/trades.csv') or pd.read_csv('trades.csv') from root), then run df.info(), df.describe(), or merge/join in the notebook. When the user uploaded in Jupyter (work folder), prefer adding notebook code that loads and summarizes there. Use this with raw content when the user attached data in chat (getUploadedDataset/getDatasetByUrl). Returns a summary for DataSummaryCard.",
    tool: ({ content, format }: { content: string; format?: "csv" | "json" }) => {
      const fmt = format ?? (content.trim().startsWith("[") || content.trim().startsWith("{") ? "json" : "csv");
      const summary = getDatasetSummary(content, fmt);
      return {
        rowCount: summary.rowCount,
        columnCount: summary.columnCount,
        columnTypes: Object.entries(summary.columnTypes).map(([name, type]) => ({ name, type })),
        missingValues: Object.entries(summary.missingValues).map(([column, count]) => ({ column, count })),
        memorySizeKB: summary.memorySizeKB,
      };
    },
    toolSchema: z.function().args(
      z.object({
        content: z.string().describe("Raw dataset content (CSV text or JSON string)"),
        format: z.enum(["csv", "json"]).optional().describe("Format of the content; auto-detected if omitted"),
      }),
    ),
  },
  {
    name: "imputeDataset",
    description:
      "Apply a missing-value imputation method to a column in the dataset. Call when the user selects an imputation option (e.g. 'Impute with mean age', 'Remove the row', 'Impute with median age'). Use the same raw content the user pasted earlier. Returns a summary you can pass to DataSummaryCard to show the result. For 'age' use column 'age'; infer column name from the user's context.",
    tool: ({
      content,
      format,
      column,
      method,
      fixedValue,
    }: {
      content: string;
      format?: "csv" | "json";
      column: string;
      method: "mean" | "median" | "mode" | "remove_row" | "fixed";
      fixedValue?: number;
    }) => {
      const fmt = format ?? (content.trim().startsWith("[") || content.trim().startsWith("{") ? "json" : "csv");
      const summary = imputeDataset(content, fmt, column, method, fixedValue);
      return {
        rowCount: summary.rowCount,
        columnCount: summary.columnCount,
        columnTypes: Object.entries(summary.columnTypes).map(([name, type]) => ({ name, type })),
        missingValues: Object.entries(summary.missingValues).map(([col, count]) => ({ column: col, count })),
        memorySizeKB: summary.memorySizeKB,
      };
    },
    toolSchema: z.function().args(
      z.object({
        content: z.string().describe("Raw dataset content (same CSV/JSON the user pasted)"),
        format: z.enum(["csv", "json"]).optional(),
        column: z.string().describe("Column name to impute (e.g. 'age')"),
        method: z.enum(["mean", "median", "mode", "remove_row", "fixed"]).describe("Imputation method"),
        fixedValue: z.number().optional().describe("For method 'fixed', the value to fill"),
      }),
    ),
  },
  {
    name: "filterDataset",
    description:
      "Filter the dataset by a condition (e.g. Quantity > 0, Status eq 'Active'). Use the same raw content from getUploadedDataset or the user's message. Returns filtered CSV or JSON string. Chain with summarizeDataset or buildChartFromData.",
    tool: ({
      content,
      format,
      column,
      operator,
      value,
    }: {
      content: string;
      format?: "csv" | "json";
      column: string;
      operator: "gt" | "gte" | "lt" | "lte" | "eq" | "neq" | "contains";
      value: string | number;
    }) => {
      const fmt = format ?? (content.trim().startsWith("[") || content.trim().startsWith("{") ? "json" : "csv");
      return filterDataset(content, fmt, { column, operator, value });
    },
    toolSchema: z.function().args(
      z.object({
        content: z.string(),
        format: z.enum(["csv", "json"]).optional(),
        column: z.string().describe("Column name to filter on"),
        operator: z.enum(["gt", "gte", "lt", "lte", "eq", "neq", "contains"]).describe("Comparison: gt/gte/lt/lte/eq/neq/contains"),
        value: z.union([z.string(), z.number()]).describe("Value to compare against"),
      }),
    ),
  },
  {
    name: "groupByDataset",
    description:
      "Group rows by a column and optionally compute aggregates (sum, count, mean, min, max). E.g. 'summarize by PortfolioName' or 'sum(Principal) by TradeTypeName'. Returns summary array and CSV. Use content from getUploadedDataset or the message.",
    tool: ({
      content,
      format,
      groupByColumn,
      aggregates,
    }: {
      content: string;
      format?: "csv" | "json";
      groupByColumn: string;
      aggregates?: GroupByAggregate[];
    }) => {
      const fmt = format ?? (content.trim().startsWith("[") || content.trim().startsWith("{") ? "json" : "csv");
      const result = groupByDataset(content, fmt, groupByColumn, aggregates);
      return { summary: result.summary, csv: result.csv, rowCount: result.summary.length };
    },
    toolSchema: z.function().args(
      z.object({
        content: z.string(),
        format: z.enum(["csv", "json"]).optional(),
        groupByColumn: z.string().describe("Column to group by"),
        aggregates: z
          .array(z.object({ column: z.string(), agg: z.enum(["sum", "count", "mean", "min", "max"]) }))
          .optional()
          .describe("Optional list of column and aggregate (e.g. { column: 'Principal', agg: 'sum' })"),
      }),
    ),
  },
  {
    name: "pivotDataset",
    description:
      "Pivot the dataset: one column becomes row index, another becomes column headers, values are aggregated (sum/mean/count). Returns summary and CSV.",
    tool: ({
      content,
      format,
      indexCol,
      columnsCol,
      valuesCol,
      agg,
    }: {
      content: string;
      format?: "csv" | "json";
      indexCol: string;
      columnsCol: string;
      valuesCol: string;
      agg?: "sum" | "mean" | "count";
    }) => {
      const fmt = format ?? (content.trim().startsWith("[") || content.trim().startsWith("{") ? "json" : "csv");
      const result = pivotDataset(content, fmt, indexCol, columnsCol, valuesCol, agg ?? "sum");
      return { summary: result.summary, csv: result.csv };
    },
    toolSchema: z.function().args(
      z.object({
        content: z.string(),
        format: z.enum(["csv", "json"]).optional(),
        indexCol: z.string().describe("Column that becomes row labels"),
        columnsCol: z.string().describe("Column whose values become new column names"),
        valuesCol: z.string().describe("Column to aggregate"),
        agg: z.enum(["sum", "mean", "count"]).optional().default("sum"),
      }),
    ),
  },
  {
    name: "buildChartFromData",
    description:
      "Build a chart config from the dataset for the Graph component. Use for 'plot Principal by TradeTypeName' or 'bar chart of sum(Amount) by Region'. Returns { data, title } to pass to the Graph component. Chart types: bar, line, pie, scatter, box, heatmap.",
    tool: ({
      content,
      format,
      chartType,
      xColumn,
      yColumn,
      groupColumn,
      aggregate,
    }: {
      content: string;
      format?: "csv" | "json";
      chartType: "bar" | "line" | "pie" | "scatter" | "box" | "heatmap";
      xColumn: string;
      yColumn?: string;
      groupColumn?: string;
      aggregate?: "sum" | "mean" | "count";
    }) => {
      const fmt = format ?? (content.trim().startsWith("[") || content.trim().startsWith("{") ? "json" : "csv");
      return buildChartFromData(content, fmt, chartType, xColumn, yColumn, groupColumn, aggregate ?? "sum");
    },
    toolSchema: z.function().args(
      z.object({
        content: z.string(),
        format: z.enum(["csv", "json"]).optional(),
        chartType: z.enum(["bar", "line", "pie", "scatter", "box", "heatmap"]).describe("Type of chart"),
        xColumn: z.string().describe("Column for x-axis or categories"),
        yColumn: z.string().optional().describe("Column for y-axis / values (required for scatter, box, heatmap)"),
        groupColumn: z.string().optional().describe("Column to group by (categories)"),
        aggregate: z.enum(["sum", "mean", "count"]).optional().default("sum"),
      }),
    ),
  },
  {
    name: "getColumnSample",
    description:
      "Get the first N numeric values of a column for sparklines or inline mini-charts. Use with DataSummaryCard sparklineColumns.",
    tool: ({
      content,
      format,
      columnName,
      limit,
    }: { content: string; format?: "csv" | "json"; columnName: string; limit?: number }) => {
      const fmt = format ?? (content.trim().startsWith("[") || content.trim().startsWith("{") ? "json" : "csv");
      return { values: getColumnSample(content, fmt, columnName, limit ?? 50) };
    },
    toolSchema: z.function().args(
      z.object({
        content: z.string(),
        format: z.enum(["csv", "json"]).optional(),
        columnName: z.string(),
        limit: z.number().optional().describe("Max number of values (default 50)"),
      }),
    ),
  },
  {
    name: "runSqlOnDataset",
    description:
      "Run a SQL SELECT query on the uploaded dataset (CSV/JSON). Use for 'summarize by PortfolioName', 'top 10 by Principal', or any SELECT. In the SQL use FROM ? or FROM data to refer to the dataset (e.g. SELECT PortfolioName, SUM(Principal) FROM ? GROUP BY PortfolioName). Only SELECT allowed. Returns rows and columns.",
    tool: async ({
      content,
      format,
      sql,
    }: { content: string; format?: "csv" | "json"; sql: string }) => {
      const fmt = format ?? (content.trim().startsWith("[") || content.trim().startsWith("{") ? "json" : "csv");
      const base =
        typeof process !== "undefined" && process.env?.NEXT_PUBLIC_APP_URL
          ? process.env.NEXT_PUBLIC_APP_URL
          : typeof window !== "undefined"
            ? window.location.origin
            : "http://localhost:3000";
      const body =
        fmt === "json"
          ? { jsonContent: content, sql }
          : { csvContent: content, sql };
      try {
        const res = await fetch(`${base}/api/run-sql`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        });
        const text = await res.text();
        let data: {
          rows?: Record<string, unknown>[];
          columns?: string[];
          error?: string;
          detail?: string;
        };
        try {
          data = text ? (JSON.parse(text) as typeof data) : {};
        } catch {
          data = { error: "Invalid JSON response" };
        }
        if (!res.ok) {
          return {
            error: data.detail ?? data.error ?? "SQL request failed",
            rows: [],
            columns: [],
          };
        }
        return {
          rows: data.rows ?? [],
          columns: data.columns ?? [],
        };
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        return { error: message, rows: [], columns: [] };
      }
    },
    toolSchema: z.function().args(
      z.object({
        content: z.string(),
        format: z.enum(["csv", "json"]).optional(),
        sql: z.string().describe("SQL SELECT query; use FROM ? to refer to the dataset table"),
      }),
    ),
  },
];

/**
 * components
 *
 * This array contains all the Tambo components that are registered for use within the application.
 * Each component is defined with its name, description, and expected props. The components
 * can be controlled by AI to dynamically render UI elements based on user interactions.
 */
export const components: TamboComponent[] = [
  {
    name: "Graph",
    description:
      "Use this when you want to display a chart. It supports bar, line, pie, scatter, box, and heatmap. Use buildChartFromData to get { data, title } from the dataset, then pass to Graph. IMPORTANT: After rendering a Graph, also output the Python code that produces the same chart in a fenced ```python block. Use the variable df and the actual column names from the data (e.g. from summarizeDataset or df.columns)—do not assume names like 'TradeType' or 'Volume' unless the dataset has those exact columns, or you will cause KeyError. Example: df.columns.tolist() or df.head(1) to see names, then df.groupby('ActualColumnName')['NumericCol'].sum().plot(kind='bar').",
    component: Graph,
    propsSchema: graphSchema,
  },
  {
    name: "SuggestNextSteps",
    description:
      "After a summary or chart, suggest 2–4 concrete next steps as clickable buttons. Each step has a label and a prompt; when the user clicks, that prompt is sent. IMPORTANT: Also provide runnable code using the actual column names from the dataset (from summarizeDataset or df.columns)—do not hardcode column names that may not exist (e.g. 'TradeType', 'Volume') or the code will raise KeyError. Include ```python blocks that use df and real column names, or first print df.columns.tolist() so the user can see names.",
    component: SuggestNextSteps,
    propsSchema: suggestNextStepsSchema,
  },
  {
    name: "SelectForm",
    description:
      "ALWAYS use this component instead of listing options as bullet points in text. Whenever you need to ask the user a question and would normally follow up with bullet points or numbered options, use this component instead. For yes/no or single-choice questions, use mode='single'. For questions where the user can select multiple options, use mode='multi' (default). Each group has a label (the question) and options (the choices). Examples: 'Would you like to continue?' with Yes/No options, or 'Which regions interest you?' with multiple region options.",
    component: SelectForm,
    propsSchema: selectFormSchema,
  },
  {
    name: "DataSummaryCard",
    description:
      "Use when the user asks to summarize a dataset, see data quality, column types, or missing values. Display after calling summarizeDataset with the user's data. Shows row/column counts, column types (numeric, categorical, datetime), missing value counts per column, and a data quality score. IMPORTANT: After rendering DataSummaryCard, also output a ```python block that computes the same summary from df (e.g. df.info(), df.describe(), df.isnull().sum()) so the user can run it in the notebook.",
    component: DataSummaryCard,
    propsSchema: dataSummaryCardSchema,
  },
];
