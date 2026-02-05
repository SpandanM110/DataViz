/**
 * Ensure the default Jupyter notebook exists at work/notebook.ipynb.
 * GET: Check and create work/notebook.ipynb if missing (empty nbformat v4 notebook).
 * Used so the MCP server has a target notebook; user still must open it in JupyterLab and start a kernel.
 * Requires JUPYTER_API_URL and JUPYTER_TOKEN (or DOCUMENT_URL/DOCUMENT_TOKEN) in env.
 */

import { NextResponse } from "next/server";

const NOTEBOOK_PATH = "work/notebook.ipynb";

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

const EMPTY_NOTEBOOK = {
  type: "notebook" as const,
  format: "json" as const,
  content: {
    metadata: {},
    nbformat: 4,
    nbformat_minor: 0,
    cells: [],
  },
};

export async function GET() {
  const config = getJupyterConfig();
  if (!config) {
    return NextResponse.json(
      { error: "Jupyter not configured", created: false },
      { status: 501 }
    );
  }

  const getUrl = `${config.baseUrl}/api/contents/${NOTEBOOK_PATH}?token=${encodeURIComponent(config.token)}`;
  try {
    const getRes = await fetch(getUrl, {
      method: "GET",
      signal: AbortSignal.timeout(10_000),
    });
    if (getRes.ok) {
      return NextResponse.json({ path: NOTEBOOK_PATH, created: false });
    }
    if (getRes.status !== 404) {
      const text = await getRes.text();
      return NextResponse.json(
        { error: `Jupyter check failed: ${getRes.status}`, detail: text.slice(0, 200), created: false },
        { status: 502 }
      );
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return NextResponse.json(
      { error: "Failed to check Jupyter notebook", detail: message, created: false },
      { status: 502 }
    );
  }

  const putUrl = `${config.baseUrl}/api/contents/${NOTEBOOK_PATH}?token=${encodeURIComponent(config.token)}`;
  try {
    const putRes = await fetch(putUrl, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(EMPTY_NOTEBOOK),
      signal: AbortSignal.timeout(15_000),
    });
    if (!putRes.ok) {
      const text = await putRes.text();
      return NextResponse.json(
        { error: `Jupyter create failed: ${putRes.status}`, detail: text.slice(0, 200), created: false },
        { status: 502 }
      );
    }
    return NextResponse.json({ path: NOTEBOOK_PATH, created: true });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return NextResponse.json(
      { error: "Failed to create Jupyter notebook", detail: message, created: false },
      { status: 502 }
    );
  }
}
