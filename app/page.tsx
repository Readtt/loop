export const runtime = "nodejs";
export const dynamic = "force-dynamic";

import { JobForm } from "@/components/job-form";
import { JobList } from "@/components/job-list";
import { listJobs } from "@/lib/db/jobs";

export default function DashboardPage() {
  const jobs = listJobs();

  return (
    <main className="mx-auto max-w-2xl px-4 py-10">
      <h1 className="mb-1 text-xl font-semibold">Loop</h1>
      <p className="text-muted-foreground mb-8 text-sm">
        Autonomous debugging &amp; testing agent
      </p>

      <div className="mb-8">
        <JobForm />
      </div>

      <h2 className="mb-3 text-sm font-medium">Jobs</h2>
      <JobList jobs={jobs} />
    </main>
  );
}
