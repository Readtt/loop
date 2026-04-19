"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";

export function DiffView({ diff }: { diff: string }) {
  const [show, setShow] = useState(false);

  if (!diff || diff.trim() === "") {
    return <p className="text-muted-foreground text-xs">No file changes.</p>;
  }

  return (
    <div>
      <Button variant="outline" size="sm" onClick={() => setShow((p) => !p)}>
        {show ? "Hide diff" : "Show diff"}
      </Button>
      {show && (
        <pre className="bg-muted mt-2 max-h-[600px] overflow-auto rounded p-3 font-mono text-xs leading-relaxed whitespace-pre">
          {diff.split("\n").map((line, i) => (
            <span
              key={i}
              className={
                line.startsWith("+")
                  ? "text-green-600 dark:text-green-400"
                  : line.startsWith("-")
                    ? "text-red-600 dark:text-red-400"
                    : line.startsWith("@@")
                      ? "text-blue-600 dark:text-blue-400"
                      : ""
              }
            >
              {line}
              {"\n"}
            </span>
          ))}
        </pre>
      )}
    </div>
  );
}
