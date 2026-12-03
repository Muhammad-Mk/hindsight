import { sql } from "drizzle-orm";
import { db } from "@/lib/db";

// For uptime monitors: 200 when the app and its database answer, 503 otherwise. No details leak.
export async function GET() {
  try {
    await db.execute(sql`select 1`);
    return Response.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return Response.json({ ok: false }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}
