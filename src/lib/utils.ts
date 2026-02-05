import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/** Matches Jupyter/MCP errors that mean "start the notebook kernel" (e.g. use_notebook kernel_id None, validation error). */
export function isJupyterKernelError(msg: string): boolean {
  if (!msg || typeof msg !== "string") return false;
  return (
    /kernel_id|use_notebook|validation error/i.test(msg) ||
    /Error in streaming response/i.test(msg) ||
    /Error executing tool\s+use_notebook/i.test(msg) ||
    /Input should be a valid string\s*\[type=string_type/i.test(msg) ||
    /input_value=None|NoneType/i.test(msg)
  );
}

/** Matches MCP timeout / connection errors. */
export function isMcpTimeoutError(msg: string): boolean {
  if (!msg || typeof msg !== "string") return false;
  return /timed out|timeout|-32001/i.test(msg);
}

/** Matches Jupyter MCP tool validation errors (e.g. list_files max_depth > 3, or any "Error executing tool" + validation). */
export function isJupyterMcpValidationError(msg: string): boolean {
  if (!msg || typeof msg !== "string") return false;
  return (
    /Error executing tool\s+list_files/i.test(msg) ||
    /max_depth|less_than_equal|type=less_than_equal/i.test(msg) ||
    (/Error executing tool\s+\w+:/i.test(msg) && /validation error|Arguments/i.test(msg))
  );
}

/** User-facing message for Jupyter kernel, MCP timeout, or MCP validation errors. */
export function getJupyterFriendlyErrorMessage(msg: string): string {
  if (isJupyterKernelError(msg))
    return "Jupyter notebook needs a running kernel. Open work/notebook.ipynb in the Jupyter panel (or in a new tab), run any cell or choose Kernel → Start Kernel, then try again.";
  if (isMcpTimeoutError(msg))
    return "MCP request timed out. Check that the Jupyter MCP server is running (npm run jupyter-mcp) and JupyterLab is up; try again or use a shorter request.";
  if (isJupyterMcpValidationError(msg))
    return "A Jupyter MCP tool reported a validation error: for list_files use max_depth ≤ 3; for use_notebook ensure work/notebook.ipynb is open and a kernel is started. Try again.";
  return msg;
}
