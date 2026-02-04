# DataViz Storyteller — Generative UI Analytics

A conversational data analysis application. Upload datasets, ask questions in natural language, and get summaries, visualizations, SQL, and analysis directions aligned with **Machine Learning**, **Data Analytics**, and **Data Visualization** best practices.

## Features

- **Analysis directions and runnable code for any dataset**: Built-in prompts (type `/` in chat) guide you through the end-to-end workflow: data quality, EDA, descriptive/diagnostic/predictive/prescriptive analytics, and visualization. For each suggested method, the app asks the AI to provide **runnable Python or SQL code** (in fenced code blocks) so you can execute it in the notebook with the **Run** button; the dataset is available as `df`. The app extends to diverse use cases and scenarios.
- Generate graphs and data summaries inside the chat (bar, line, scatter, box, heatmap, etc.)
- **Notebook panel**: prompts and responses appear as linear cells (In/Out) for a clear, learning-friendly workflow
- Edit and explore data with natural language: filter, group, run SQL, summarize, plot
- **Concept reference**: See [docs/CONCEPTS_ML_DA_DV.md](docs/CONCEPTS_ML_DA_DV.md) for a structured guide to ML, DA, and DV concepts that the app uses to steer analysis

## Demo

<video src="./2025-08-30-tambo-analytics.mp4" controls width="720"></video>

## Get Started

1. Clone the repo: `git clone https://github.com/SpandanM110/DataViz.git` and `cd DataViz`

3. `npm install`

4. `npx tambo init`
   - or rename `example.env.local` to `.env.local` and set:

     ```env
     NEXT_PUBLIC_TAMBO_API_KEY=your-api-key
     ```

5. Run `npm run dev` and go to `localhost:3000` to use the app!

**Local LLM:** Set `NEXT_PUBLIC_TAMBO_URL` (or `TAMBO_LOCAL_URL`) in `.env.local` to your Tambo API URL (e.g. for Qwen). The app proxy will try that first, then fall back to Tambo Cloud.

**Notebook code execution:** Code blocks in the notebook panel have a **Run** button. The server runs Python in a project venv (`run-code-venv`); missing packages (matplotlib, pandas, numpy, scikit-learn, etc.) are auto-installed on first use. Upload a CSV and ask to summarize or plot—the dataset is sent with your message so the model can analyze it.

## Roadmap

- Test with SQL mcp servers
- Add a Component for executing SQL
- Add a component for executing Python Transformations

## App structure at a glance

- **Next.js app**: Pages under `src/app/`.
  - `src/app/page.tsx`: landing page.
  - `src/app/chat/page.tsx`: main chat interface.

- **Component registration and chat wiring**: See `src/lib/tambo.ts` and `src/app/chat/page.tsx`.

- **Concepts and workflow**: `docs/CONCEPTS_ML_DA_DV.md` — ML, DA, DV concept guide; built-in prompts in chat align with this workflow so any dataset gets structured analysis directions.
- **DataViz extensions**:
  - `src/hooks/` — custom hooks for dataset/thread state.
  - `src/utils/data.ts` — data parsing and column-type helpers.
  - `mcp-servers/` — custom MCP server implementations (dataset, stats, ML).
  - `ml-models/` — ML integration helpers and types.

- **Generatable components (created by chat)**: Components the AI can instantiate in the thread, e.g. `src/components/tambo/graph.tsx`, registered in `src/lib/tambo.ts`.

- **Notebook panel**: The right-hand panel shows the current thread as notebook-style cells (`src/components/tambo/notebook-panel.tsx`). Each user message appears as an "In" cell and each assistant message as an "Out" cell, with markdown and rendered components (e.g. DataSummaryCard, Graph) for a linear, professional workflow.
- **Optional canvas**: Canvas state and UI remain in `src/lib/canvas-storage.ts` and `src/components/ui/components-canvas.tsx` if you want to re-enable a drag-and-drop canvas alongside the notebook.

For more detailed documentation, visit [Tambo's official docs](https://tambo.co/docs).

## How it works

Register components the AI can render, with schemas for safe props:

```tsx
// src/lib/tambo.ts (excerpt)
import { Graph, graphSchema } from "@/components/tambo/graph";
import { DataCard, dataCardSchema } from "@/components/ui/card-data";
import type { TamboComponent } from "@tambo-ai/react";

export const components: TamboComponent[] = [
  {
    name: "Graph",
    description: "Render charts (bar/line/pie)",
    component: Graph,
    propsSchema: graphSchema,
  },
  {
    name: "DataCards",
    description: "Selectable list of info",
    component: DataCard,
    propsSchema: dataCardSchema,
  },
];
```

Wire the chat and the notebook panel:

```tsx
// src/app/chat/page.tsx (excerpt)
"use client";
import { TamboProvider } from "@tambo-ai/react";
import { MessageThreadFull } from "@/components/tambo/message-thread-full";
import { NotebookPanel } from "@/components/tambo/notebook-panel";
import { components, tools } from "@/lib/tambo";
import { useMcpServers } from "@/components/tambo/mcp-config-modal";
import { TamboMcpProvider } from "@tambo-ai/react/mcp";

export default function Chat() {
  const mcpServers = useMcpServers();
  return (
    <TamboProvider
      apiKey={process.env.NEXT_PUBLIC_TAMBO_API_KEY!}
      components={components}
      tools={tools}
    >
      <TamboMcpProvider mcpServers={mcpServers}>
        <div className="flex h-full">
          <MessageThreadFull />
          <div className="hidden md:block w-[55%] flex flex-col">
            <NotebookPanel className="h-full" />
          </div>
        </div>
      </TamboMcpProvider>
    </TamboProvider>
  );
}
```

## Customizing

### Change what components the AI can control

You can see how the `Graph` component is registered with tambo in `src/lib/tambo.ts`:

```tsx
const components: TamboComponent[] = [
  {
    name: "Graph",
    description:
      "A component that renders various types of charts (bar, line, pie) using Recharts. Supports customizable data visualization with labels, datasets, and styling options.",
    component: Graph,
    propsSchema: graphSchema, // zod schema for the component props
  },
  // Add more components
];
```

You can find more information about the options [here](https://tambo.co/docs/concepts/registering-components)

P.S. We use Tambo under the hood to manage chat state, which components the AI can render, and which components the AI can interact with. Tambo is 100% open source — see the repository at [tambo-ai/tambo](https://github.com/tambo-ai/tambo).
