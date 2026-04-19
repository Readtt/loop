import { Sandbox, CommandExitError } from "e2b";
import { env } from "@/lib/env";
import { WORKSPACE } from "@/lib/constants";

export async function createSandbox(): Promise<Sandbox> {
  return Sandbox.create({
    apiKey: env.E2B_API_KEY,
    timeoutMs: 30 * 60 * 1000,
  });
}

export interface ExecResult {
  stdout: string;
  stderr: string;
  exitCode: number;
}

export async function exec(
  sbx: Sandbox,
  command: string,
  opts: { cwd?: string; timeoutMs?: number } = {},
): Promise<ExecResult> {
  try {
    const res = await sbx.commands.run(command, {
      cwd: opts.cwd ?? WORKSPACE,
      timeoutMs: opts.timeoutMs ?? 120_000,
    });
    return {
      stdout: res.stdout ?? "",
      stderr: res.stderr ?? "",
      exitCode: res.exitCode ?? 0,
    };
  } catch (err) {
    // E2B throws CommandExitError on non-zero exit; unwrap it so callers
    // can inspect exitCode/stderr instead of getting a generic exception.
    if (err instanceof CommandExitError) {
      return {
        stdout: err.stdout ?? "",
        stderr: err.stderr ?? "",
        exitCode: err.exitCode,
      };
    }
    throw err;
  }
}

export async function readFile(sbx: Sandbox, path: string): Promise<string> {
  return sbx.files.read(path);
}

export async function writeFile(
  sbx: Sandbox,
  path: string,
  content: string,
): Promise<void> {
  await sbx.files.write(path, content);
}

export async function listFiles(sbx: Sandbox, path: string): Promise<string[]> {
  const entries = await sbx.files.list(path);
  return entries.map((e: { path?: string; name?: string }) => e.path ?? e.name ?? "");
}
