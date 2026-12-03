import { desc, eq, ilike, or } from "drizzle-orm";
import { listParams, PAGE_SIZE } from "@/lib/admin";
import { adminSession, notFound } from "@/lib/auth";
import { db, subscriptions, users } from "@/lib/db";

export async function GET(req: Request) {
  if (!(await adminSession())) return notFound();
  const { q, like, offset } = listParams(req);
  const rows = await db
    .select({
      id: subscriptions.id,
      status: subscriptions.status,
      currentPeriodEnd: subscriptions.currentPeriodEnd,
      canceledAt: subscriptions.canceledAt,
      createdAt: subscriptions.createdAt,
      email: users.email,
    })
    .from(subscriptions)
    .innerJoin(users, eq(users.id, subscriptions.userId))
    .where(q ? or(ilike(users.email, like), ilike(subscriptions.status, like)) : undefined)
    .orderBy(desc(subscriptions.updatedAt))
    .limit(PAGE_SIZE + 1)
    .offset(offset);
  return Response.json({ rows: rows.slice(0, PAGE_SIZE), more: rows.length > PAGE_SIZE });
}
