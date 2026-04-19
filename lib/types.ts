export type JobStatus =
  | "queued"
  | "running"
  | "succeeded"
  | "failed"
  | "errored";

export type LogLevel = "info" | "warn" | "error";

export interface Job {
  id: string;
  repoUrl: string;
  goal: string;
  status: JobStatus;
  summary: string | null;
  diff: string | null;
  createdAt: number;
  startedAt: number | null;
  endedAt: number | null;
}

export interface Iteration {
  id: string;
  jobId: string;
  idx: number;
  /** JSON-serialised Claude content blocks */
  assistant: string;
  /** JSON-serialised [{ name, input, output, ms }] */
  toolResults: string;
  inputTokens: number | null;
  outputTokens: number | null;
  createdAt: number;
}

export interface Log {
  id: number;
  jobId: string;
  level: LogLevel;
  message: string;
  createdAt: number;
}
