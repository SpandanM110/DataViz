"use client";

import { markdownComponents } from "@/components/tambo/markdown-components";
import { RunnableCodeBlock } from "@/components/tambo/runnable-code-block";
import { getSafeContent } from "@/lib/thread-hooks";
import type { RunCodeResult } from "@/lib/run-code-store";
import { cn } from "@/lib/utils";
import type { TamboThreadMessage } from "@tambo-ai/react";
import { Streamdown } from "streamdown";
import * as React from "react";

type Segment = { type: "text"; content: string } | { type: "code"; lang: string; code: string };

function parseContentWithCodeBlocks(content: string): Segment[] {
  const segments: Segment[] = [];
  const re = /```(\w*)\n([\s\S]*?)```/g;
  let lastEnd = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(content)) !== null) {
    if (m.index > lastEnd) {
      segments.push({ type: "text", content: content.slice(lastEnd, m.index) });
    }
    segments.push({
      type: "code",
      lang: (m[1] ?? "").trim().toLowerCase(),
      code: (m[2] ?? "").trimEnd(),
    });
    lastEnd = re.lastIndex;
  }
  if (lastEnd < content.length) {
    segments.push({ type: "text", content: content.slice(lastEnd) });
  }
  return segments;
}

export interface NotebookMessageContentProps {
  message: TamboThreadMessage;
  getRunResult: (key: string) => RunCodeResult | undefined;
  setRunResult: (key: string, result: RunCodeResult | undefined) => void;
  className?: string;
}

/**
 * Renders assistant message content with runnable code blocks.
 * Text segments are rendered as markdown; fenced code blocks get a Run button and output area.
 */
export function NotebookMessageContent({
  message,
  getRunResult,
  setRunResult,
  className,
}: NotebookMessageContentProps) {
  const rawContent = message.content;
  const contentForParse = React.useMemo(() => {
    if (typeof rawContent === "string") return rawContent;
    const safe = getSafeContent(rawContent as TamboThreadMessage["content"]);
    return typeof safe === "string" ? safe : "";
  }, [rawContent]);

  const segments = React.useMemo(
    () => parseContentWithCodeBlocks(contentForParse),
    [contentForParse],
  );

  const messageId = message.id ?? "";

  if (segments.length === 0 && !contentForParse.trim()) {
    const safe = typeof rawContent === "string"
      ? rawContent
      : getSafeContent(rawContent as TamboThreadMessage["content"]);
    if (typeof safe !== "string" && React.isValidElement(safe)) {
      return <div className={cn(className)}>{safe}</div>;
    }
    return null;
  }

  let codeBlockIndex = 0;

  return (
    <div
      className={cn(
        "text-foreground font-sans text-sm break-words [&_p]:py-0.5 [&_li]:list-item",
        className,
      )}
      data-slot="notebook-message-content"
    >
      {segments.map((seg, i) => {
        if (seg.type === "text") {
          if (!seg.content.trim()) return <React.Fragment key={i} />;
          return (
            <div key={i} className="notebook-markdown">
              <Streamdown components={markdownComponents}>
                {seg.content}
              </Streamdown>
            </div>
          );
        }
        const idx = codeBlockIndex++;
        const runnable = (
          <RunnableCodeBlock
            key={i}
            code={seg.code}
            language={seg.lang || "python"}
            messageId={messageId}
            blockIndex={idx}
            result={getRunResult(`${messageId}-${idx}`)}
            onResult={setRunResult}
          />
        );
        return runnable;
      })}
    </div>
  );
}
