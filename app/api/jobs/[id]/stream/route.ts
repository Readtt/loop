export const runtime = "nodejs";

import { getJob, getIterationsSince, getLogs } from "@/lib/db/jobs";

export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const url = new URL(req.url);
  let lastIdx = parseInt(url.searchParams.get("after") ?? "0", 10);

  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    async start(controller) {
      const send = (data: unknown) => {
        controller.enqueue(encoder.encode(`data: ${JSON.stringify(data)}\n\n`));
      };

      // Poll until job is terminal
      let done = false;
      while (!done) {
        const job = getJob(id);
        if (!job) {
          controller.close();
          return;
        }

        const newIterations = getIterationsSince(id, lastIdx);
        if (newIterations.length > 0) {
          lastIdx = newIterations[newIterations.length - 1].idx;
          send({ type: "iterations", data: newIterations });
        }

        const logs = getLogs(id);
        send({ type: "status", data: { status: job.status, summary: job.summary } });

        if (["succeeded", "failed", "errored"].includes(job.status)) {
          send({ type: "done", data: { job, logs } });
          done = true;
        }

        if (!done) {
          await new Promise((r) => setTimeout(r, 1500));
        }
      }
      controller.close();
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
    },
  });
}
