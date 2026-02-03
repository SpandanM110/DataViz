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
import { getDatasetSummary, imputeDataset } from "@/utils/data";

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
      "Get the content of the dataset the user just uploaded via the attach button (CSV/JSON/TXT). Call this first when the user says they uploaded a dataset or asks to analyze/summarize their upload. Returns { content, filename, format } or null if no dataset was uploaded. Use the returned content with summarizeDataset or imputeDataset.",
    tool: () => getUploadedDatasetContent(),
    toolSchema: z.function().args(z.object({})),
  },
  {
    name: "summarizeDataset",
    description:
      "Parse and summarize a dataset from raw CSV or JSON content. Use when the user pastes or uploads data (CSV or JSON array of objects) and wants a summary, column types, missing values, or data quality. If they uploaded a file, call getUploadedDataset first and use its content. Returns a summary object you can pass to the DataSummaryCard component.",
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
      "Use this when you want to display a chart. It supports bar, line, and pie charts. When you see data generally use this component. IMPORTANT: When asked to create a graph, always generate it first in the chat - do NOT add it directly to the canvas/dashboard. Let the user decide if they want to add it.",
    component: Graph,
    propsSchema: graphSchema,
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
      "Use when the user asks to summarize a dataset, see data quality, column types, or missing values. Display after calling summarizeDataset with the user's data. Shows row/column counts, column types (numeric, categorical, datetime), missing value counts per column, and a data quality score.",
    component: DataSummaryCard,
    propsSchema: dataSummaryCardSchema,
  },
];
