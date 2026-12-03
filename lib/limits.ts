import { gte, lt, sql } from "drizzle-orm";
import { db, rateLimits, reports } from "./db";

const num = (v: string | undefined, fallback: number) => (v && Number.isFinite(Number(v)) ? Number(v) : fallback);

// Tunable from the server's environment without a code change.
export const LIMITS = {
  reportsPerDayFree: num(process.env.REPORTS_PER_DAY_FREE, 3),
  reportsPerDayPro: num(process.env.REPORTS_PER_DAY_PRO, 30),
  dailySpendCapCents: num(process.env.DAILY_SPEND_CAP_USD, 50) * 100,
};

// List prices used to estimate what each report cost (US cents).
const PRICE = { inputPerMTok: 400, outputPerMTok: 2000, keenablePerRequest: 0.4 };
export const costCents = (inputTokens: number, outputTokens: number, keenableRequests: number) =>
  Math.round((inputTokens * PRICE.inputPerMTok + outputTokens * PRICE.outputPerMTok) / 1_000_000 + keenableRequests * PRICE.keenablePerRequest);

// Fixed-window counter. Every call counts as one hit; `ok` is false once the window's limit is passed.
export async function hit(key: string, limit: number, windowSeconds: number) {
  const windowMs = windowSeconds * 1000;
  const windowStart = new Date(Math.floor(Date.now() / windowMs) * windowMs);
  const [row] = await db
    .insert(rateLimits)
    .values({ key, windowStart, count: 1 })
    .onConflictDoUpdate({ target: [rateLimits.key, rateLimits.windowStart], set: { count: sql`${rateLimits.count} + 1` } })
    .returning({ count: rateLimits.count });
  // Occasionally clear windows older than two days so the table stays small.
  if (Math.random() < 0.01) await db.delete(rateLimits).where(lt(rateLimits.windowStart, new Date(Date.now() - 2 * 86_400_000)));
  return { ok: row.count <= limit, used: row.count, limit, resetAt: new Date(windowStart.getTime() + windowMs) };
}

// Read a counter without adding to it (for showing "2 of 3 left today").
export async function peek(key: string, windowSeconds: number) {
  const windowMs = windowSeconds * 1000;
  const windowStart = new Date(Math.floor(Date.now() / windowMs) * windowMs);
  const row = await db.query.rateLimits.findFirst({
    where: (r, { and, eq }) => and(eq(r.key, key), eq(r.windowStart, windowStart)),
  });
  return { used: row?.count ?? 0, resetAt: new Date(windowStart.getTime() + windowMs) };
}

export function tooMany(message: string, resetAt: Date) {
  const retry = Math.max(1, Math.ceil((resetAt.getTime() - Date.now()) / 1000));
  return Response.json({ error: message, retryAfter: retry }, { status: 429, headers: { "Retry-After": String(retry) } });
}

// What all research has cost us since midnight UTC, against the daily safety cap.
export async function spentTodayCents() {
  const midnight = new Date();
  midnight.setUTCHours(0, 0, 0, 0);
  const [row] = await db
    .select({ total: sql<number>`coalesce(sum(${reports.costCents}), 0)`.mapWith(Number) })
    .from(reports)
    .where(gte(reports.createdAt, midnight));
  return row.total;
}

export const DAY = 86_400;
export const HOUR = 3_600;
