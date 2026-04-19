export const runtime = "nodejs";

import { NextResponse } from "next/server";
import { getJob, getIterations, getLogs } from "@/lib/db/jobs";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const job = getJob(id);
  if (!job) return NextResponse.json({ error: "not found" }, { status: 404 });

  const iterations = getIterations(id);
  const logs = getLogs(id);
  return NextResponse.json({ job, iterations, logs });
}
