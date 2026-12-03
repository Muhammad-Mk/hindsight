import { currentUserId, unauthorized } from "@/lib/auth";
import { titleOf } from "@/lib/report";
import { listReports } from "@/lib/store";

export async function GET() {
  const userId = await currentUserId();
  if (!userId) return unauthorized();
  const rows = await listReports(userId);
  return Response.json(
    rows.map((r) => ({
      id: r.id,
      idea: titleOf(r.report, r.idea),
      region: r.region,
      createdAt: r.createdAt,
      verdict: r.report.verdict ?? "",
      risk: r.report.risk_score ?? 0,
      dead: r.report.dead.length,
      winners: r.report.winners.length,
    })),
  );
}
