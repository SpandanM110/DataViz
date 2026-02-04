/**
 * Store for the last uploaded dataset. Supports two modes:
 * - Inline / server-store: { content, filename, format } (message or POST /api/dataset)
 * - UploadThing: { url, filename } (message contains only URL; tool getDatasetByUrl fetches)
 * Using UploadThing keeps the session and deployed app lighter (no large payloads, no in-memory store).
 */

export interface UploadedDataset {
  filename: string;
  /** Set when using inline or /api/dataset flow */
  content?: string;
  format?: "csv" | "json";
  /** Set when using UploadThing; message then contains only this URL */
  url?: string;
}

let lastUploaded: UploadedDataset | null = null;

export function setUploadedDataset(dataset: UploadedDataset): void {
  lastUploaded = dataset;
}

export function getUploadedDatasetContent(): UploadedDataset | null {
  return lastUploaded;
}

/** True if the stored dataset has a URL (UploadThing) and no inline content */
export function hasUploadThingDataset(): boolean {
  return lastUploaded != null && "url" in lastUploaded && typeof lastUploaded.url === "string";
}

export function clearUploadedDataset(): void {
  lastUploaded = null;
}
