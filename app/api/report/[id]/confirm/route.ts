import { checkoutPaid } from "@/lib/creem";
import { load, save } from "@/lib/store";

// Called when the buyer returns from CREEM checkout with ?checkout_id=...
export async function POST(req: Request, { params }: RouteContext<"/api/report/[id]/confirm">) {
  const rec = await load((await params).id);
  if (!rec) return Response.json({ error: "Report not found" }, { status: 404 });
  const { checkout_id } = await req.json().catch(() => ({}));
  if (!rec.paid && typeof checkout_id === "string" && (await checkoutPaid(checkout_id, rec.id))) await save({ ...rec, paid: true });
  return Response.json({ paid: rec.paid || (await load(rec.id))?.paid === true });
}
