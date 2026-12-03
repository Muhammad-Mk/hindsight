import { createCheckout } from "@/lib/creem";
import { load, saveSub } from "@/lib/store";

// plan "report": €9 unlock for one report. plan "pro": €49/month, every report unlocked.
export async function POST(req: Request) {
  const { id, plan = "report" } = await req.json().catch(() => ({}));
  const rec = typeof id === "string" ? await load(id) : null;
  if (plan === "report" && !rec) return Response.json({ error: "Report not found" }, { status: 404 });

  const productVar = plan === "pro" ? "CREEM_PRODUCT_PRO" : "CREEM_PRODUCT_REPORT";
  const missing = ["CREEM_API_KEY", productVar].filter((k) => !process.env[k]);
  if (missing.length) return Response.json({ error: `Payments not set up: ${missing.join(" and ")} missing` }, { status: 500 });

  const appUrl = process.env.APP_URL ?? "http://localhost:3000";
  const back = rec ? `${appUrl}/report/${rec.id}` : appUrl;
  try {
    if (plan === "pro") {
      const token = crypto.randomUUID();
      await saveSub({ token, status: "pending", createdAt: new Date().toISOString() });
      const url = await createCheckout(process.env.CREEM_PRODUCT_PRO!, token, `${back}?pro=${token}`, { proToken: token });
      return Response.json({ url });
    }
    const url = await createCheckout(process.env.CREEM_PRODUCT_REPORT!, rec!.id, back, { reportId: rec!.id });
    return Response.json({ url });
  } catch (e) {
    console.error(e);
    const msg = (e as Error).message;
    // A 401/403 almost always means a live key against the test API (or the reverse).
    const hint = / (401|403):/.test(msg) ? "CREEM rejected the API key. Use a test-mode key (creem_test_…) with the test API" : msg.split(": ")[0];
    return Response.json({ error: hint }, { status: 502 });
  }
}
