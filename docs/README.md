# DataViz Storyteller — Documentation (Astro Starlight)

This folder is the documentation site for DataViz Storyteller, built with [Astro](https://astro.build) and [Starlight](https://starlight.astro.build).

## Local development

```bash
npm install
npm run dev
```

Then open the URL shown (e.g. `http://localhost:4321`).

## Build & preview

```bash
npm run build
npm run preview
```

## Deploy on Vercel

- **From the UI:** Create a new Vercel project from the same repo and set **Root Directory** to `docs` (or `dataviz-storyteller/docs` if the repo root is the parent). Vercel will use `vercel.json` in this folder for build/output.
- **From the CLI:** From the repository root, run `cd docs && npx vercel` (or `vercel --cwd docs`).

See the main project [README](../README.md#deploy-docs-on-vercel) for full steps.
