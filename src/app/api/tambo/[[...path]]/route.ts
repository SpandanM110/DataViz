/**
 * Tambo proxy: try local backend (Qwen 7B) first, then fall back to Tambo Cloud.
 * Flow: App → this proxy → [1] Local Tambo API (→ Qwen 7B) → if fail → [2] Tambo Cloud
 */

const TAMBO_CLOUD_URL = "https://api.tambo.co";

/** Allow long-running LLM streams (5 min). */
export const maxDuration = 300;

/** Local Tambo API (uses Qwen 7B). Tried first; on failure we use Tambo Cloud. */
function getLocalUrl(): string | undefined {
  return process.env.TAMBO_LOCAL_URL ?? process.env.NEXT_PUBLIC_TAMBO_URL;
}

/** Fetch timeout for proxy (5 min) so streaming responses don't hit default timeouts. */
const PROXY_FETCH_TIMEOUT_MS = 300_000;

async function forward(
  baseUrl: string,
  path: string,
  request: Request
): Promise<Response> {
  const url = `${baseUrl.replace(/\/$/, "")}/${path}`;
  const headers = new Headers(request.headers);
  headers.set("host", new URL(baseUrl).host);
  const hasBody = request.method !== "GET" && request.method !== "HEAD";
  const res = await fetch(url, {
    method: request.method,
    headers,
    ...(hasBody && { body: request.body }),
    signal: AbortSignal.timeout(PROXY_FETCH_TIMEOUT_MS),
  });
  return res;
}

export async function GET(
  request: Request,
  { params }: { params: Promise<{ path?: string[] }> }
) {
  const path = (await params).path?.join("/") ?? "";
  const local = getLocalUrl();
  if (local) {
    try {
      const res = await forward(local, path, request);
      if (res.ok) return res;
    } catch {
      // fall through to Cloud
    }
  }
  return forward(TAMBO_CLOUD_URL, path, request);
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ path?: string[] }> }
) {
  const path = (await params).path?.join("/") ?? "";
  const local = getLocalUrl();
  if (local) {
    try {
      const res = await forward(local, path, request);
      if (res.ok) return res;
    } catch {
      // fall through to Cloud
    }
  }
  return forward(TAMBO_CLOUD_URL, path, request);
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ path?: string[] }> }
) {
  const path = (await params).path?.join("/") ?? "";
  const local = getLocalUrl();
  if (local) {
    try {
      const res = await forward(local, path, request);
      if (res.ok) return res;
    } catch {
      // fall through to Cloud
    }
  }
  return forward(TAMBO_CLOUD_URL, path, request);
}

export async function PUT(
  request: Request,
  { params }: { params: Promise<{ path?: string[] }> }
) {
  const path = (await params).path?.join("/") ?? "";
  const local = getLocalUrl();
  if (local) {
    try {
      const res = await forward(local, path, request);
      if (res.ok) return res;
    } catch {
      // fall through to Cloud
    }
  }
  return forward(TAMBO_CLOUD_URL, path, request);
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ path?: string[] }> }
) {
  const path = (await params).path?.join("/") ?? "";
  const local = getLocalUrl();
  if (local) {
    try {
      const res = await forward(local, path, request);
      if (res.ok) return res;
    } catch {
      // fall through to Cloud
    }
  }
  return forward(TAMBO_CLOUD_URL, path, request);
}
