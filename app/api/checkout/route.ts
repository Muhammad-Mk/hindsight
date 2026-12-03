import { z } from "zod";
import { auth, unauthorized } from "@/lib/auth";
import { createCheckout } from "@/lib/creem";
import { HOUR, hit, tooMany } from "@/lib/limits";
import { activeSubscription, canView, createOrder, getReport } from "@/lib/store";

const Body = z.object({ plan: z.enum(["report", "pro"]).default("report"), id: z.string().max(64).optional() });

// plan "report": €9 unlock for one report. plan "pro": €49/month, every report unlocked.
export async function POST(req: Request) {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return unauthorized();
  const limit = await hit(`checkout:${userId}`, 20, HOUR);
  if (!limit.ok) return tooMany("Too many checkout attempts. Please wait a few minutes.", limit.resetAt);
  const body = Body.safeParse(await req.json().catch(() => null));
  if (!body.success) return Response.json({ error: "Invalid request" }, { status: 400 });
  const { plan, id } = body.data;

  const row = id ? await getReport(id) : null;
  if (id && (!row || !canView(row, userId))) return Response.json({ error: "Report not found" }, { status: 404 });
  if (plan === "report" && !row) return Response.json({ error: "Report not found" }, { status: 404 });
  if (plan === "pro" && (await activeSubscription(userId))) return Response.json({ error: "You already have Pro." }, { status: 409 });

  const productVar = plan === "pro" ? "CREEM_PRODUCT_PRO" : "CREEM_PRODUCT_REPORT";
  const missing = ["CREEM_API_KEY", productVar].filter((k) => !process.env[k]);
  if (missing.length) return Response.json({ error: `Payments not set up: ${missing.join(" and ")} missing` }, { status: 500 });

  try {
    const orderId = await createOrder(userId, plan, row?.id ?? null);
    const appUrl = process.env.APP_URL ?? "http://localhost:3000";
    const back = `${appUrl}${row ? `/report/${row.id}` : "/billing"}?order=${orderId}`;
    const url = await createCheckout(process.env[productVar]!, orderId, back, session.user?.email);
    return Response.json({ url });
  } catch (e) {
    console.error(e);
    const msg = (e as Error).message;
    // A 401/403 almost always means a live key against the test API (or the reverse).
    const hint = / (401|403):/.test(msg) ? "CREEM rejected the API key. Use a test-mode key (creem_test_…) with the test API" : msg.split(": ")[0];
    return Response.json({ error: hint }, { status: 502 });
  }
}
