import Anthropic from "@anthropic-ai/sdk";
import { env } from "@/lib/env";
import { createSandbox, exec } from "@/lib/sandbox/e2b";
import { buildCloneUrl } from "@/lib/github/clone";
import { detectPackageManager } from "@/lib/loop/detect";
import { AGENT_TOOLS, dispatchTool, type ToolContext } from "@/lib/loop/tools";
import { buildSystemPrompt } from "@/lib/loop/prompts";
import { WORKSPACE } from "@/lib/constants";
import {
  appendIteration,
  appendLog,
  finalizeJob,
  getJob,
  setJobStarted,
} from "@/lib/db/jobs";

let _anthropic: Anthropic | undefined;
function getAnthropic() {
  _anthropic ??= new Anthropic({ apiKey: env.ANTHROPIC_API_KEY });
  return _anthropic;
}

// Rough char-based token estimate (4 chars ≈ 1 token).
function estimateTokens(messages: Anthropic.MessageParam[]): number {
  return JSON.stringify(messages).length / 4;
}

// Drop oldest iteration pairs to keep context under ~120K tokens.
// Always keeps the first user turn (the goal).
function compactMessages(messages: Anthropic.MessageParam[]): void {
  const TOKEN_BUDGET = 120_000;
  if (estimateTokens(messages) <= TOKEN_BUDGET) return;

  // messages[0] = initial user (goal) — keep it
  // messages[1..] = assistant/user pairs from iterations
  while (messages.length > 7 && estimateTokens(messages) > TOKEN_BUDGET) {
    // Remove the oldest pair (indices 1 & 2)
    messages.splice(1, 2);
  }
}

export async function runJob(jobId: string): Promise<void> {
  const job = getJob(jobId);
  if (!job) throw new Error(`job ${jobId} not found`);

  setJobStarted(jobId);

  const sandbox = await createSandbox();
  const ctx: ToolContext = { sandbox, browser: null, jobId };

  try {
    // ── Clone ────────────────────────────────────────────────────────────────
    appendLog(jobId, "info", `cloning ${job.repoUrl}`);
    const cloneUrl = buildCloneUrl(job.repoUrl, env.GITHUB_TOKEN);
    const cloneRes = await exec(
      sandbox,
      `git clone --depth 1 ${cloneUrl} ${WORKSPACE}`,
      { cwd: "/home/user" },
    );
    if (cloneRes.exitCode !== 0) {
      throw new Error(
        `git clone failed (exit ${cloneRes.exitCode}): ${cloneRes.stderr || cloneRes.stdout || "(no output)"}`,
      );
    }

    // ── Install ──────────────────────────────────────────────────────────────
    const pm = await detectPackageManager(sandbox);
    appendLog(jobId, "info", `installing deps with ${pm}`);
    const installRes = await exec(sandbox, `${pm} install`, {
      cwd: WORKSPACE,
      timeoutMs: 10 * 60_000,
    });
    if (installRes.exitCode !== 0) {
      appendLog(jobId, "warn", `install finished with exit ${installRes.exitCode}`);
    }

    // ── Agent loop ───────────────────────────────────────────────────────────
    const messages: Anthropic.MessageParam[] = [
      { role: "user", content: `Goal: ${job.goal}` },
    ];
    const system = buildSystemPrompt({
      goal: job.goal,
      repoUrl: job.repoUrl,
      maxIterations: env.MAX_ITERATIONS,
    });

    let terminated: "succeeded" | "failed" | null = null;
    let summary = "";

    for (let idx = 1; idx <= env.MAX_ITERATIONS && !terminated; idx++) {
      compactMessages(messages);
      appendLog(jobId, "info", `iteration ${idx}/${env.MAX_ITERATIONS}`);

      const resp = await getAnthropic().messages.create({
        model: env.AGENT_MODEL,
        max_tokens: 8192,
        system,
        tools: AGENT_TOOLS,
        messages,
      });

      const toolUses = resp.content.filter(
        (b): b is Anthropic.ToolUseBlock => b.type === "tool_use",
      );

      if (toolUses.length === 0) {
        terminated = "failed";
        summary = "agent stopped calling tools without declaring a result";
        break;
      }

      // Check for terminal tools before executing any
      const done = toolUses.find(
        (t) => t.name === "mark_goal_satisfied" || t.name === "mark_goal_failed",
      );
      if (done) {
        terminated = done.name === "mark_goal_satisfied" ? "succeeded" : "failed";
        summary =
          ((done.input as Record<string, string>).summary ??
            (done.input as Record<string, string>).reason) ||
          "";
      }

      // Execute all tool calls
      const toolResults: Anthropic.ToolResultBlockParam[] = [];
      const toolResultsForDb: unknown[] = [];

      for (const tu of toolUses) {
        const started = Date.now();
        const output = await dispatchTool(
          tu.name,
          tu.input as Record<string, unknown>,
          ctx,
        );

        toolResults.push({
          type: "tool_result",
          tool_use_id: tu.id,
          content: Array.isArray(output.content)
            ? output.content
            : output.content,
          is_error: output.isError ?? false,
        });
        toolResultsForDb.push({
          name: tu.name,
          input: tu.input,
          output: Array.isArray(output.content) ? "[image]" : output.content,
          ms: Date.now() - started,
        });
      }

      messages.push({ role: "assistant", content: resp.content });
      messages.push({ role: "user", content: toolResults });

      appendIteration({
        jobId,
        idx,
        assistant: resp.content,
        toolResults: toolResultsForDb,
        inputTokens: resp.usage?.input_tokens,
        outputTokens: resp.usage?.output_tokens,
      });
    }

    // ── Finalize ─────────────────────────────────────────────────────────────
    const diffRes = await exec(sandbox, "git diff HEAD", { cwd: WORKSPACE });
    finalizeJob(jobId, {
      status: terminated ?? "failed",
      summary: summary || `max iterations (${env.MAX_ITERATIONS}) reached`,
      diff: diffRes.stdout,
    });
  } catch (err) {
    const msg = (err as Error).message;
    appendLog(jobId, "error", msg);
    finalizeJob(jobId, { status: "errored", summary: msg, diff: "" });
  } finally {
    await sandbox.kill().catch(() => {});
    if (ctx.browser) await ctx.browser.close().catch(() => {});
  }
}
