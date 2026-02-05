/**
 * In-memory store for the currently staged uploaded dataset (before/during submit).
 * Used by message-input to set/clear, by runnable-code-block and getUploadedDataset tool to read.
 */

export interface UploadedDatasetContent {
  url?: string;
  filename?: string;
  content?: string;
  format?: "csv" | "json";
}

let store: UploadedDatasetContent | null = null;

export function getUploadedDatasetContent(): UploadedDatasetContent | null {
  return store;
}

export function setUploadedDataset(
  payload:
    | { url: string; filename: string }
    | { content: string; filename: string; format: "csv" | "json" }
): void {
  store = { ...payload };
}

export function clearUploadedDataset(): void {
  store = null;
}
