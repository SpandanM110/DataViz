import { ApiKeyCheck } from "@/components/ApiKeyCheck";
import Image from "next/image";
import Link from "next/link";

export default function Home() {
  return (
    <div className="min-h-screen bg-gradient-to-b from-background via-container/30 to-background">
      <main className="max-w-3xl mx-auto px-6 py-12 sm:py-16 font-[family-name:var(--font-geist-sans)]">
        {/* Hero */}
        <header className="text-center mb-14">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-primary/10 mb-6">
            <Image
              src="/Octo-Icon.svg"
              alt=""
              width={40}
              height={40}
              aria-hidden
            />
          </div>
          <h1 className="text-4xl sm:text-5xl font-bold tracking-tight text-foreground mb-3">
            DataViz Storyteller
          </h1>
          <p className="text-lg sm:text-xl text-muted-foreground max-w-xl mx-auto">
            Generative UI analytics — upload data, ask in plain language, get
            summaries, charts, SQL, and runnable code.
          </p>
        </header>

        {/* Features */}
        <section className="space-y-6 mb-14" aria-label="Features">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
            What you can do
          </h2>
          <ul className="grid gap-4 sm:grid-cols-2">
            <li className="flex gap-3 p-4 rounded-xl bg-card border border-border shadow-sm">
              <span className="text-2xl shrink-0" aria-hidden>📊</span>
              <div>
                <strong className="text-foreground">Analysis & runnable code</strong>
                <p className="text-sm text-muted-foreground mt-0.5">
                  Built-in prompts (type <kbd className="px-1.5 py-0.5 rounded bg-muted text-xs font-mono">/</kbd>) for data quality, EDA, ML/DA/DV workflow. Get Python and SQL you can run in the notebook.
                </p>
              </div>
            </li>
            <li className="flex gap-3 p-4 rounded-xl bg-card border border-border shadow-sm">
              <span className="text-2xl shrink-0" aria-hidden>📈</span>
              <div>
                <strong className="text-foreground">Charts & summaries</strong>
                <p className="text-sm text-muted-foreground mt-0.5">
                  Bar, line, scatter, box, heatmap — and data summaries — generated in chat and in the notebook panel.
                </p>
              </div>
            </li>
            <li className="flex gap-3 p-4 rounded-xl bg-card border border-border shadow-sm">
              <span className="text-2xl shrink-0" aria-hidden>📓</span>
              <div>
                <strong className="text-foreground">Notebook panel</strong>
                <p className="text-sm text-muted-foreground mt-0.5">
                  Linear In/Out cells in-app, or embed real Jupyter when <code className="text-xs bg-muted px-1 rounded">NEXT_PUBLIC_JUPYTER_LAB_URL</code> is set.
                </p>
              </div>
            </li>
            <li className="flex gap-3 p-4 rounded-xl bg-card border border-border shadow-sm">
              <span className="text-2xl shrink-0" aria-hidden>🔗</span>
              <div>
                <strong className="text-foreground">Jupyter-first flow</strong>
                <p className="text-sm text-muted-foreground mt-0.5">
                  Upload in Jupyter work folder; chat drives the notebook via MCP. Attach in chat to auto-upload to Jupyter.
                </p>
              </div>
            </li>
          </ul>
        </section>

        {/* Setup & CTA */}
        <section className="rounded-2xl border border-border bg-card p-6 sm:p-8 shadow-sm">
          <h2 className="text-xl font-semibold text-foreground mb-2">
            Setup checklist
          </h2>
          <p className="text-sm text-muted-foreground mb-6">
            Set <code className="bg-muted px-1.5 py-0.5 rounded text-xs">NEXT_PUBLIC_TAMBO_API_KEY</code> in <code className="bg-muted px-1.5 py-0.5 rounded text-xs">.env.local</code> (see the project README or the documentation in <code className="bg-muted px-1.5 py-0.5 rounded text-xs">docs/</code>).
          </p>
          <ApiKeyCheck>
            <div className="flex flex-wrap gap-3">
              <Link
                href="/chat"
                className="inline-flex items-center gap-2 px-6 py-3 rounded-lg font-medium bg-primary text-primary-foreground hover:opacity-90 transition-opacity"
              >
                Go to Chat →
              </Link>
              <a
                href="https://tambo.co/docs"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-6 py-3 rounded-lg font-medium border border-border hover:bg-muted transition-colors"
              >
                Tambo docs
              </a>
            </div>
          </ApiKeyCheck>
        </section>

        {/* Concept reference */}
        <section className="mt-10 text-center">
          <p className="text-sm text-muted-foreground">
            Analysis is aligned with{" "}
            <a
              href="https://github.com/SpandanM110/DataViz/tree/main/docs"
              target="_blank"
              rel="noopener noreferrer"
              className="text-primary underline hover:no-underline"
            >
              ML, Data Analytics & Data Visualization
            </a>{" "}
            concepts. Full documentation is in the <code className="bg-muted px-1.5 py-0.5 rounded text-xs">docs/</code> folder (Astro Starlight); run <code className="bg-muted px-1.5 py-0.5 rounded text-xs">cd docs &amp;&amp; npm run dev</code> for Get started, Jupyter &amp; MCP, and more.
          </p>
        </section>

        {/* Footer */}
        <footer className="mt-16 pt-8 border-t border-border flex flex-wrap items-center justify-center gap-4 text-sm text-muted-foreground">
          <a
            href="https://tambo.co"
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-1.5 hover:text-foreground transition-colors"
          >
            <Image src="/Tambo-Lockup.svg" alt="Tambo" width={80} height={24} />
          </a>
          <span>·</span>
          <span>DataViz Storyteller — generative UI analytics</span>
        </footer>
      </main>
    </div>
  );
}
