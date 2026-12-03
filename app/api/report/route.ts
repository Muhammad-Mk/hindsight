import { z } from "zod";
import { currentUserId, unauthorized } from "@/lib/auth";
import { buildReport, type Progress } from "@/lib/report";
import { createReport } from "@/lib/store";

const Body = z.object({
  idea: z.string().trim().min(3).max(200),
  region: z.string().trim().max(60).optional(),
});

// Streams newline-delimited JSON progress events, ending with "done" (report id) or "error".
export async function POST(req: Request) {
  const userId = await currentUserId();
  if (!userId) return unauthorized();
  const body = Body.safeParse(await req.json().catch(() => null));
  if (!body.success) return Response.json({ error: "Describe the idea in 3-200 characters." }, { status: 400 });

  const missing = ["KEENABLE_API_KEY", "ANTHROPIC_API_KEY"].filter((k) => !process.env[k]);
  if (missing.length) return Response.json({ error: `Server setup: ${missing.join(" and ")} not set` }, { status: 500 });

  const { idea } = body.data;
  const region = body.data.region || "Worldwide";
  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      // If the visitor closes the tab, keep building and saving the report; just stop sending updates.
      const send = (e: Progress) => {
        try {
          controller.enqueue(encoder.encode(JSON.stringify(e) + "\n"));
        } catch {}
      };
      try {
        const { report, snapshots } = await buildReport(idea, region, send);
        send({ type: "done", id: await createReport(userId, idea, region, report, snapshots) });
      } catch (e) {
        console.error(e);
        // Full details stay in the server log; the page gets the first line only.
        send({ type: "error", message: (e as Error).message.split(": ")[0] });
      }
      try {
        controller.close();
      } catch {}
    },
  });
  return new Response(stream, {
    headers: { "Content-Type": "application/x-ndjson", "Cache-Control": "no-cache, no-transform", "X-Accel-Buffering": "no" },
  });
}
