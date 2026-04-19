import type Anthropic from "@anthropic-ai/sdk";
import type { Sandbox } from "e2b";
import type { Stagehand } from "@browserbasehq/stagehand";
import { exec, readFile, writeFile } from "@/lib/sandbox/e2b";
import {
  startBrowser,
  browserGoto,
  browserAct,
  browserExtract,
  browserSnapshot,
} from "@/lib/browser/stagehand";
import { WORKSPACE } from "@/lib/constants";

export type ToolContext = {
  sandbox: Sandbox;
  browser: Stagehand | null;
  jobId: string;
};

export type ToolOutput = {
  content: string | Anthropic.ImageBlockParam[];
  isError?: boolean;
};

// ── Tool schemas ───────────────────────────────────────────────────────────────

export const AGENT_TOOLS: Anthropic.Tool[] = [
  {
    name: "list_files",
    description:
      "List files in the sandbox under a given path. Depth is capped at 3; node_modules and .git are excluded.",
    input_schema: {
      type: "object" as const,
      properties: {
        path: { type: "string" },
      },
    },
  },
  {
    name: "read_file",
    description:
      "Read a UTF-8 file from the sandbox. Capped at 200 lines / 20KB. Use offset and limit to paginate.",
    input_schema: {
      type: "object" as const,
      required: ["path"],
      properties: {
        path: { type: "string" },
        offset: { type: "number", description: "Line to start from (0-indexed)" },
        limit: { type: "number", description: "Max number of lines to return (default 200)" },
      },
    },
  },
  {
    name: "write_file",
    description: "Create or overwrite a file in the sandbox.",
    input_schema: {
      type: "object" as const,
      required: ["path", "content"],
      properties: {
        path: { type: "string" },
        content: { type: "string" },
      },
    },
  },
  {
    name: "edit_file",
    description:
      "Replace old_string with new_string inside a file. Fails if old_string is not found or appears more than once — make it unique by including more surrounding context.",
    input_schema: {
      type: "object" as const,
      required: ["path", "old_string", "new_string"],
      properties: {
        path: { type: "string" },
        old_string: { type: "string" },
        new_string: { type: "string" },
      },
    },
  },
  {
    name: "run_shell",
    description:
      "Run a shell command inside the sandbox. Default cwd is /workspace. timeout_ms defaults to 120000.",
    input_schema: {
      type: "object" as const,
      required: ["command"],
      properties: {
        command: { type: "string" },
        cwd: { type: "string" },
        timeout_ms: { type: "number" },
      },
    },
  },
  {
    name: "git_diff",
    description:
      "Return the unified diff of all changes made to /workspace since the original clone.",
    input_schema: { type: "object" as const, properties: {} },
  },
  {
    name: "browser_goto",
    description: "Navigate the browser to a URL. Starts the browser if not already running.",
    input_schema: {
      type: "object" as const,
      required: ["url"],
      properties: { url: { type: "string" } },
    },
  },
  {
    name: "browser_act",
    description:
      "Drive the browser with a plain-English instruction, e.g. 'click the Sign Up button' or 'fill the email field with test@example.com'. Starts the browser if not already running.",
    input_schema: {
      type: "object" as const,
      required: ["instruction"],
      properties: { instruction: { type: "string" } },
    },
  },
  {
    name: "browser_extract",
    description:
      "Extract information from the current page using a plain-English instruction, e.g. 'the error message shown on the page'.",
    input_schema: {
      type: "object" as const,
      required: ["instruction"],
      properties: { instruction: { type: "string" } },
    },
  },
  {
    name: "browser_snapshot",
    description: "Take a screenshot of the current browser page and return it as an image.",
    input_schema: { type: "object" as const, properties: {} },
  },
  {
    name: "mark_goal_satisfied",
    description:
      "Call when the goal is fully and verifiably achieved. Include a crisp summary of what was verified and what changed.",
    input_schema: {
      type: "object" as const,
      required: ["summary"],
      properties: { summary: { type: "string" } },
    },
  },
  {
    name: "mark_goal_failed",
    description:
      "Call when the goal cannot be achieved with the available tools. Give a specific reason.",
    input_schema: {
      type: "object" as const,
      required: ["reason"],
      properties: { reason: { type: "string" } },
    },
  },
];

