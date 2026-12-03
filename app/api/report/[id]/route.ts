import { load } from "@/lib/store";

// Unpaid reports show every company; the playbook, open gaps and pricing stay locked until payment.
export async function GET(_req: Request, { params }: RouteContext<"/api/report/[id]">) {
  const rec = await load((await params).id);
  if (!rec) return Response.json({ error: "Report not found" }, { status: 404 });
  if (rec.paid) return Response.json(rec);

  const { summary, dead, winners } = rec.report;
  return Response.json({ ...rec, report: { summary, dead, winners } });
}
