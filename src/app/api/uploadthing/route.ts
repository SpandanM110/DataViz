import { NextResponse } from "next/server";
import { createRouteHandler } from "uploadthing/next";
import { ourFileRouter } from "./core";

const token = process.env.UPLOADTHING_TOKEN;

/** Allow upload + callback to finish (UploadThing can be slow on first run). */
export const maxDuration = 60;

const handlers = createRouteHandler({
  router: ourFileRouter,
  config: token
    ? { token, logLevel: "Error" as const }
    : undefined,
});

export const GET = handlers.GET;

export async function POST(req: Request) {
  if (!token?.trim()) {
    return NextResponse.json(
      {
        error: "UploadThing is not configured",
        message:
          "Set UPLOADTHING_TOKEN in .env.local (get it from uploadthing.com dashboard, API Keys, V7 tab).",
      },
      { status: 503 },
    );
  }
  return handlers.POST(req);
}
