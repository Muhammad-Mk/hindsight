import { verifySignature } from "@/lib/creem";
import { load, save } from "@/lib/store";

export async function POST(req: Request) {
  const raw = await req.text();
  if (!verifySignature(raw, req.headers.get("creem-signature")))
    return Response.json({ error: "Bad signature" }, { status: 401 });

  const event = JSON.parse(raw);
  if (event.eventType === "checkout.completed") {
    const rec = await load(event.object?.request_id ?? event.object?.metadata?.reportId ?? "");
    if (rec && !rec.paid) await save({ ...rec, paid: true });
  }
  return Response.json({ ok: true });
}
