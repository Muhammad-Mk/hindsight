import { load } from "@/lib/store";

// Unpaid reports return only the teaser: the first dead company, its snapshot and the first winner.
export async function GET(_req: Request, { params }: RouteContext<"/api/report/[id]">) {
  const rec = await load((await params).id);
  if (!rec) return Response.json({ error: "Report not found" }, { status: 404 });
  if (rec.paid) return Response.json(rec);

  const { report, snapshots } = rec;
  return Response.json({
    ...rec,
    snapshots: snapshots.slice(0, 1),
    report: { summary: report.summary, dead: report.dead.slice(0, 1), winners: report.winners.slice(0, 1) },
    locked: { dead: Math.max(0, report.dead.length - 1), winners: Math.max(0, report.winners.length - 1) },
  });
}
