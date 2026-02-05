# DataViz Storyteller — Generative UI Analytics

A conversational data analysis application. Upload datasets, ask questions in natural language, and get summaries, visualizations, SQL, and analysis directions aligned with **Machine Learning**, **Data Analytics**, and **Data Visualization** best practices.

## Documentation

**Full documentation** is in the **`docs/`** folder, built with [Astro](https://astro.build) and [Starlight](https://starlight.astro.build). It covers setup, Jupyter & MCP, sample prompts, concepts, app structure, and customization.

- **Run the docs locally:** `cd docs && npm install && npm run dev` (then open the URL shown, e.g. `http://localhost:4321`).
- **Build for production:** `cd docs && npm run build && npm run preview`.
- **Deploy on Vercel:** See [Deploy docs on Vercel](#deploy-docs-on-vercel) below.

### Deploy docs on Vercel

The Astro docs are static and deploy to Vercel with zero config. Use a **separate Vercel project** for the docs (so the main app and docs can have different URLs).

1. Push your repo to GitHub (or GitLab/Bitbucket).
2. In [Vercel](https://vercel.com/new), click **Add New** → **Project** and import the same repository.
3. In **Configure Project**, set **Root Directory** to the `docs` folder:
   - If this repo is **dataviz-storyteller** (or DataViz), set Root Directory to **`docs`**.
   - If the repo root is the parent of **dataviz-storyteller**, set it to **`dataviz-storyteller/docs`**.
4. Leave **Framework Preset** as **Astro** (or let Vercel auto-detect). Build and Output are set in `docs/vercel.json`.
5. Deploy. Your docs will be available at a URL like `https://your-docs-project.vercel.app`.

**CLI:** From the repo root, deploy only the docs with:
`cd docs && npx vercel` (or `vercel --cwd docs`). When prompted, set the project root to the current directory.

---

## Features

- **Analysis directions and runnable code for any dataset**: Built-in prompts (type `/` in chat) guide you through the end-to-end workflow: data quality, EDA, descriptive/diagnostic/predictive/prescriptive analytics, and visualization. For each suggested method, the app asks the AI to provide **runnable Python or SQL code** (in fenced code blocks) so you can execute it in the notebook with the **Run** button; the dataset is available as `df`.
- Generate graphs and data summaries inside the chat (bar, line, scatter, box, heatmap, etc.)
- **Notebook panel**: prompts and responses appear as linear cells (In/Out), or embed the real Jupyter notebook in the right panel when `NEXT_PUBLIC_JUPYTER_LAB_URL` is set.
- Edit and explore data with natural language: filter, group, run SQL, summarize, plot.
- **Concepts**: The app steers analysis using ML, DA, and DV concepts (supervised/unsupervised learning, descriptive/diagnostic/predictive analytics, visualization principles).

## Demo
![alt text](image.png)


## Get started (quick)

1. Clone the repo and `cd` into the project, then `npm install`.
2. `npx tambo init` — or copy `example.env.local` to `.env.local` and set `NEXT_PUBLIC_TAMBO_API_KEY=your-api-key`.
3. Run `npm run dev` and open `http://localhost:3000`.

For detailed setup (env vars, local LLM, notebook execution, Jupyter & MCP), see the **documentation** in `docs/` (e.g. **Get started**, **Jupyter & MCP**).

---

## Jupyter and MCP (summary)

### Embed Jupyter in the app

Set `NEXT_PUBLIC_JUPYTER_LAB_URL` in `.env.local` (e.g. `http://localhost:8888/lab?token=dataviz-mcp-token`) to show the real Jupyter notebook in the right panel. When the Jupyter panel is shown and you have no MCP servers configured, the app **auto-adds** the Jupyter MCP server (`http://localhost:3002/mcp`). Run `npm run jupyter-mcp` (and ensure JupyterLab is running) so the MCP server is available. The script uses `**work/notebook.ipynb**` as the target notebook to match the app’s `/api/ensure-jupyter-notebook`.

**Jupyter-first (recommended):** Upload your dataset in the Jupyter file browser (e.g. the **work** folder) instead of attaching it in chat. Then in chat say the filename or use “I uploaded a file in Jupyter (work folder)”. The AI will add code to load from path (e.g. `pd.read_csv('work/trades.csv')`) and run analysis there.

**Attach in chat:** If you attach a dataset in chat and Jupyter is configured, the app uploads it to the Jupyter **work** folder via `POST /api/upload-to-jupyter` and tells the AI the path. Server uses `JUPYTER_API_URL` and `JUPYTER_TOKEN` (or `DOCUMENT_URL`/`DOCUMENT_TOKEN`) from env.

### Jupyter MCP setup (browser app)

The app uses **client-side MCP**: the browser must reach the MCP server over **HTTP**. Use `**work/notebook.ipynb**` as the notebook (the app creates it via `/api/ensure-jupyter-notebook`).

1. **Start JupyterLab** (Docker or host):
  ```bash
   docker compose -f docker-compose.jupyter-mcp.yml up -d jupyterlab
  ```
   Or: `jupyter lab --port 8888 --IdentityProvider.token dataviz-mcp-token --ip 0.0.0.0`
2. **Run Jupyter MCP with HTTP** (from project root):
  ```bash
   pip install jupyter-mcp-server
   npm run jupyter-mcp
  ```
   This starts the MCP server at **[http://localhost:3002](http://localhost:3002)**; endpoint **[http://localhost:3002/mcp](http://localhost:3002/mcp)**. The script uses `--document-id work/notebook.ipynb` by default.
3. **Add MCP in the app:** Chat → MCP config (toolbar) → add **[http://localhost:3002/mcp](http://localhost:3002/mcp)**. (Or leave empty when Jupyter panel is shown; the app pre-seeds this URL.)

**Cursor / Claude Desktop (stdio):** Use Docker to run the MCP server with env `DOCUMENT_URL`, `DOCUMENT_TOKEN`, `DOCUMENT_ID=work/notebook.ipynb`, `RUNTIME_URL`, `RUNTIME_TOKEN`. The DataViz app needs HTTP; Cursor/Desktop can use stdio.

### Jupyter MCP troubleshooting

- **kernel_id / use_notebook error:** The notebook has no running kernel. Open **work/notebook.ipynb** in the Jupyter panel, run any cell or **Kernel → Start Kernel**, then retry.
- **list_files max_depth:** The tool allows `max_depth` ≤ 3 only. Retry; the AI will use a smaller depth.
- **MCP timeout (-32001):** Ensure JupyterLab and `npm run jupyter-mcp` are running; open the notebook and start a kernel.
- **404 collaboration/session:** Tools like `insert_execute_code_cell` need JupyterLab with **jupyter-collaboration**. Use the project’s collaboration image: `docker compose -f docker-compose.jupyter-mcp.yml -f docker-compose.jupyter-collab.yml up -d --build jupyterlab`.
- **nbformat error:** `pip install nbformat` in the env used for `npm run jupyter-mcp`, then restart.

**Useful commands:**


| Action                 | Command                                                             |
| ---------------------- | ------------------------------------------------------------------- |
| Start JupyterLab       | `docker compose -f docker-compose.jupyter-mcp.yml up -d jupyterlab` |
| Run Jupyter MCP (HTTP) | `npm run jupyter-mcp`                                               |
| Stop                   | `docker compose -f docker-compose.jupyter-mcp.yml down`             |

For full Jupyter MCP setup and troubleshooting, see the **documentation** in `docs/` (**Jupyter & MCP**).

---

## Sample prompts (summary)

**Jupyter-first (files in work folder):**

- *I uploaded my data file in the Jupyter file browser (work folder). Add code in the notebook to load it (e.g. pd.read_csv('work/filename.csv')), then run a quick summary and show the first few rows.*
- *I have 2 CSV files in the Jupyter file browser (e.g. work/holdings.csv and work/trades.csv). Add notebook code to load both, summarize structure, and create a relation or join if there are common columns. Run the cells so I see the result.*
- *Summarize holdings.csv and trades.csv from the Jupyter work folder.*

**With file attached in chat:**

- *Summarize the attached dataset: show columns, types, sample rows, and basic stats. Also output Python code in a ```python block so I can run it.*
- *Guide me through this dataset: summarize, data quality, EDA, and suggest visualizations. Provide runnable Python for each step.*

**General:**

- *Suggest 2–4 next analysis steps for this dataset. For each step provide runnable Python in a ```python block.*
- *Assess data quality: missing values, duplicates, outliers. Provide runnable ```python code.*

Type `**/**` in chat to see built-in prompts (e.g. “I uploaded a file in Jupyter (work folder)”, “Summarize or relate 2 datasets in Jupyter”) and click to insert. For more examples, see the **documentation** (**Sample prompts**).

---

## MCP in this app

- **Client-side MCP:** Servers are configured in the **MCP config** modal (chat toolbar), stored in `localStorage`, and passed to `TamboProvider`. The **server URL must be reachable from the browser** (e.g. `http://localhost:3002/mcp`). No Cursor/IDE-only MCPs.
- **Types:** **Prompts** (`/` in chat), **Resources** (`@`), **Tools** (AI-callable, e.g. Jupyter MCP tools). The app merges MCP prompts/resources with built-in ones.
- **Adding a server:** MCP config → enter Server URL (e.g. `http://localhost:3002/mcp`) → optionally Name and Transport (HTTP/SSE) → Add Server.

---

## Concepts (ML, DA, DV)

The app uses these to steer analysis and built-in prompts:

- **Machine Learning:** Supervised (regression, classification), unsupervised (clustering, dimensionality reduction), evaluation (accuracy, F1, RMSE, R²), feature engineering, ensembles, deep learning basics.
- **Data Analytics:** Descriptive (what happened), diagnostic (why), predictive (what will happen), prescriptive (what to do); EDA, cleaning, statistics, time series, business analytics.
- **Data Visualization:** Principles (accuracy, clarity, simplicity); chart types (line, bar, scatter, heatmap, box); storytelling and dashboards; visualization for ML (feature importance, confusion matrix, ROC).

**End-to-end workflow:** Data collection → cleaning → EDA → feature engineering → model selection/training → evaluation → visualization/reporting → deployment. The app asks the AI to provide **runnable Python or SQL** for each step. For a full concepts reference, see the **documentation** (**Concepts**).

---

## App structure (summary)

- **Next.js:** `src/app/page.tsx` (landing), `src/app/chat/page.tsx` (chat).
- **Tambo:** `src/lib/tambo.ts` — components and tools; `src/app/chat/page.tsx` — `TamboProvider`, `TamboMcpProvider`, `MessageThreadFull`, Jupyter or notebook panel.
- **Data:** `src/utils/data.ts` (parsing, column types), `src/lib/dataset-upload-store.ts` (staged uploads), `src/app/api/` (dataset, run-code, upload-to-jupyter, ensure-jupyter-notebook).
- **Generatable components:** e.g. `Graph`, `DataSummaryCard`, `SelectForm`, `SuggestNextSteps` in `src/components/tambo/`, registered in `src/lib/tambo.ts`.
- **Notebook panel:** Right-hand panel shows the thread as notebook-style cells (`src/components/tambo/notebook-panel.tsx`). When Jupyter is configured, the panel embeds JupyterLab.

For the full structure and how it works, see the **documentation** (**App structure**, **Customizing**).

---

## Links

- [Tambo's official docs](https://tambo.co/docs)
- [Tambo (open source)](https://github.com/tambo-ai/tambo)