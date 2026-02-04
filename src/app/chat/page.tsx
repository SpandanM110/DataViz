"use client";
import { ApiKeyCheck } from "@/components/ApiKeyCheck";
import { useMcpServers } from "@/components/tambo/mcp-config-modal";
import Link from "next/link";
import { MessageThreadFull } from "@/components/tambo/message-thread-full";
import { NotebookPanel } from "@/components/tambo/notebook-panel";
import { components, tools } from "@/lib/tambo";
import { TamboProvider } from "@tambo-ai/react";
import { TamboMcpProvider } from "@tambo-ai/react/mcp";
import { useSyncExternalStore } from "react";

const STORAGE_KEY = "tambo-demo-context-key";

function getContextKey(): string {
  let key = localStorage.getItem(STORAGE_KEY);
  if (!key) {
    key = crypto.randomUUID();
    localStorage.setItem(STORAGE_KEY, key);
  }
  return key;
}

function subscribe(callback: () => void): () => void {
  window.addEventListener("storage", callback);
  return () => window.removeEventListener("storage", callback);
}

/**
 * Gets or creates a unique context key for thread isolation.
 *
 * NOTE: For production, use `userToken` prop instead of `contextKey`.
 * The userToken integrates with your auth provider (e.g., Better Auth, Clerk)
 * for proper user isolation with token refresh handling.
 *
 * Example:
 *   const userToken = useUserToken(); // from your auth provider
 *   <TamboProvider userToken={userToken} ... />
 */
function useContextKey(): string | null {
  return useSyncExternalStore(subscribe, getContextKey, () => null);
}

/**
 * Home page component that renders the Tambo chat interface.
 *
 * @remarks
 * LLM connection: set NEXT_PUBLIC_TAMBO_URL to your self-hosted Tambo API (local LLM) to save
 * Cloud credits; leave it unset to use Tambo Cloud as fallback (default).
 *
 * @see {@link https://github.com/tambo-ai/tambo/blob/main/CONTRIBUTING.md} for instructions on running the API server locally.
 */
export default function Home() {
  const mcpServers = useMcpServers();
  const contextKey = useContextKey();

  // Wait for contextKey to be loaded from localStorage
  if (!contextKey) {
    return null;
  }

  const apiKey = process.env.NEXT_PUBLIC_TAMBO_API_KEY;
  if (!apiKey?.trim()) {
    return (
      <div className="h-screen flex flex-col items-center justify-center p-8">
        <ApiKeyCheck>
          <Link
            href="/"
            className="text-sm text-muted-foreground hover:underline mt-4"
          >
            ← Back to setup
          </Link>
        </ApiKeyCheck>
      </div>
    );
  }

  // When local Tambo URL is set, use proxy so we try local first, then Tambo Cloud
  const tamboUrl =
    typeof window !== "undefined" && process.env.NEXT_PUBLIC_TAMBO_URL
      ? `${window.location.origin}/api/tambo`
      : process.env.NEXT_PUBLIC_TAMBO_URL;

  return (
    <div className="h-screen flex flex-col overflow-hidden relative">
      <TamboProvider
        apiKey={apiKey}
        tamboUrl={tamboUrl}
        components={components}
        tools={tools}
        mcpServers={mcpServers}
        contextKey={contextKey}
      >
        <TamboMcpProvider>
          <div className="flex h-full overflow-hidden">
            <div className="flex-1 overflow-hidden">
              <MessageThreadFull />
            </div>
            <div className="hidden md:block w-[55%] overflow-hidden flex flex-col">
              <NotebookPanel className="h-full" />
            </div>
          </div>
        </TamboMcpProvider>
      </TamboProvider>
    </div>
  );
}