// ── Dispatch ───────────────────────────────────────────────────────────────────

export async function dispatchTool(
  name: string,
  input: Record<string, unknown>,
  ctx: ToolContext,
): Promise<ToolOutput> {
  try {
    switch (name) {
      case "list_files": {
        const path = (input.path as string) ?? WORKSPACE;
        const res = await exec(
          ctx.sandbox,
          `find ${path} -maxdepth 3 -not -path '*/node_modules/*' -not -path '*/.git/*' | sort`,
          { cwd: WORKSPACE },
        );
        return { content: res.stdout || "(empty)" };
      }

      case "read_file": {
        const raw = await readFile(ctx.sandbox, input.path as string);
        const lines = raw.split("\n");
        const offset = (input.offset as number) ?? 0;
        const limit = (input.limit as number) ?? 200;
        const slice = lines.slice(offset, offset + limit);
        const truncated = slice.join("\n").slice(0, 20_000);
        const meta =
          lines.length > offset + limit
            ? `\n[truncated — ${lines.length} total lines; use offset=${offset + limit} to continue]`
            : "";
        return { content: truncated + meta };
      }

      case "write_file": {
        await writeFile(ctx.sandbox, input.path as string, input.content as string);
        return { content: "ok" };
      }

      case "edit_file": {
        const current = await readFile(ctx.sandbox, input.path as string);
        const old = input.old_string as string;
        const count = current.split(old).length - 1;
        if (count === 0) return { content: "error: old_string not found in file", isError: true };
        if (count > 1)
          return {
            content: `error: old_string appears ${count} times — include more context to make it unique`,
            isError: true,
          };
        await writeFile(
          ctx.sandbox,
          input.path as string,
          current.replace(old, input.new_string as string),
        );
        return { content: "ok" };
      }

      case "run_shell": {
        const res = await exec(ctx.sandbox, input.command as string, {
          cwd: (input.cwd as string) ?? WORKSPACE,
          timeoutMs: (input.timeout_ms as number) ?? 120_000,
        });
        return {
          content: JSON.stringify({
            exit: res.exitCode,
            stdout: tail(res.stdout, 2048),
            stderr: tail(res.stderr, 2048),
          }),
        };
      }

      case "git_diff": {
        const res = await exec(ctx.sandbox, "git diff HEAD", { cwd: WORKSPACE });
        return { content: res.stdout || "(no changes)" };
      }

      case "browser_goto": {
        ctx.browser ??= await startBrowser();
        await browserGoto(ctx.browser, input.url as string);
        return { content: `navigated to ${input.url}` };
      }

      case "browser_act": {
        ctx.browser ??= await startBrowser();
        const result = await browserAct(ctx.browser, input.instruction as string);
        return { content: result };
      }

      case "browser_extract": {
        ctx.browser ??= await startBrowser();
        const result = await browserExtract(ctx.browser, input.instruction as string);
        return { content: result };
      }

      case "browser_snapshot": {
        ctx.browser ??= await startBrowser();
        const buf = await browserSnapshot(ctx.browser);
        if (!buf) return { content: "error: no active browser page", isError: true };
        return {
          content: [
            {
              type: "image" as const,
              source: {
                type: "base64" as const,
                media_type: "image/png",
                data: buf.toString("base64"),
              },
            },
          ],
        };
      }

      case "mark_goal_satisfied":
      case "mark_goal_failed":
        return { content: "recorded" };

      default:
        return { content: `unknown tool: ${name}`, isError: true };
    }
  } catch (err) {
    return { content: `tool error: ${(err as Error).message}`, isError: true };
  }
}

// ── Helpers ────────────────────────────────────────────────────────────────────

function tail(s: string, maxBytes: number): string {
  if (s.length <= maxBytes) return s;
  return `...[truncated]...\n${s.slice(-maxBytes)}`;
}
