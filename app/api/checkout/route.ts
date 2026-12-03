import { createCheckout } from "@/lib/creem";
import { load } from "@/lib/store";

export async function POST(req: Request) {
  const { id } = await req.json().catch(() => ({}));
  const rec = typeof id === "string" ? await load(id) : null;
  if (!rec) return Response.json({ error: "Report not found" }, { status: 404 });

  try {
    const appUrl = process.env.APP_URL ?? "http://localhost:3000";
    const url = await createCheckout(process.env.CREEM_PRODUCT_REPORT ?? "", rec.id, `${appUrl}/report/${rec.id}`);
    return Response.json({ url });
  } catch (e) {
    console.error(e);
    // Full details stay in the server log; the page gets the first line only.
    return Response.json({ error: (e as Error).message.split(": ")[0] }, { status: 502 });
  }
}
