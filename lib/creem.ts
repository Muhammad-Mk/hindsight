import { createHmac, timingSafeEqual } from "node:crypto";

// Test mode: https://test-api.creem.io/v1, live: https://api.creem.io/v1 (keys are not interchangeable).
const BASE = process.env.CREEM_API_BASE ?? "https://test-api.creem.io/v1";

// requestId ties the payment to what it buys: a report id (one-time) or a Pro token (subscription).
export async function createCheckout(productId: string, requestId: string, successUrl: string, metadata: Record<string, string>): Promise<string> {
  const res = await fetch(`${BASE}/checkouts`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-api-key": process.env.CREEM_API_KEY ?? "" },
    body: JSON.stringify({ product_id: productId, request_id: requestId, success_url: successUrl, metadata }),
  });
  if (!res.ok) throw new Error(`CREEM checkout ${res.status}: ${await res.text()}`);
  return (await res.json()).checkout_url;
}

// creem-signature = hex HMAC-SHA256 of the raw body, keyed with the webhook secret.
export function verifySignature(rawBody: string, signature: string | null): boolean {
  const secret = process.env.CREEM_WEBHOOK_SECRET;
  if (!secret || !signature) return false;
  const expected = Buffer.from(createHmac("sha256", secret).update(rawBody).digest("hex"));
  const given = Buffer.from(signature);
  return given.length === expected.length && timingSafeEqual(given, expected);
}

// Fallback for when the webhook can't reach us (e.g. local dev): ask CREEM whether this checkout
// completed for this request. Matching request_id stops one payment unlocking something else.
// Returns the completed checkout, or null.
export async function checkoutPaid(checkoutId: string, requestId: string): Promise<{ subscriptionId?: string } | null> {
  const res = await fetch(`${BASE}/checkouts?checkout_id=${encodeURIComponent(checkoutId)}`, {
    headers: { "x-api-key": process.env.CREEM_API_KEY ?? "" },
  });
  if (!res.ok) {
    console.warn(`CREEM checkout lookup ${res.status}: ${await res.text()}`);
    return null;
  }
  const c = await res.json();
  if (c.status !== "completed" || c.request_id !== requestId) return null;
  return { subscriptionId: typeof c.subscription === "string" ? c.subscription : c.subscription?.id };
}
