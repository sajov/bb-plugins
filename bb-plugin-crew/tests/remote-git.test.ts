import { execFileSync } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import host from "../host";
import { createRemoteGit, type HostCall } from "../lib/remote-git";

const context = { experimental_retainWorker: () => ({ dispose: async () => {} }) } as never;
const call: HostCall = async (method, input) => host.handlers[method](input as never, context);

function repo(): string {
  const dir = mkdtempSync(join(tmpdir(), "crew-remote-"));
  const git = (...args: string[]) => execFileSync("git", args, { cwd: dir });
  git("init", "-qb", "main");
  git("config", "user.email", "t@example.com");
  git("config", "user.name", "t");
  writeFileSync(join(dir, "a"), "a\n");
  git("add", "a");
  git("commit", "-qm", "a");
  git("checkout", "-qb", "work");
  writeFileSync(join(dir, "b"), "b\n");
  git("add", "b");
  git("commit", "-qm", "b");
  return dir;
}

describe("remote git through the host entry", () => {
  const backend = () => {
    const choice = createRemoteGit(call)("host_other");
    if (!choice.ok) throw new Error(choice.reason);
    return choice.git;
  };

  it("reports green and red checks", async () => {
    const dir = repo();
    expect((await backend().checks(dir, "test -f b")).kind).toBe("ok");
    expect((await backend().checks(dir, "exit 1")).kind).toBe("failed");
    expect((await backend().checks(dir, "no-such-command-x")).kind).toBe("env");
  });

  it("merges the branch into the base", async () => {
    const dir = repo();
    expect(await backend().ahead(dir, "work", "main")).toBe(1);
    expect((await backend().merge(dir, "work", "main", "merge work")).ok).toBe(true);
    expect(await backend().ahead(dir, "work", "main")).toBe(0);
  });
});
