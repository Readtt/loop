"use client";

import { useState } from "react";
import type { Iteration } from "@/lib/types";

interface ToolResultEntry {
  name: string;
  input: unknown;
  output: string;
  ms: number;
}

function parseToolResults(raw: string): ToolResultEntry[] {
  try {
    return JSON.parse(raw) as ToolResultEntry[];
  } catch {
    return [];
  }
}

export function IterationView({ iteration }: { iteration: Iteration }) {
  const [open, setOpen] = useState(false);
  const results = parseToolResults(iteration.toolResults);

  return (
    <div className="border-border border-b py-2 last:border-0">
      <button
        onClick={() => setOpen((p) => !p)}
        className="flex w-full items-center gap-2 text-left text-sm"
      >
        <span className="text-muted-foreground font-mono text-xs">#{iteration.idx}</span>
        <span className="font-medium">
          {results.map((r) => r.name).join(", ") || "—"}
        </span>
        {iteration.inputTokens != null && (
          <span className="text-muted-foreground ml-auto text-xs">
            {iteration.inputTokens}↑ {iteration.outputTokens}↓ tokens
          </span>
        )}
        <span className="text-muted-foreground text-xs">{open ? "▲" : "▼"}</span>
      </button>

      {open && (
        <div className="mt-2 flex flex-col gap-2 pl-6">
          {results.map((r, i) => (
            <div key={i} className="bg-muted rounded p-2 text-xs">
              <div className="font-mono font-semibold">
                {r.name}
                <span className="text-muted-foreground ml-2 font-normal">{r.ms}ms</span>
              </div>
              <pre className="mt-1 max-h-48 overflow-auto whitespace-pre-wrap break-all">
                {typeof r.output === "string" ? r.output : JSON.stringify(r.output, null, 2)}
              </pre>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
