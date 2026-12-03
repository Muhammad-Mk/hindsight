import { normalize } from "@/lib/report";
import { isPro, load } from "@/lib/store";

// Unpaid reports show every company; the playbook, open gaps and pricing stay locked
// until the report is bought (€9) or the visitor has Pro.
export async function GET(_req: Request, { params }: RouteContext<"/api/report/[id]">) {
  const rec = await load((await params).id);
  if (!rec) return Response.json({ error: "Report not found" }, { status: 404 });
  const pro = await isPro();
  const report = normalize(rec.report);
  if (rec.paid || pro) return Response.json({ ...rec, report, paid: true, pro });

  const { verdict, summary, risk_score, top_killers, dead, winners } = report;
  return Response.json({ ...rec, pro, report: { verdict, summary, risk_score, top_killers, dead, winners } });
}
