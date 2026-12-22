// Server <-> host entry. A host call has a short budget (30 s) and a checks run
// may take minutes, so a command is started once and then waited for in slices.
import { defineRpcContract } from "@get-bb/plugin-sdk";
import { z } from "zod";

export const execResult = z.object({ code: z.number(), stdout: z.string(), stderr: z.string(), killed: z.boolean() });

export const hostContract = defineRpcContract({
  execStart: {
    input: z.object({ args: z.array(z.string()), cwd: z.string(), shell: z.boolean(), timeoutMs: z.number() }),
    output: z.object({ jobId: z.string() }),
  },
  /** `result: null` = still running; ask again. */
  execWait: {
    input: z.object({ jobId: z.string(), waitMs: z.number() }),
    output: z.object({ result: execResult.nullable() }),
  },
});
