import { createHmac, timingSafeEqual } from "node:crypto";
import type { PaidCheckout } from "./store";

// Test mode: https://test-api.creem.io/v1, live: https://api.creem.io/v1 (keys are not interchangeable).
const BASE = process.env.CREEM_API_BASE ?? "https://test-api.creem.io/v1";
const headers = () => ({ "Content-Type": "application/json", "x-api-key": process.env.CREEM_API_KEY ?? "" });

// requestId is our order id, so every CREEM payment maps back to exactly one order.
export async function createCheckout(productId: string, requestId: string, successUrl: string, email: string | null | undefined) {
  const res = await fetch(`${BASE}/checkouts`, {
    method: "POST",
    headers: headers(),
    body: JSON.stringify({
      product_id: productId,
      request_id: requestId,
      success_url: successUrl,
      metadata: { orderId: requestId },
      ...(email ? { customer: { email } } : {}),
    }),
  });
  if (!res.ok) throw new Error(`CREEM checkout ${res.status}: ${await res.text()}`);
  return (await res.json()).checkout_url as string;
}

// creem-signature = hex HMAC-SHA256 of the raw body, keyed with the webhook secret.
export function verifySignature(rawBody: string, signature: string | null): boolean {
  const secret = process.env.CREEM_WEBHOOK_SECRET;
  if (!secret || !signature) return false;
  const expected = Buffer.from(createHmac("sha256", secret).update(rawBody).digest("hex"));
  const given = Buffer.from(signature);
  return given.length === expected.length && timingSafeEqual(given, expected);
}

const idOf = (v: unknown) => (typeof v === "string" ? v : (v as { id?: string } | null)?.id);
const dateOf = (v: unknown) => (v ? new Date(v as string) : undefined);

// A subscription object as CREEM sends it (in webhooks or nested in a checkout).
export function parseSubscription(s: unknown) {
  if (!s || typeof s !== "object") return undefined;
  const o = s as Record<string, unknown>;
  const id = idOf(o);
  if (!id) return undefined;
  return {
    id,
    status: String(o.status ?? "active"),
    currentPeriodEnd: dateOf(o.current_period_end_date),
    canceledAt: dateOf(o.canceled_at),
  };
}

// A completed checkout (webhook object or API lookup) in our shape.
export function parseCheckout(c: Record<string, unknown>): PaidCheckout {
  const order = (c.order ?? {}) as Record<string, unknown>;
  return {
    checkoutId: String(c.id),
    orderId: idOf(c.order),
    amount: typeof order.amount === "number" ? order.amount : undefined,
    currency: typeof order.currency === "string" ? order.currency : undefined,
    customerId: idOf(c.customer),
    subscription: parseSubscription(c.subscription),
  };
}

// Fallback for when the webhook hasn't arrived yet: ask CREEM whether this checkout completed
// for this order. Matching request_id stops one payment unlocking something else.
export async function completedCheckout(checkoutId: string, requestId: string): Promise<PaidCheckout | null> {
  const res = await fetch(`${BASE}/checkouts?checkout_id=${encodeURIComponent(checkoutId)}`, { headers: headers() });
  if (!res.ok) {
    console.warn(`CREEM checkout lookup ${res.status}: ${await res.text()}`);
    return null;
  }
  const c = await res.json();
  if (c.status !== "completed" || c.request_id !== requestId) return null;
  return parseCheckout(c);
}

// CREEM-hosted page where a customer manages their subscription, invoices and payment method.
export async function customerPortalLink(customerId: string): Promise<string> {
  const res = await fetch(`${BASE}/customers/billing`, {
    method: "POST",
    headers: headers(),
    body: JSON.stringify({ customer_id: customerId }),
  });
  if (!res.ok) throw new Error(`CREEM portal ${res.status}: ${await res.text()}`);
  return (await res.json()).customer_portal_link as string;
}
