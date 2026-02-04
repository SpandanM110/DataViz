# MCP Guide for DataViz Storyteller

## What was tested

- **Home page** (`/`): Loads correctly with "tambo analytics template", Setup Checklist (Tambo initialized), and "Go to Chat →" / "View Docs" links.
- **Chat page** (`/chat`): Navigates correctly. The app uses **client-side MCP**: servers are configured in the MCP modal (toolbar in chat), stored in `localStorage`, and passed to `TamboProvider` via `useMcpServers()`.

## Important: client-side MCP

MCP servers you add in the modal are connected **from the browser**. So:

- The **server URL must be reachable by the user’s browser** (e.g. a public HTTPS URL or `http://localhost:PORT` when you run the app locally).
- No Cursor/IDE-only MCPs: the browser cannot talk to Cursor’s MCP. Use **HTTP (or SSE)** MCP servers that expose a URL.

---

## Which MCPs to add (and how they work)

### 1. **Prompts** (`/` in the message input)

- **What:** MCP server exposes **prompts** (templates). User types `/` and picks one; the prompt text is inserted (or submitted).
- **Why for this app:** Shortcuts for data workflows, e.g. “Summarize dataset”, “Plot by column”, “Run SQL on attached data”.
- **How:** Add an MCP server that implements [MCP Prompts](https://spec.modelcontextprotocol.io/specification/2024-11-05/features/prompts/). Your app already merges MCP prompts with local ones and shows them in the `/` picker.

**Example:** A small HTTP MCP server that lists prompts like `Summarize dataset` and `Plot time series`; when the user picks one, that text is inserted into the chat.

---

### 2. **Resources** (`@` in the message input)

- **What:** MCP server exposes **resources** (e.g. URIs to files, datasets, or docs). User types `@` and attaches a resource; the model can use it in the turn.
- **Why for this app:** Reference external datasets, saved charts, or docs without pasting large payloads. Pairs well with built-in tools like `getDatasetByUrl` and your data tools.
- **How:** Add an MCP server that implements [MCP Resources](https://spec.modelcontextprotocol.io/specification/2024-11-05/features/resources/). Your app already merges MCP resources with local ones and shows them in the `@` picker.

**Example:** An MCP server that exposes resources such as `dataset://sales-2024.csv` or `doc://data-dictionary`; the AI can then use `getDatasetByUrl` or similar when the user attaches one.

---

### 3. **Tools** (AI-callable functions)

- **What:** MCP server exposes **tools**. The model can call them during the conversation (e.g. query a DB, call an API).
- **Why for this app:** You already have built-in data tools (summarize, filter, SQL, charts, `getUploadedDataset`, `getDatasetByUrl`). Extra MCP tools can add: live DB access, external APIs, or custom analytics.
- **How:** Add an MCP server that implements [MCP Tools](https://spec.modelcontextprotocol.io/specification/2024-11-05/features/tools/). Tambo will register them alongside your app tools.

**Example:** An MCP server that exposes tools like `query_warehouse(sql)` or `fetch_api(endpoint)`. The AI can choose to call them when the user asks for data from the warehouse or an API.

---

### 4. **Elicitations** (forms mid-conversation)

- **What:** A tool can request an **elicitation** (e.g. “Which column should I plot?”). The app shows a small form; the user’s answer is sent back and the tool continues.
- **Why for this app:** Lets the AI ask for clarification (column name, date range, chart type) instead of guessing.
- **How:** No separate “MCP” to add; it’s a feature of any MCP **tool** that returns an elicitation request. Your app already supports Tambo elicitations.

---

### 5. **Sampling** (server-side LLM)

- **What:** The MCP server can run its own LLM call (e.g. for heavy reasoning or private data) and return a result. Tambo can create a sub-thread for that.
- **Why for this app:** Offload specialized or sensitive work to a server that has its own model and data.
- **How:** Add an MCP server that implements [MCP Sampling](https://spec.modelcontextprotocol.io/specification/2024-11-05/features/sampling/). Less critical for a first version if your main model already runs locally or via Tambo Cloud.

---

## How to add an MCP server in the app

1. In chat, open the **MCP config** (toolbar button in the message area).
2. Enter the **Server URL** (must be reachable from the browser, e.g. `https://your-mcp.example.com` or `http://localhost:3002`).
3. Optionally set **Server Name** and **Transport** (HTTP or SSE).
4. Click **Add Server**. The list is saved to `localStorage` and passed to `TamboProvider`; the UI already uses `useMcpServers()` so no code change is needed.

---

## Practical suggestions for your stack

| Goal                         | MCP type   | What to run / add                                                                 |
|-----------------------------|------------|------------------------------------------------------------------------------------|
| Quick data prompts          | Prompts    | Small HTTP MCP server that lists prompts (e.g. “Summarize”, “Plot by column”).     |
| Reference external datasets | Resources  | MCP server that exposes resource URIs (files, URLs); use with `getDatasetByUrl`.  |
| Query a real DB or API      | Tools      | MCP server that exposes tools like `query_db`, `call_api` (must be HTTP/SSE).       |
| Local dev only              | Any        | Run the MCP server on localhost and add `http://localhost:PORT` in the modal.     |

If you don’t have an MCP server yet, you can start with a single HTTP MCP that implements **Prompts** (e.g. with [@modelcontextprotocol/sdk](https://github.com/modelcontextprotocol/sdk)) and deploy it somewhere your browser can reach (or localhost for dev). Then add **Resources** or **Tools** as needed.
