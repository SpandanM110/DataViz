/**
 * Upload a dataset file (from chat attachment) to the Jupyter server work directory.
 * POST body: { content: string, filename: string } (JSON).
 * Returns { path, treeUrl, loadPath } so the file is at work/<filename> and the AI can load with pd.read_csv(loadPath) (cwd is usually work).
 * Requires JUPYTER_API_URL and JUPYTER_TOKEN (or DOCUMENT_URL/DOCUMENT_TOKEN) in env.
 */

import { NextRequest, NextResponse } from "next/server";

export const maxDuration = 60;

function getJupyterConfig(): { baseUrl: string; token: string } | null {
  const baseUrl =
    process.env.JUPYTER_API_URL ??
    process.env.DOCUMENT_URL?.replace(/\/$/, "") ??
    "http://localhost:8888";
  const token =
    process.env.JUPYTER_TOKEN ??
    process.env.DOCUMENT_TOKEN ??
    "dataviz-mcp-token";
  if (!baseUrl || !token) return null;
  return { baseUrl, token };
}

export async function POST(request: NextRequest) {
  const config = getJupyterConfig();
  if (!config) {
    return NextResponse.json(
      { error: "Jupyter not configured (set JUPYTER_API_URL and JUPYTER_TOKEN)" },
      { status: 501 }
    );
  }

  let body: { content?: string; filename?: string };
  try {
    body = (await request.json()) as { content?: string; filename?: string };
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON body" },
      { status: 400 }
    );
  }

  const { content, filename } = body;
  if (typeof content !== "string" || !content) {
    return NextResponse.json(
      { error: "Missing or invalid 'content'" },
      { status: 400 }
    );
  }

  const safeName =
    filename && /^[a-zA-Z0-9_.-]+$/.test(filename)
      ? filename
      : "dataset.csv";
  // Upload to work/ so the file is where the AI and UI tip expect it; notebook cwd is usually work
  const path = `work/${safeName}`;
  const url = `${config.baseUrl}/api/contents/${path}?token=${encodeURIComponent(config.token)}`;

  // Jupyter Contents API: PUT with model { type, format, content }
  const model = {
    type: "file",
    format: "text",
    content,
    mimetype: "text/plain",
  };

  try {
    const res = await fetch(url, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(model),
      signal: AbortSignal.timeout(30_000),
    });

    if (!res.ok) {
      const text = await res.text();
      return NextResponse.json(
        { error: `Jupyter upload failed: ${res.status}`, detail: text.slice(0, 200) },
        { status: 502 }
      );
    }

    const treeUrl = `${config.baseUrl}/lab/tree/${path}`;
    // loadPath: use in notebook pd.read_csv(loadPath) since cwd is usually work
    const loadPath = safeName;
    return NextResponse.json({ path, treeUrl, loadPath });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return NextResponse.json(
      { error: "Failed to upload to Jupyter", detail: message },
      { status: 502 }
    );
  }
}
