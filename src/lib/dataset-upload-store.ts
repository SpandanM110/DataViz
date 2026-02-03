/**
 * In-memory store for the last uploaded dataset.
 * Used so we don't put huge dataset content in the chat message (avoids 10k limit).
 * The AI can call getUploadedDatasetContent() from the summarizeDataset/imputeDataset flow.
 */

export interface UploadedDataset {
  content: string;
  filename: string;
  format: "csv" | "json";
}

let lastUploaded: UploadedDataset | null = null;

export function setUploadedDataset(dataset: UploadedDataset): void {
  lastUploaded = dataset;
}

export function getUploadedDatasetContent(): UploadedDataset | null {
  return lastUploaded;
}

export function clearUploadedDataset(): void {
  lastUploaded = null;
}
