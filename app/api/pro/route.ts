import { cookies } from "next/headers";
import { checkoutPaid } from "@/lib/creem";
import { isPro, loadSub, PRO_COOKIE, saveSub } from "@/lib/store";

export async function GET() {
  return Response.json({ pro: await isPro() });
}

// Called when the buyer returns from the Pro checkout with ?pro=<token>&checkout_id=...
// Activates the subscription (unless the webhook already did) and stores the pass in a cookie.
export async function POST(req: Request) {
  const { token, checkout_id } = await req.json().catch(() => ({}));
  const sub = typeof token === "string" ? await loadSub(token) : null;
  if (!sub) return Response.json({ error: "Unknown Pro pass" }, { status: 404 });

  if (sub.status !== "active" && typeof checkout_id === "string") {
    const paid = await checkoutPaid(checkout_id, sub.token);
    if (paid) await saveSub({ ...sub, status: "active", subscriptionId: paid.subscriptionId ?? sub.subscriptionId });
  }
  const active = (await loadSub(sub.token))?.status === "active";
  if (active)
    (await cookies()).set(PRO_COOKIE, sub.token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24 * 400,
    });
  return Response.json({ pro: active });
}
