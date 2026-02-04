/**
 * Server-side dataset store so large files don't go in the chat message (avoids 10k limit).
 * POST: store { content, filename, format } → { datasetId }
 * GET: ?id=... → { content, filename, format }
 * In-memory with 1h TTL; for production consider Redis or UploadThing.
 */

import { NextRequest, NextResponse } from "next/server";

export const maxDuration = 60;

const MAX_CONTENT_LENGTH = 50 * 1024 * 1024; // 50MB
const TTL_MS = 60 * 60 * 1000; // 1 hour

interface StoredDataset {
  content: string;
  filename: string;
  format: "csv" | "json";
  expiresAt: number;
}

const store = new Map<string, StoredDataset>();

function prune(): void {
  const now = Date.now();
  for (const [id, entry] of store.entries()) {
    if (entry.expiresAt < now) store.delete(id);
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as {
      content?: string;
      filename?: string;
      format?: "csv" | "json";
    };
    const { content, filename = "dataset.csv", format = "csv" } = body;

    if (typeof content !== "string" || !content) {
      return NextResponse.json(
        { error: "Missing or invalid 'content'" },
        { status: 400 }
      );
    }

    if (content.length > MAX_CONTENT_LENGTH) {
      return NextResponse.json(
        { error: `Content too large (max ${MAX_CONTENT_LENGTH / 1024 / 1024}MB)` },
        { status: 400 }
      );
    }

    prune();
    const datasetId = crypto.randomUUID();
    store.set(datasetId, {
      content,
      filename,
      format: format === "json" ? "json" : "csv",
      expiresAt: Date.now() + TTL_MS,
    });

    return NextResponse.json({ datasetId });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return NextResponse.json(
      { error: "Failed to store dataset", detail: message },
      { status: 500 }
    );
  }
}

export async function GET(request: NextRequest) {
  const id = request.nextUrl.searchParams.get("id");
  if (!id) {
    return NextResponse.json(
      { error: "Missing 'id' query parameter" },
      { status: 400 }
    );
  }

  prune();
  const entry = store.get(id);
  if (!entry) {
    return NextResponse.json(
      { error: "Dataset not found or expired" },
      { status: 404 }
    );
  }

  return NextResponse.json({
    content: entry.content,
    filename: entry.filename,
    format: entry.format,
  });
}
