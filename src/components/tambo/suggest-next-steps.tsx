"use client";

import { cn } from "@/lib/utils";
import { useTamboThreadInput } from "@tambo-ai/react";
import { ChevronRight } from "lucide-react";
import * as React from "react";
import { z } from "zod";

export const suggestNextStepsSchema = z.object({
  steps: z
    .array(
      z.object({
        label: z.string().describe("Short label for the step (e.g. 'Check missing values')"),
        prompt: z.string().describe("The exact prompt to send when the user clicks this step"),
      })
    )
    .min(1)
    .max(5)
    .describe("2-4 suggested next steps as clickable prompts"),
  title: z.string().optional().describe("Optional section title, e.g. 'Suggested next steps'"),
});

export type SuggestNextStepsProps = z.infer<typeof suggestNextStepsSchema>;

/**
 * Renders 2–4 clickable suggestion buttons. When clicked, inserts the prompt into the input and submits.
 * Use after a summary or chart to suggest concrete follow-ups (e.g. "Plot distribution of Price", "Group by StrategyName").
 */
export const SuggestNextSteps = React.forwardRef<HTMLDivElement, SuggestNextStepsProps>(
  ({ steps, title = "Suggested next steps" }, ref) => {
    const { setValue, submit } = useTamboThreadInput();
    const [submittingId, setSubmittingId] = React.useState<string | null>(null);

    const safeSteps = React.useMemo(
      () => (Array.isArray(steps) ? steps : []),
      [steps],
    );

    const handleClick = React.useCallback(
      (prompt: string, label: string) => {
        setSubmittingId(label);
        setValue(prompt);
        submit({ streamResponse: true })
          .catch(() => setSubmittingId(null))
          .finally(() => setSubmittingId(null));
      },
      [setValue, submit],
    );

    if (safeSteps.length === 0) return null;

    return (
      <div
        ref={ref}
        className={cn(
          "rounded-xl border border-border bg-muted/30 p-4",
          "flex flex-col gap-3",
        )}
        data-slot="suggest-next-steps"
      >
        {title && (
          <p className="text-sm font-medium text-muted-foreground">{title}</p>
        )}
        <ul className="flex flex-wrap gap-2 list-none p-0 m-0">
          {safeSteps.map((step, index) => (
            <li key={`${index}-${step.prompt ?? step.label ?? ""}`}>
              <button
                type="button"
                onClick={() => handleClick(step.prompt, step.label)}
                disabled={submittingId !== null}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-lg border border-border bg-background px-3 py-2 text-sm",
                  "hover:bg-accent hover:text-accent-foreground hover:border-accent",
                  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
                  "transition-colors disabled:opacity-50 disabled:pointer-events-none",
                )}
              >
                <span>{step.label}</span>
                <ChevronRight className="h-3.5 w-3.5 shrink-0 opacity-70" />
              </button>
            </li>
          ))}
        </ul>
      </div>
    );
  },
);
SuggestNextSteps.displayName = "SuggestNextSteps";
