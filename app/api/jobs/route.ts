export const runtime = "nodejs";

import { NextResponse } from "next/server";
import { z } from "zod";
import { createJob, listJobs } from "@/lib/db/jobs";
import { runJob } from "@/lib/loop/orchestrator";

const Body = z.object({
  repoUrl: z.string().url(),
  goal: z.string().min(5, "Goal must be at least 5 characters"),
});

export async function POST(req: Request) {
  let body: z.infer<typeof Body>;
  try {
    body = Body.parse(await req.json());
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 400 });
  }

  const id = createJob({ repoUrl: body.repoUrl, goal: body.goal });
  // fire-and-forget — errors are caught inside runJob
  void runJob(id).catch(() => {});
  return NextResponse.json({ id }, { status: 202 });
}

export async function GET() {
  return NextResponse.json(listJobs());
}
