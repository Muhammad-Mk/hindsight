import { desc, eq, ilike, or, sql } from "drizzle-orm";
import { listParams, PAGE_SIZE } from "@/lib/admin";
import { adminSession, notFound } from "@/lib/auth";
import { db, reports, users } from "@/lib/db";

// Every research run: what was searched, for which market, by whom, and whether it was unlocked.
export async function GET(req: Request) {
  if (!(await adminSession())) return notFound();
  const { q, like, offset } = listParams(req);
  const rows = await db
    .select({
      id: reports.id,
      idea: sql<string>`coalesce(${reports.report}->>'title', ${reports.idea})`,
      region: reports.region,
      createdAt: reports.createdAt,
      email: users.email,
      risk: sql<number | null>`(${reports.report}->>'risk_score')::int`,
      verdict: sql<string | null>`${reports.report}->>'verdict'`,
      unlocked: sql<boolean>`"report"."legacyUnlocked" or exists (select 1 from "order" o where o."reportId" = "report"."id" and o.status = 'paid')`,
    })
    .from(reports)
    .leftJoin(users, eq(users.id, reports.userId))
    .where(q ? or(ilike(reports.idea, like), ilike(reports.region, like), ilike(users.email, like)) : undefined)
    .orderBy(desc(reports.createdAt))
    .limit(PAGE_SIZE + 1)
    .offset(offset);
  return Response.json({ rows: rows.slice(0, PAGE_SIZE), more: rows.length > PAGE_SIZE });
}
