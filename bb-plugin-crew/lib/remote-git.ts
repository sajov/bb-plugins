// The local git backend, with every process run by the plugin's host entry.
import { createLocalGit, type RemoteGitFactory } from "./integration";
import type { Run } from "./run";

export type HostCall = (method: "execStart" | "execWait", input: unknown, hostId: string) => Promise<unknown>;

const WAIT_MS = 20_000;

export function createRemoteGit(call: HostCall): RemoteGitFactory {
  return (hostId) => {
    const run: Run = async (args, cwd, options = {}) => {
      const timeoutMs = options.timeoutMs ?? 60_000;
      const { jobId } = (await call("execStart", { args, cwd, shell: options.shell === true, timeoutMs }, hostId)) as { jobId: string };
      // The host kills the process at timeoutMs; the margin only guards a job that never reports.
      const deadline = Date.now() + timeoutMs + 3 * WAIT_MS;
      while (Date.now() < deadline) {
        const { result } = (await call("execWait", { jobId, waitMs: WAIT_MS }, hostId)) as {
          result: { code: number; stdout: string; stderr: string; killed: boolean } | null;
        };
        if (result) return result;
      }
      throw new Error(`crew host: no result from ${hostId} after ${Math.round(timeoutMs / 1000)}s`);
    };
    return { ok: true, git: createLocalGit(run) };
  };
}
