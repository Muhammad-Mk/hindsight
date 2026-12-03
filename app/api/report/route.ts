import { buildReport } from "@/lib/report";
import { save } from "@/lib/store";

export async function POST(req: Request) {
  const { idea } = await req.json().catch(() => ({}));
  if (typeof idea !== "string" || idea.trim().length < 3 || idea.length > 200)
    return Response.json({ error: "Describe the idea in 3-200 characters." }, { status: 400 });

  const missing = ["KEENABLE_API_KEY", "ANTHROPIC_API_KEY"].filter((k) => !process.env[k]);
  if (missing.length) return Response.json({ error: `Server setup: ${missing.join(" and ")} not set` }, { status: 500 });

  try {
    const id = crypto.randomUUID();
    const { report, snapshots } = await buildReport(idea.trim());
    await save({ id, idea: idea.trim(), createdAt: new Date().toISOString(), paid: false, report, snapshots });
    return Response.json({ id });
  } catch (e) {
    console.error(e);
    // Full details stay in the server log; the page gets the first line only.
    return Response.json({ error: (e as Error).message.split(": ")[0] }, { status: 502 });
  }
}
