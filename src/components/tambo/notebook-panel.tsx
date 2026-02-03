"use client";

import {
  Message,
  MessageContent,
  MessageImages,
  MessageRenderedComponentArea,
  ReasoningInfo,
  ToolcallInfo,
} from "@/components/tambo/message";
import { NotebookMessageContent } from "@/components/tambo/notebook-message-content";
import { cn } from "@/lib/utils";
import type { RunCodeResult } from "@/lib/run-code-store";
import type { TamboThreadMessage } from "@tambo-ai/react";
import { useTambo } from "@tambo-ai/react";
import { FileCode2 } from "lucide-react";
import * as React from "react";

/**
 * Notebook-style panel that shows the current thread as cells:
 * - User messages → input/prompt cells
 * - Assistant messages → output cells (markdown + runnable code blocks + rendered components)
 */
export function NotebookPanel({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  const { thread, isIdle } = useTambo();
  const isGenerating = !isIdle;

  const [runResults, setRunResults] = React.useState<Record<string, RunCodeResult>>({});
  const getRunResult = React.useCallback(
    (key: string) => runResults[key],
    [runResults],
  );
  const setRunResult = React.useCallback((key: string, result: RunCodeResult | undefined) => {
    setRunResults((prev) => {
      const next = { ...prev };
      if (result === undefined) delete next[key];
      else next[key] = result;
      return next;
    });
  }, []);

  // eslint-disable-next-line react-hooks/preserve-manual-memoization -- thread?.messages is intentional
  const cells = React.useMemo(() => {
    if (!thread?.messages) return [];
    return thread.messages.filter(
      (m: TamboThreadMessage) =>
        m.role !== "system" &&
        m.role !== "tool" &&
        !m.parentMessageId,
    ) as TamboThreadMessage[];
  }, [thread?.messages]);

  return (
    <div
      className={cn(
        "flex flex-col h-full bg-background border-l border-border/60",
        className,
      )}
      data-slot="notebook-panel"
      {...props}
    >
      {/* Notebook header */}
      <div className="flex items-center gap-2 px-4 py-3 border-b border-border/60 bg-muted/30 shrink-0">
        <FileCode2 className="w-5 h-5 text-muted-foreground" aria-hidden />
        <span className="font-medium text-sm text-foreground">
          Notebook
        </span>
        {thread?.id && (
          <span className="text-xs text-muted-foreground truncate ml-auto max-w-[12rem]" title={thread.id}>
            {thread.id.slice(0, 8)}…
          </span>
        )}
      </div>

      {/* Cells list */}
      <div className="flex-1 overflow-auto min-h-0">
        {cells.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full min-h-[200px] text-center px-6">
            <p className="text-sm text-muted-foreground">
              Send a message to see notebook cells here.
            </p>
            <p className="text-xs text-muted-foreground/80 mt-1">
              Each prompt and response appears as a cell for a clear, linear workflow.
            </p>
          </div>
        ) : (
          <div className="py-4 px-2 space-y-1">
            {cells.map((message, index) => (
              <NotebookCell
                key={
                  message.id ??
                  `${message.role}-${message.createdAt ?? index}-${String(message.content ?? "").slice(0, 20)}`
                }
                message={message}
                cellIndex={index + 1}
                isLast={index === cells.length - 1}
                isGenerating={isGenerating}
                getRunResult={getRunResult}
                setRunResult={setRunResult}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

NotebookPanel.displayName = "NotebookPanel";

interface NotebookCellProps {
  message: TamboThreadMessage;
  cellIndex: number;
  isLast: boolean;
  isGenerating: boolean;
  getRunResult: (key: string) => RunCodeResult | undefined;
  setRunResult: (key: string, result: RunCodeResult | undefined) => void;
}

function NotebookCell({
  message,
  cellIndex,
  isLast,
  isGenerating,
  getRunResult,
  setRunResult,
}: NotebookCellProps) {
  const isUser = message.role === "user";
  const isAssistant = message.role === "assistant";

  return (
    <div
      className={cn(
        "rounded-lg border border-border/50 overflow-hidden transition-colors",
        isUser && "bg-muted/20 border-l-4 border-l-emerald-500/60",
        isAssistant && "bg-background border-l-4 border-l-blue-500/60",
      )}
      data-cell-index={cellIndex}
      data-cell-role={message.role}
    >
      {/* Cell header: [index] In | Out */}
      <div
        className={cn(
          "flex items-center gap-2 px-3 py-1.5 text-xs font-medium shrink-0",
          isUser && "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400",
          isAssistant && "bg-blue-500/10 text-blue-700 dark:text-blue-400",
        )}
      >
        <span className="tabular-nums text-muted-foreground">[{cellIndex}]</span>
        <span>{isUser ? "In" : "Out"}</span>
      </div>

      {/* Cell body */}
      <div className="px-3 pb-3 pt-1">
        <Message
          role={isUser ? "user" : "assistant"}
          message={message}
          variant="default"
          isLoading={isGenerating && isLast}
          className="flex w-full justify-start"
        >
          <div className="flex flex-col w-full gap-1">
            <ReasoningInfo />
            <MessageImages />
            {isAssistant ? (
              <NotebookMessageContent
                message={message}
                getRunResult={getRunResult}
                setRunResult={setRunResult}
                className="text-foreground font-sans text-sm"
              />
            ) : (
              <MessageContent
                className={cn(
                  "text-foreground font-sans text-sm font-mono bg-muted/30 rounded px-2 py-1.5 border border-border/50",
                )}
              />
            )}
            <ToolcallInfo />
            <MessageRenderedComponentArea className="w-full" />
          </div>
        </Message>
      </div>
    </div>
  );
}
