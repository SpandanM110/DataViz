/**
 * POST /api/run-code
 * Runs Python code in a dedicated venv (created in project dir); on ModuleNotFoundError
 * auto-installs allowlisted packages (matplotlib, pandas, numpy, etc.) and retries.
 */

import { spawn, spawnSync } from "child_process";
import * as fs from "fs";
import * as os from "os";
import * as path from "path";
import { NextRequest, NextResponse } from "next/server";

/** Allow route to run up to 3 min (pip install + run can be slow). */
export const maxDuration = 180;

const RUN_TIMEOUT_MS = 60_000;
const PIP_INSTALL_TIMEOUT_MS = 120_000;
const MAX_STDOUT_STDERR = 2 * 1024 * 1024; // 2MB
const PYTHON_BIN = process.platform === "win32" ? "python" : "python3";

/** Import name (from error) -> pip package name. Only these are auto-installed. */
const ALLOWED_IMPORT_TO_PIP: Record<string, string> = {
  matplotlib: "matplotlib",
  pandas: "pandas",
  numpy: "numpy",
  scipy: "scipy",
  sklearn: "scikit-learn",
  seaborn: "seaborn",
};

export interface RunCodeRequestBody {
  code: string;
  datasetCsv?: string;
  /** Original filename (e.g. holdings.csv) so code can use pd.read_csv('holdings.csv'). */
  datasetFilename?: string;
}

export interface RunCodeResponse {
  stdout: string;
  stderr: string;
  error?: string;
  images?: { filename: string; base64: string }[];
}

function getVenvDir(): string {
  return path.join(process.cwd(), "run-code-venv");
}

function getVenvPythonPath(): string {
  const venvDir = getVenvDir();
  return path.join(
    venvDir,
    process.platform === "win32" ? "Scripts" : "bin",
    process.platform === "win32" ? "python.exe" : "python",
  );
}

/** Ensure project venv exists; return its Python path or null if creation fails. */
function ensureVenv(): string | null {
  const venvDir = getVenvDir();
  const pythonPath = getVenvPythonPath();
  if (fs.existsSync(pythonPath)) {
    return pythonPath;
  }
  try {
    const r = spawnSync(PYTHON_BIN, ["-m", "venv", venvDir], {
      timeout: 60_000,
      stdio: "pipe",
      encoding: "utf-8",
    });
    if (r.status !== 0 || !fs.existsSync(pythonPath)) {
      return null;
    }
    return pythonPath;
  } catch {
    return null;
  }
}

/** Extract missing module name from ModuleNotFoundError in stderr. */
function extractMissingModule(stderr: string): string | null {
  const m = stderr.match(/ModuleNotFoundError:\s*No module named\s+'([^']+)'/);
  return m ? m[1].toLowerCase().trim() : null;
}

/** Run pip install in the venv. Returns true if install succeeded. */
function pipInstallInVenv(venvPython: string, pipPackage: string): boolean {
  const r = spawnSync(venvPython, ["-m", "pip", "install", pipPackage, "-q"], {
    timeout: PIP_INSTALL_TIMEOUT_MS,
    stdio: "pipe",
    encoding: "utf-8",
  });
  return r.status === 0;
}

/** Detect if user code uses matplotlib so we only inject it when needed. */
function codeUsesMatplotlib(code: string): boolean {
  const lower = code.toLowerCase();
  return (
    lower.includes("plt.") ||
    lower.includes("pyplot") ||
    lower.includes("matplotlib") ||
    lower.includes("savefig")
  );
}

/** Sanitize filename: basename only, no path traversal. Default 'dataset.csv'. */
function sanitizeDatasetFilename(name: string | undefined): string {
  if (!name || typeof name !== "string") return "dataset.csv";
  const base = path.basename(name).replace(/[^a-zA-Z0-9._-]/g, "_");
  return base.endsWith(".csv") ? base : base ? `${base}.csv` : "dataset.csv";
}

function buildScript(
  userCode: string,
  hasDataset: boolean,
  datasetFilename: string,
): string {
  const lines: string[] = [];
  const useMatplotlib = codeUsesMatplotlib(userCode);

  if (useMatplotlib) {
    lines.push("import matplotlib");
    lines.push("matplotlib.use('Agg')");
    lines.push("import matplotlib.pyplot as plt");
    lines.push("");
  }

  if (hasDataset) {
    lines.push("import pandas as pd");
    lines.push("import os");
    lines.push("os.chdir(os.path.dirname(os.path.abspath(__file__)))");
    lines.push(`df = pd.read_csv(${JSON.stringify(datasetFilename)})`);
    lines.push("");
  }

  // In non-interactive env plt.show() can't display; save figure so it appears in Run output
  const codeWithSave =
    useMatplotlib && userCode.includes("plt.show()")
      ? userCode.replace(/plt\.show\(\)/g, "plt.savefig('plot.png'); plt.close()")
      : userCode;

  lines.push(codeWithSave);
  return lines.join("\n");
}

function findPythonImages(dir: string): { filename: string; base64: string }[] {
  const exts = [".png", ".jpg", ".jpeg", ".svg"];
  const results: { filename: string; base64: string }[] = [];
  try {
    const entries = fs.readdirSync(dir, { withFileTypes: true });
    for (const e of entries) {
      if (!e.isFile()) continue;
      const ext = path.extname(e.name).toLowerCase();
      if (exts.includes(ext)) {
        const full = path.join(dir, e.name);
        const buf = fs.readFileSync(full);
        results.push({ filename: e.name, base64: buf.toString("base64") });
      }
    }
  } catch {
    // ignore
  }
  return results;
}

