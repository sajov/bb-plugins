// One process runner for both sides: the server (local worktrees) and the
// `bb.host` entry (worktrees on other machines).
import { execFile } from "node:child_process";

export type Run = (
  args: string[],
  cwd: string,
  options?: { timeoutMs?: number; shell?: boolean },
) => Promise<{ code: number; stdout: string; stderr: string; killed?: boolean }>;

// NODE_ENV is left out on purpose: the BB server runs with NODE_ENV=production,
// and a check command that shells out to vitest would load React's production
// builds under that, failing every render test with "React.act is not a function".
export const runProcess: Run = (args, cwd, options = {}) =>
  new Promise((resolve) => {
    const [file, ...rest] = options.shell ? ["sh", "-c", args.join(" ")] : ["git", ...args];
    const { NODE_ENV: _omittedNodeEnv, ...env } = process.env;
    execFile(file!, rest, { cwd, timeout: options.timeoutMs ?? 60_000, maxBuffer: 8 * 1024 * 1024, env: { ...env, GIT_TERMINAL_PROMPT: "0" } }, (error, stdout, stderr) => {
      const killed = !!error && (error as { killed?: boolean }).killed === true;
      const code = error ? (typeof (error as { code?: unknown }).code === "number" ? (error as { code: number }).code : 1) : 0;
      resolve({ code, stdout: String(stdout), stderr: String(stderr) || (error && code === 1 && !stderr ? error.message : ""), killed });
    });
  });
