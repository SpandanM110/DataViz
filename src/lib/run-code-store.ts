/**
 * In-memory store for code execution results keyed by messageId + code block index.
 * Used by the notebook panel to show stdout/stderr/images after "Run" on a code block.
 */

export interface RunCodeResult {
  stdout: string;
  stderr: string;
  error?: string;
  images?: { filename: string; base64: string }[];
  running?: boolean;
}

const store = new Map<string, RunCodeResult>();

export function getRunResult(key: string): RunCodeResult | undefined {
  return store.get(key);
}

export function setRunResult(
  key: string,
  result: RunCodeResult | undefined,
): void {
  if (result === undefined) {
    store.delete(key);
  } else {
    store.set(key, result);
  }
}

export function runResultKey(messageId: string, blockIndex: number): string {
  return `${messageId}-${blockIndex}`;
}
