import { nanoid } from "nanoid";
import { db } from "@/lib/db/client";
import type { Job, Iteration, Log, JobStatus, LogLevel } from "@/lib/types";

// ── Jobs ──────────────────────────────────────────────────────────────────────

export function createJob(input: { repoUrl: string; goal: string }): string {
  const id = nanoid();
  db()
    .prepare(
      `INSERT INTO jobs (id, repo_url, goal, status, created_at)
       VALUES (?, ?, ?, 'queued', ?)`,
    )
    .run(id, input.repoUrl, input.goal, Date.now());
  return id;
}

export function getJob(id: string): Job | null {
  const row = db()
    .prepare(`SELECT * FROM jobs WHERE id = ?`)
    .get(id) as Record<string, unknown> | null;
  return row ? rowToJob(row) : null;
}

export function listJobs(): Job[] {
  const rows = db()
    .prepare(`SELECT * FROM jobs ORDER BY created_at DESC`)
    .all() as Record<string, unknown>[];
  return rows.map(rowToJob);
}

export function setJobStarted(id: string): void {
  db()
    .prepare(`UPDATE jobs SET status = 'running', started_at = ? WHERE id = ?`)
    .run(Date.now(), id);
}

export function finalizeJob(
  id: string,
  opts: { status: JobStatus; summary: string; diff: string },
): void {
  db()
    .prepare(
      `UPDATE jobs SET status = ?, summary = ?, diff = ?, ended_at = ? WHERE id = ?`,
    )
    .run(opts.status, opts.summary, opts.diff, Date.now(), id);
}

// ── Iterations ─────────────────────────────────────────────────────────────────

export function appendIteration(row: {
  jobId: string;
  idx: number;
  assistant: unknown;
  toolResults: unknown;
  inputTokens?: number;
  outputTokens?: number;
}): void {
  db()
    .prepare(
      `INSERT INTO iterations
         (id, job_id, idx, assistant, tool_results, input_tokens, output_tokens, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(
      nanoid(),
      row.jobId,
      row.idx,
      JSON.stringify(row.assistant),
      JSON.stringify(row.toolResults),
      row.inputTokens ?? null,
      row.outputTokens ?? null,
      Date.now(),
    );
}

export function getIterations(jobId: string): Iteration[] {
  const rows = db()
    .prepare(
      `SELECT * FROM iterations WHERE job_id = ? ORDER BY idx ASC`,
    )
    .all(jobId) as Record<string, unknown>[];
  return rows.map(rowToIteration);
}

export function getIterationsSince(jobId: string, afterIdx: number): Iteration[] {
  const rows = db()
    .prepare(
      `SELECT * FROM iterations WHERE job_id = ? AND idx > ? ORDER BY idx ASC`,
    )
    .all(jobId, afterIdx) as Record<string, unknown>[];
  return rows.map(rowToIteration);
}

// ── Logs ───────────────────────────────────────────────────────────────────────

export function appendLog(jobId: string, level: LogLevel, message: string): void {
  db()
    .prepare(
      `INSERT INTO logs (job_id, level, message, created_at) VALUES (?, ?, ?, ?)`,
    )
    .run(jobId, level, message, Date.now());
}

export function getLogs(jobId: string): Log[] {
  const rows = db()
    .prepare(`SELECT * FROM logs WHERE job_id = ? ORDER BY id ASC`)
    .all(jobId) as Record<string, unknown>[];
  return rows.map((r) => ({
    id: r.id as number,
    jobId: r.job_id as string,
    level: r.level as Log["level"],
    message: r.message as string,
    createdAt: r.created_at as number,
  }));
}

// ── Row mappers ────────────────────────────────────────────────────────────────

function rowToJob(r: Record<string, unknown>): Job {
  return {
    id: r.id as string,
    repoUrl: r.repo_url as string,
    goal: r.goal as string,
    status: r.status as JobStatus,
    summary: (r.summary as string) ?? null,
    diff: (r.diff as string) ?? null,
    createdAt: r.created_at as number,
    startedAt: (r.started_at as number) ?? null,
    endedAt: (r.ended_at as number) ?? null,
  };
}

function rowToIteration(r: Record<string, unknown>): Iteration {
  return {
    id: r.id as string,
    jobId: r.job_id as string,
    idx: r.idx as number,
    assistant: r.assistant as string,
    toolResults: r.tool_results as string,
    inputTokens: (r.input_tokens as number) ?? null,
    outputTokens: (r.output_tokens as number) ?? null,
    createdAt: r.created_at as number,
  };
}
