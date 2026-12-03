import { auth, currentUserId, unauthorized } from "@/lib/auth";
import { normalize } from "@/lib/report";
import { activeSubscription, canView, deleteReport, getReport, reportUnlocked } from "@/lib/store";

// Every company is visible in the preview; the playbook, open gaps and pricing need the report
// bought (€9) or Pro. Reports are private to their owner.
export async function GET(_req: Request, { params }: RouteContext<"/api/report/[id]">) {
  const session = await auth();
  const userId = session?.user?.id ?? null;
  const admin = !!session?.user?.isAdmin;
  const row = await getReport((await params).id);
  if (!row || !(admin || canView(row, userId))) return Response.json({ error: "Report not found" }, { status: 404 });

  const [unlocked, pro] = await Promise.all([reportUnlocked(row, userId), userId ? activeSubscription(userId) : null]);
  const paid = unlocked || admin;
  const report = normalize(row.report);
  const { title, verdict, summary, risk_score, top_killers, dead, winners } = report;
  return Response.json({
    id: row.id,
    idea: row.idea,
    region: row.region,
    createdAt: row.createdAt,
    owner: row.userId === userId,
    signedIn: !!userId,
    paid,
    pro: !!pro,
    snapshots: row.snapshots,
    report: paid ? report : { title, verdict, summary, risk_score, top_killers, dead, winners },
  });
}

export async function DELETE(_req: Request, { params }: RouteContext<"/api/report/[id]">) {
  const userId = await currentUserId();
  if (!userId) return unauthorized();
  const ok = await deleteReport(userId, (await params).id);
  return ok ? Response.json({ ok: true }) : Response.json({ error: "Report not found" }, { status: 404 });
}
