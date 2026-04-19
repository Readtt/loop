"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { IterationView } from "@/components/iteration-view";
import { DiffView } from "@/components/diff-view";
import type { Job, Iteration, JobStatus, Log } from "@/lib/types";

const STATUS_VARIANT: Record<JobStatus, "default" | "secondary" | "destructive" | "outline"> = {
  queued: "secondary",
  running: "default",
  succeeded: "default",
  failed: "destructive",
  errored: "destructive",
};

export default function JobDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const [id, setId] = useState<string | null>(null);
  const [job, setJob] = useState<Job | null>(null);
  const [iterations, setIterations] = useState<Iteration[]>([]);
  const [logs, setLogs] = useState<Log[]>([]);
  const esRef = useRef<EventSource | null>(null);

  useEffect(() => {
    params.then(({ id }) => setId(id));
  }, [params]);

  useEffect(() => {
    if (!id) return;

    // Initial fetch
    fetch(`/api/jobs/${id}`)
      .then((r) => r.json())
      .then((data: { job: Job; iterations: Iteration[]; logs: Log[] }) => {
        setJob(data.job);
        setIterations(data.iterations);
        setLogs(data.logs);
      });

    // SSE stream
    const after = 0;
    const es = new EventSource(`/api/jobs/${id}/stream?after=${after}`);
    esRef.current = es;

    es.onmessage = (evt) => {
      const msg = JSON.parse(evt.data) as {
        type: string;
        data: unknown;
      };
      if (msg.type === "iterations") {
        setIterations((prev) => [...prev, ...(msg.data as Iteration[])]);
      }
      if (msg.type === "status") {
        const { status, summary } = msg.data as { status: JobStatus; summary: string };
        setJob((prev) => (prev ? { ...prev, status, summary } : prev));
      }
      if (msg.type === "done") {
        const { job: finalJob, logs: finalLogs } = msg.data as { job: Job; logs: Log[] };
        setJob(finalJob);
        setLogs(finalLogs);
        es.close();
      }
    };

    return () => {
      es.close();
    };
  }, [id]);

  if (!job) {
    return (
      <main className="mx-auto max-w-2xl px-4 py-10">
        <p className="text-muted-foreground text-sm">Loading…</p>
      </main>
    );
  }

  const terminalStatuses = ["succeeded", "failed", "errored"];
  const isRunning = !terminalStatuses.includes(job.status);

  return (
    <main className="mx-auto max-w-2xl px-4 py-10">
      <Link href="/" className="text-muted-foreground mb-6 block text-xs hover:underline">
        ← All jobs
      </Link>

      <div className="mb-1 flex items-start justify-between gap-3">
        <h1 className="font-mono text-sm font-medium break-all">{job.repoUrl}</h1>
        <Badge variant={STATUS_VARIANT[job.status]} className="shrink-0">
          {isRunning ? "running…" : job.status}
        </Badge>
      </div>
      <p className="text-muted-foreground mb-6 text-sm">{job.goal}</p>

      {job.summary && (
        <div className="bg-muted mb-6 rounded p-3 text-sm">
          <span className="font-medium">Summary: </span>
          {job.summary}
        </div>
      )}

      <Separator className="mb-4" />

      <h2 className="mb-3 text-sm font-medium">
        Iterations {isRunning && <span className="text-muted-foreground">(live)</span>}
      </h2>

      {iterations.length === 0 ? (
        <p className="text-muted-foreground text-xs">
          {isRunning ? "Waiting for first iteration…" : "No iterations recorded."}
        </p>
      ) : (
        <div className="border-border rounded border">
          {iterations.map((it) => (
            <IterationView key={it.id} iteration={it} />
          ))}
        </div>
      )}

      {!isRunning && job.diff !== null && (
        <>
          <Separator className="my-6" />
          <h2 className="mb-3 text-sm font-medium">Code changes</h2>
          <DiffView diff={job.diff} />
        </>
      )}

      {logs.length > 0 && (
        <>
          <Separator className="my-6" />
          <h2 className="mb-3 text-sm font-medium">Logs</h2>
          <div className="bg-muted max-h-48 overflow-auto rounded p-3 font-mono text-xs">
            {logs.map((l) => (
              <div
                key={l.id}
                className={
                  l.level === "error"
                    ? "text-red-600 dark:text-red-400"
                    : l.level === "warn"
                      ? "text-yellow-600 dark:text-yellow-400"
                      : ""
                }
              >
                <span className="text-muted-foreground">
                  {new Date(l.createdAt).toLocaleTimeString()}
                </span>{" "}
                [{l.level}] {l.message}
              </div>
            ))}
          </div>
        </>
      )}
    </main>
  );
}
