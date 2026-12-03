import { z } from "zod";
import { currentUserId, unauthorized } from "@/lib/auth";
import { completedCheckout } from "@/lib/creem";
import { HOUR, hit, tooMany } from "@/lib/limits";
import { getOrder, markOrderPaid } from "@/lib/store";

const Body = z.object({ order: z.string().max(64), checkout_id: z.string().max(128) });

// Called when the buyer returns from CREEM (?order=…&checkout_id=…). The webhook usually gets there
// first; this makes the unlock instant either way. CREEM is asked directly, never trusted from the URL.
export async function POST(req: Request) {
  const userId = await currentUserId();
  if (!userId) return unauthorized();
  const limit = await hit(`confirm:${userId}`, 60, HOUR);
  if (!limit.ok) return tooMany("Too many requests. Please wait a few minutes.", limit.resetAt);
  const body = Body.safeParse(await req.json().catch(() => null));
  if (!body.success) return Response.json({ error: "Invalid request" }, { status: 400 });

  const order = await getOrder(body.data.order);
  if (!order || order.userId !== userId) return Response.json({ error: "Order not found" }, { status: 404 });
  if (order.status !== "paid") {
    const paid = await completedCheckout(body.data.checkout_id, order.id);
    if (paid) await markOrderPaid(order.id, paid);
  }
  const fresh = await getOrder(order.id);
  return Response.json({ paid: fresh?.status === "paid", kind: order.kind });
}
