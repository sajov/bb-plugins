// Runs on the machine that holds the worktree (BBP-14).
import { randomUUID } from "node:crypto";
import { experimental_defineHostEntry } from "@get-bb/plugin-sdk/host";
import { hostContract } from "./lib/host-contract";
import { runProcess } from "./lib/run";

const jobs = new Map<string, ReturnType<typeof runProcess>>();

export default experimental_defineHostEntry({
  contract: hostContract,
  handlers: {
    execStart: ({ args, cwd, shell, timeoutMs }, context) => {
      const jobId = randomUUID();
      const lease = context.experimental_retainWorker();
      const job = runProcess(args, cwd, { shell, timeoutMs });
      jobs.set(jobId, job);
      // Kept for a while after it ends so a late wait still finds the result.
      void job.finally(() => setTimeout(() => {
        jobs.delete(jobId);
        void lease.dispose();
      }, 60_000));
      return { jobId };
    },
    execWait: async ({ jobId, waitMs }) => {
      const job = jobs.get(jobId);
      if (!job) throw new Error(`crew host: unknown job ${jobId} (the host worker restarted)`);
      let timer: NodeJS.Timeout | undefined;
      const pending = new Promise<null>((resolve) => {
        timer = setTimeout(() => resolve(null), waitMs);
      });
      const result = await Promise.race([job, pending]);
      clearTimeout(timer);
      return { result: result ? { ...result, killed: result.killed === true } : null };
    },
  },
});
