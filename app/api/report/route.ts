import { getResearchSettings } from "@/lib/settings";
import { z } from "zod";
import { auth, unauthorized } from "@/lib/auth";
import { sendReportReady } from "@/lib/email";
import { buildReport, titleOf, type Progress } from "@/lib/report";
import { DAY, hit, LIMITS, spentTodayCents, tooMany } from "@/lib/limits";
import { activeSubscription, createReport } from "@/lib/store";

// Users with a research run in progress. NOTE: per process; move to the database if the app runs more than one instance.
const running = new Set<string>();

const Body = z.object({
  // No practical limit for people; the cap only stops abuse and runaway costs.
  idea: z.string().trim().min(3).max(5000),
  region: z.string().trim().max(60).optional(),
});

// Streams newline-delimited JSON progress events, ending with "done" (report id) or "error".
export async function POST(req: Request) {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return unauthorized();
  const email = session.user.email;
  const body = Body.safeParse(await req.json().catch(() => null));
  if (!body.success) return Response.json({ error: "Describe the idea in at least 3 characters (5,000 at most)." }, { status: 400 });

  const missing = ["KEENABLE_API_KEY", "ANTHROPIC_API_KEY"].filter((k) => !process.env[k]);
  if (missing.length) return Response.json({ error: `Server setup: ${missing.join(" and ")} not set` }, { status: 500 });

  if (running.has(userId))
    return Response.json({ error: "A report is already being researched for you. Please wait for it to finish." }, { status: 409 });
  if ((await spentTodayCents()) >= LIMITS.dailySpendCapCents)
    return Response.json({ error: "Hindsight is at capacity for today. Please try again tomorrow." }, { status: 503 });
  const pro = await activeSubscription(userId);
  const quota = await hit(`report:${userId}`, pro ? LIMITS.reportsPerDayPro : LIMITS.reportsPerDayFree, DAY);
  if (!quota.ok)
    return tooMany(
      pro
        ? `You've reached today's limit of ${quota.limit} reports. It resets at midnight UTC.`
        : `You've used your ${quota.limit} free reports for today. Go Pro for more, or come back tomorrow.`,
      quota.resetAt,
    );

  const { idea } = body.data;
  const region = body.data.region || "Worldwide";
  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      running.add(userId);
      // If the visitor closes the tab, keep building and saving the report; just stop sending updates.
      let left = false; // the visitor closed the tab mid-research
      const send = (e: Progress) => {
        try {
          controller.enqueue(encoder.encode(JSON.stringify(e) + "\n"));
        } catch {
          left = true;
        }
      };
      try {
        const { report, snapshots, usage } = await buildReport(idea, region, send, await getResearchSettings());
        const id = await createReport(userId, idea, region, report, snapshots, usage);
        send({ type: "done", id });
        if (left && email) await sendReportReady(email, titleOf(report, idea), id);
      } catch (e) {
        console.error(e);
        // Full details stay in the server log; the page gets the first line only.
        send({ type: "error", message: (e as Error).message.split(": ")[0] });
      }
      running.delete(userId);
      try {
        controller.close();
      } catch {}
    },
  });
  return new Response(stream, {
    headers: { "Content-Type": "application/x-ndjson", "Cache-Control": "no-cache, no-transform", "X-Accel-Buffering": "no" },
  });
}