interface RunScriptResult {
  stdout: string;
  stderr: string;
  exitCode: number;
  timedOut: boolean;
  images: { filename: string; base64: string }[];
}

function runScript(
  pythonBin: string,
  scriptPath: string,
  tmpDir: string,
): Promise<RunScriptResult> {
  return new Promise((resolve) => {
    const proc = spawn(pythonBin, [scriptPath], {
      cwd: tmpDir,
      shell: false,
      stdio: ["ignore", "pipe", "pipe"],
      env: { ...process.env, PYTHONUNBUFFERED: "1" },
    });

    let stdout = "";
    let stderr = "";
    let timedOut = false;

    const timeoutId = setTimeout(() => {
      timedOut = true;
      proc.kill("SIGKILL");
    }, RUN_TIMEOUT_MS);

    proc.stdout?.on("data", (chunk: Buffer) => {
      if (stdout.length < MAX_STDOUT_STDERR) {
        stdout += chunk.toString("utf-8");
      }
    });
    proc.stderr?.on("data", (chunk: Buffer) => {
      if (stderr.length < MAX_STDOUT_STDERR) {
        stderr += chunk.toString("utf-8");
      }
    });

    // eslint-disable-next-line @typescript-eslint/no-unused-vars -- required by EventEmitter typings
    proc.on("error", (_err) => {
      clearTimeout(timeoutId);
      resolve({
        stdout,
        stderr,
        exitCode: -1,
        timedOut: false,
        images: [],
      });
    });

    // eslint-disable-next-line @typescript-eslint/no-unused-vars -- required by EventEmitter typings
    proc.on("close", (code, _signal) => {
      clearTimeout(timeoutId);
      const images = findPythonImages(tmpDir);
      resolve({
        stdout: stdout.trimEnd(),
        stderr: stderr.trimEnd(),
        exitCode: code ?? -1,
        timedOut,
        images,
      });
    });
  });
}

export async function POST(request: NextRequest) {
  let tmpDir: string | null = null;

  try {
    let body: RunCodeRequestBody;
    try {
      body = (await request.json()) as RunCodeRequestBody;
    // eslint-disable-next-line @typescript-eslint/no-unused-vars -- catch binding unused
    } catch (_parseErr) {
      return NextResponse.json(
        {
          error:
            "Invalid request body (expected JSON). If the payload is very large, reduce dataset size.",
          stdout: "",
          stderr: "",
        },
        { status: 400 },
      );
    }
    const { code, datasetCsv, datasetFilename } = body;

    if (typeof code !== "string" || !code.trim()) {
      return NextResponse.json(
        { error: "Missing or empty code", stdout: "", stderr: "" },
        { status: 400 },
      );
    }
    const MAX_CODE_LENGTH = 50_000;
    if (code.length > MAX_CODE_LENGTH) {
      return NextResponse.json(
        {
          error: `Code exceeds ${MAX_CODE_LENGTH} character limit. Reduce size and try again.`,
          stdout: "",
          stderr: "",
        },
        { status: 400 },
      );
    }

    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "run-code-"));
    const dataFilename = sanitizeDatasetFilename(datasetFilename);

    if (datasetCsv && typeof datasetCsv === "string") {
      fs.writeFileSync(
        path.join(tmpDir, dataFilename),
        datasetCsv,
        "utf-8",
      );
    }

    const fullScript = buildScript(code, Boolean(datasetCsv), dataFilename);
    const scriptPath = path.join(tmpDir, "script.py");
    fs.writeFileSync(scriptPath, fullScript, "utf-8");

    const pythonBin = ensureVenv() ?? PYTHON_BIN;
    const isVenv = pythonBin !== PYTHON_BIN;

    let result = await runScript(pythonBin, scriptPath, tmpDir);

    if (
      result.exitCode !== 0 &&
      !result.timedOut &&
      isVenv
    ) {
      const missing = extractMissingModule(result.stderr);
      const pipPackage = missing ? ALLOWED_IMPORT_TO_PIP[missing] : undefined;
      if (pipPackage) {
        const installed = pipInstallInVenv(pythonBin, pipPackage);
        if (installed) {
          result = await runScript(pythonBin, scriptPath, tmpDir);
        }
      }
    }

    const stderrTrimmed = result.stderr.trimEnd();
    let errorMsg: string | undefined =
      result.timedOut
        ? "Execution timed out (60s limit)."
        : result.exitCode !== 0
          ? `Process exited with code ${result.exitCode}`
          : undefined;

    if (
      result.exitCode !== 0 &&
      stderrTrimmed.includes("ModuleNotFoundError") &&
      stderrTrimmed.includes("matplotlib") &&
      !isVenv
    ) {
      errorMsg =
        "matplotlib is not installed. Install with: pip install matplotlib (or use a project with run-code-venv).";
    }

    const response: RunCodeResponse = {
      stdout: result.stdout,
      stderr: stderrTrimmed,
      ...(errorMsg && { error: errorMsg }),
      ...(result.images.length > 0 && { images: result.images }),
    };

    return NextResponse.json(response);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Run failed";
    return NextResponse.json(
      { stdout: "", stderr: "", error: message },
      { status: 500 },
    );
  } finally {
    if (tmpDir && fs.existsSync(tmpDir)) {
      try {
        fs.rmSync(tmpDir, { recursive: true, force: true });
      } catch {
        // ignore
      }
    }
  }
}
