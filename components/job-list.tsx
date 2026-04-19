import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { Job, JobStatus } from "@/lib/types";

const STATUS_VARIANT: Record<JobStatus, "default" | "secondary" | "destructive" | "outline"> = {
  queued: "secondary",
  running: "default",
  succeeded: "default",
  failed: "destructive",
  errored: "destructive",
};

const STATUS_LABEL: Record<JobStatus, string> = {
  queued: "queued",
  running: "running…",
  succeeded: "succeeded",
  failed: "failed",
  errored: "errored",
};

export function JobList({ jobs }: { jobs: Job[] }) {
  if (jobs.length === 0) {
    return (
      <p className="text-muted-foreground text-sm">
        No jobs yet. Submit one above to get started.
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      {jobs.map((job) => (
        <Link key={job.id} href={`/jobs/${job.id}`}>
          <Card className="hover:bg-accent/40 cursor-pointer transition-colors">
            <CardHeader className="pb-1">
              <div className="flex items-center justify-between gap-2">
                <CardTitle className="truncate text-sm font-medium">{job.repoUrl}</CardTitle>
                <Badge variant={STATUS_VARIANT[job.status]} className="shrink-0 text-xs">
                  {STATUS_LABEL[job.status]}
                </Badge>
              </div>
            </CardHeader>
            <CardContent>
              <p className="text-muted-foreground line-clamp-2 text-xs">{job.goal}</p>
              <p className="text-muted-foreground mt-1 text-xs">
                {new Date(job.createdAt).toLocaleString()}
              </p>
            </CardContent>
          </Card>
        </Link>
      ))}
    </div>
  );
}
