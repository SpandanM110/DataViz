"use client";

import { getUploadedDatasetContent } from "@/lib/dataset-upload-store";
import type { RunCodeResult } from "@/lib/run-code-store";
import { runResultKey } from "@/lib/run-code-store";
import { cn } from "@/lib/utils";
import { Loader2, Play } from "lucide-react";
import * as React from "react";
import hljs from "highlight.js";
import "highlight.js/styles/github.css";

export interface RunnableCodeBlockProps {
  code: string;
  language: string;
  messageId: string;
  blockIndex: number;
  result: RunCodeResult | undefined;
  onResult: (key: string, result: RunCodeResult | undefined) => void;
}

export function RunnableCodeBlock({
  code,
  language,
  messageId,
  blockIndex,
  result,
  onResult,
}: RunnableCodeBlockProps) {
  const key = runResultKey(messageId, blockIndex);
  const [running, setRunning] = React.useState(false);

  const run = React.useCallback(async () => {
    setRunning(true);
    onResult(key, { stdout: "", stderr: "", running: true });

    const dataset = getUploadedDatasetContent();
    const datasetCsv =
      dataset?.format === "csv" ? dataset.content : undefined;
    const datasetFilename = dataset?.filename;

    try {
      const res = await fetch("/api/run-code", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code, datasetCsv, datasetFilename }),
      });
      const text = await res.text();
      let data: { stdout?: string; stderr?: string; error?: string; images?: { filename: string; base64: string }[] };
      try {
        data = text ? JSON.parse(text) : {};
      } catch {
        onResult(key, {
          stdout: "",
          stderr: "",
          error: "Invalid response from server. If the run took a long time (e.g. first-time install), try again.",
        });
        return;
      }

      if (!res.ok) {
        onResult(key, {
          stdout: data.stdout ?? "",
          stderr: data.stderr ?? "",
          error: data.error ?? "Request failed",
        });
        return;
      }

      onResult(key, {
        stdout: data.stdout ?? "",
        stderr: data.stderr ?? "",
        error: data.error,
        images: data.images,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : "Run failed";
      onResult(key, {
        stdout: "",
        stderr: "",
        error: message,
      });
    } finally {
      setRunning(false);
    }
  }, [code, key, onResult]);

  const highlighted = React.useMemo(() => {
    try {
      const lang = language || "python";
      return hljs.highlight(code, { language: lang }).value;
    } catch {
      return code;
    }
  }, [code, language]);

  const isLoading = running || result?.running;

  return (
    <div className="rounded-lg border border-border bg-muted/30 overflow-hidden my-3">
      <div className="flex items-center justify-between gap-2 px-3 py-2 bg-muted/50 border-b border-border">
        <span className="text-xs font-medium text-muted-foreground lowercase">
          {language || "python"}
        </span>
        <button
          type="button"
          onClick={run}
          disabled={isLoading}
          className={cn(
            "inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium transition-colors",
            "bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-50 disabled:pointer-events-none",
          )}
        >
          {isLoading ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden />
          ) : (
            <Play className="w-3.5 h-3.5" aria-hidden />
          )}
          Run
        </button>
      </div>
      <pre className="p-3 overflow-x-auto text-sm">
        <code
          className="hljs"
          dangerouslySetInnerHTML={{ __html: highlighted }}
        />
      </pre>

      {result && !result.running && (result.stdout || result.stderr || result.error || (result.images?.length ?? 0) > 0) && (
        <div className="border-t border-border bg-background">
          <div className="px-3 py-2 text-xs font-medium text-muted-foreground border-b border-border/50">
            Output
          </div>
          <div className="p-3 space-y-2 text-sm">
            {result.error && (
              <pre className="text-red-600 dark:text-red-400 whitespace-pre-wrap break-words font-mono text-xs">
                {result.error}
              </pre>
            )}
            {result.stderr && (
              <pre className="text-amber-600 dark:text-amber-400 whitespace-pre-wrap break-words font-mono text-xs">
                {result.stderr}
              </pre>
            )}
            {result.stdout && (
              <pre className="whitespace-pre-wrap break-words font-mono text-xs text-foreground">
                {result.stdout}
              </pre>
            )}
            {result.images?.map((img) => {
              const ext = img.filename.split(".").pop()?.toLowerCase();
              const mime =
                ext === "svg"
                  ? "image/svg+xml"
                  : ext === "jpg" || ext === "jpeg"
                    ? "image/jpeg"
                    : "image/png";
              return (
                <div key={img.filename} className="mt-2">
                  {/* eslint-disable-next-line @next/next/no-img-element -- base64 data URL from run-code API */}
                  <img
                    src={`data:${mime};base64,${img.base64}`}
                    alt={img.filename}
                    className="max-w-full h-auto rounded border border-border"
                  />
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
