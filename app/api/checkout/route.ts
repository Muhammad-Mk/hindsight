import { createCheckout } from "@/lib/creem";
import { load } from "@/lib/store";

export async function POST(req: Request) {
  const { id } = await req.json().catch(() => ({}));
  const rec = typeof id === "string" ? await load(id) : null;
  if (!rec) return Response.json({ error: "Report not found" }, { status: 404 });

  const missing = ["CREEM_API_KEY", "CREEM_PRODUCT_REPORT"].filter((k) => !process.env[k]);
  if (missing.length) return Response.json({ error: `Payments not set up: ${missing.join(" and ")} missing` }, { status: 500 });

  try {
    const appUrl = process.env.APP_URL ?? "http://localhost:3000";
    const url = await createCheckout(process.env.CREEM_PRODUCT_REPORT!, rec.id, `${appUrl}/report/${rec.id}`);
    return Response.json({ url });
  } catch (e) {
    console.error(e);
    const msg = (e as Error).message;
    // A 401/403 almost always means a live key against the test API (or the reverse).
    const hint = / (401|403):/.test(msg) ? "CREEM rejected the API key. Use a test-mode key (creem_test_…) with the test API" : msg.split(": ")[0];
    return Response.json({ error: hint }, { status: 502 });
  }
}
