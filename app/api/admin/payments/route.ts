import { desc, eq, ilike, or, sql } from "drizzle-orm";
import { listParams, PAGE_SIZE } from "@/lib/admin";
import { adminSession, notFound } from "@/lib/auth";
import { db, orders, reports, users } from "@/lib/db";

export async function GET(req: Request) {
  if (!(await adminSession())) return notFound();
  const { q, like, offset } = listParams(req);
  const rows = await db
    .select({
      id: orders.id,
      kind: orders.kind,
      status: orders.status,
      amount: orders.amount,
      currency: orders.currency,
      createdAt: orders.createdAt,
      paidAt: orders.paidAt,
      creemCheckoutId: orders.creemCheckoutId,
      email: users.email,
      reportId: orders.reportId,
      idea: sql<string>`coalesce(${reports.report}->>'title', ${reports.idea})`, // the short title when the report has one
    })
    .from(orders)
    .innerJoin(users, eq(users.id, orders.userId))
    .leftJoin(reports, eq(reports.id, orders.reportId))
    .where(q ? or(ilike(users.email, like), ilike(reports.idea, like), ilike(orders.creemCheckoutId, like)) : undefined)
    .orderBy(desc(orders.createdAt))
    .limit(PAGE_SIZE + 1)
    .offset(offset);
  return Response.json({ rows: rows.slice(0, PAGE_SIZE), more: rows.length > PAGE_SIZE });
}
