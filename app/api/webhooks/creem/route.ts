import { parseCheckout, parseSubscription, verifySignature } from "@/lib/creem";
import { getOrder, markOrderPaid, subscriptionExists, updateSubscription, upsertSubscription } from "@/lib/store";

// CREEM → us. Signature-checked, idempotent (CREEM retries), and always answers 2xx once verified
// so a bad event isn't retried forever.
export async function POST(req: Request) {
  const raw = await req.text();
  if (!verifySignature(raw, req.headers.get("creem-signature"))) return Response.json({ error: "Bad signature" }, { status: 401 });

  try {
    const { eventType, object } = JSON.parse(raw);
    const orderId: string = object?.request_id ?? object?.metadata?.orderId ?? "";

    if (eventType === "checkout.completed" && orderId) await markOrderPaid(orderId, parseCheckout(object));

    if (typeof eventType === "string" && eventType.startsWith("subscription.")) {
      const sub = parseSubscription(object);
      if (sub) {
        if (await subscriptionExists(sub.id)) await updateSubscription(sub.id, sub.status, sub.currentPeriodEnd, sub.canceledAt);
        else {
          // First we hear of it: attach it to the user who placed the Pro order.
          const order = orderId ? await getOrder(orderId) : null;
          if (order?.kind === "pro") await upsertSubscription(order.userId, sub);
        }
      }
    }
  } catch (e) {
    console.error("webhook handling failed", e);
  }
  return Response.json({ ok: true });
}
