import { buildReport, type Progress } from "@/lib/report";
import { save } from "@/lib/store";

// Streams newline-delimited JSON progress events, ending with "done" (report id) or "error".
export async function POST(req: Request) {
  const { idea, region } = await req.json().catch(() => ({}));
  if (typeof idea !== "string" || idea.trim().length < 3 || idea.length > 200)
    return Response.json({ error: "Describe the idea in 3-200 characters." }, { status: 400 });

  const missing = ["KEENABLE_API_KEY", "ANTHROPIC_API_KEY"].filter((k) => !process.env[k]);
  if (missing.length) return Response.json({ error: `Server setup: ${missing.join(" and ")} not set` }, { status: 500 });

  const text = idea.trim();
  const market = typeof region === "string" && region.trim() ? region.trim().slice(0, 60) : "Worldwide";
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
        const id = crypto.randomUUID();
        const { report, snapshots } = await buildReport(text, market, send);
        await save({ id, idea: text, region: market, createdAt: new Date().toISOString(), paid: false, report, snapshots });
        send({ type: "done", id });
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
