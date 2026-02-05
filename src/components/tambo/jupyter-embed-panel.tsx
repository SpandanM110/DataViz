"use client";

import { cn } from "@/lib/utils";
import { ExternalLink, BookOpen } from "lucide-react";
import * as React from "react";

const DEFAULT_JUPYTER_LAB_URL =
  process.env.NEXT_PUBLIC_JUPYTER_LAB_URL ||
  "http://localhost:8888/lab?token=dataviz-mcp-token";

/**
 * Right-hand panel that embeds the real JupyterLab notebook.
 * Replaces the in-app notebook (NotebookPanel) when Jupyter is used:
 * chat drives the notebook via MCP, this iframe shows the live notebook.
 * On load, ensures work/notebook.ipynb exists so the MCP server has a target.
 */
export function JupyterEmbedPanel({
  className,
  jupyterLabUrl = DEFAULT_JUPYTER_LAB_URL,
  ...props
}: React.HTMLAttributes<HTMLDivElement> & {
  jupyterLabUrl?: string;
}) {
  const hasUrl = Boolean(jupyterLabUrl?.trim());

  React.useEffect(() => {
    if (!hasUrl) return;
    fetch("/api/ensure-jupyter-notebook", { method: "GET" }).catch(() => {
      // Ignore: Jupyter may be down; user will see refused to connect
    });
  }, [hasUrl]);

  return (
    <div
      className={cn(
        "flex flex-col h-full bg-background border-l border-border/60",
        className,
      )}
      data-slot="jupyter-embed-panel"
      {...props}
    >
      <div className="flex items-center gap-2 px-4 py-3 border-b border-border/60 bg-muted/30 shrink-0">
        <BookOpen className="w-5 h-5 text-muted-foreground" aria-hidden />
        <span className="font-medium text-sm text-foreground">
          Jupyter Notebook
        </span>
        {hasUrl && (
          <a
            href={jupyterLabUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="ml-auto flex items-center gap-1 text-xs text-primary hover:underline"
          >
            Open in new tab
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        )}
      </div>

      {hasUrl ? (
        <>
          <iframe
            src={jupyterLabUrl}
            title="Jupyter Notebook"
            className="flex-1 w-full min-h-0 border-0 bg-background"
            sandbox="allow-scripts allow-same-origin allow-forms allow-popups"
            allow="clipboard-read; clipboard-write"
          />
          <div className="shrink-0 px-4 py-2 text-xs text-muted-foreground border-t border-border/60 bg-muted/20 space-y-1">
            <p>
              <strong className="text-foreground">Tip:</strong> Upload your CSV in the Jupyter file browser (e.g. <strong>work</strong> folder), then in chat say the filename or use &quot;I uploaded a file in Jupyter (work folder)&quot;—the AI will add code to load and run there. Faster, no large payloads.
            </p>
            <p>
              <strong className="text-foreground">kernel_id / use_notebook error?</strong> Open <strong>work/notebook.ipynb</strong> in the panel above (or in a new tab), run any cell or choose <strong>Kernel → Start Kernel</strong>, then try your request again. The app creates the notebook file if it doesn&apos;t exist.
            </p>
            <p>
              <strong className="text-foreground">MCP &quot;Request timed out&quot;?</strong> Ensure JupyterLab and the Jupyter MCP server (<code className="bg-muted px-1 rounded">npm run jupyter-mcp</code>) are running; open the notebook and start a kernel, then try again.
            </p>
            <p>
              If you see &quot;refused to connect&quot;, start JupyterLab:{" "}
              <code className="bg-muted px-1 rounded">docker compose -f docker-compose.jupyter-mcp.yml up -d jupyterlab</code>
            </p>
          </div>
        </>
      ) : (
        <div className="flex-1 flex flex-col items-center justify-center min-h-[200px] text-center px-6 text-muted-foreground text-sm">
          <p>Set <code className="bg-muted px-1 rounded">NEXT_PUBLIC_JUPYTER_LAB_URL</code> in <code className="bg-muted px-1 rounded">.env.local</code> to embed Jupyter here.</p>
          <p className="mt-2 text-xs">e.g. <code className="bg-muted px-1 rounded">http://localhost:8888/lab?token=dataviz-mcp-token</code></p>
        </div>
      )}
    </div>
  );
}

JupyterEmbedPanel.displayName = "JupyterEmbedPanel";
