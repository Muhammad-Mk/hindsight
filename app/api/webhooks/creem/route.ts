import { verifySignature } from "@/lib/creem";
import { load, loadSub, save, saveSub } from "@/lib/store";

export async function POST(req: Request) {
  const raw = await req.text();
  if (!verifySignature(raw, req.headers.get("creem-signature")))
    return Response.json({ error: "Bad signature" }, { status: 401 });

  const { eventType, object } = JSON.parse(raw);
  const requestId: string = object?.request_id ?? object?.metadata?.reportId ?? object?.metadata?.proToken ?? "";

  if (eventType === "checkout.completed") {
    // request_id is either a report id (€9 unlock) or a Pro token (subscription).
    const rec = await load(requestId);
    if (rec && !rec.paid) await save({ ...rec, paid: true });
    const sub = rec ? null : await loadSub(requestId);
    const subscriptionId = typeof object?.subscription === "string" ? object.subscription : object?.subscription?.id;
    if (sub) await saveSub({ ...sub, status: "active", subscriptionId: subscriptionId ?? sub.subscriptionId });
  }

  // Subscription ended: turn the Pro pass off. Checkout metadata (proToken) is carried onto the subscription.
  if (["subscription.canceled", "subscription.expired", "subscription.unpaid"].includes(eventType)) {
    const sub = await loadSub(object?.metadata?.proToken ?? "");
    if (sub) await saveSub({ ...sub, status: "inactive" });
  }
  if (["subscription.active", "subscription.paid"].includes(eventType)) {
    const sub = await loadSub(object?.metadata?.proToken ?? "");
    if (sub && sub.status !== "active") await saveSub({ ...sub, status: "active", subscriptionId: object?.id ?? sub.subscriptionId });
  }
  return Response.json({ ok: true });
}
