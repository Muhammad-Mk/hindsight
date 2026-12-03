import { count, desc, eq, inArray, sql } from "drizzle-orm";
import { adminSession, notFound } from "@/lib/auth";
import { db, orders, reports, subscriptions, users } from "@/lib/db";

export async function GET() {
  if (!(await adminSession())) return notFound();
  const since = (days: number) => sql`now() - make_interval(days => ${days})`;
  const [[u], [r], revenue, [subs], recentReports, recentPayments] = await Promise.all([
    db
      .select({ total: count(), week: sql<number>`count(*) filter (where ${users.createdAt} > ${since(7)})`.mapWith(Number) })
      .from(users),
    db
      .select({
        total: count(),
        day: sql<number>`count(*) filter (where ${reports.createdAt} > ${since(1)})`.mapWith(Number),
        week: sql<number>`count(*) filter (where ${reports.createdAt} > ${since(7)})`.mapWith(Number),
      })
      .from(reports),
    db
      .select({ currency: orders.currency, total: sql<number>`coalesce(sum(${orders.amount}), 0)`.mapWith(Number), payments: count() })
      .from(orders)
      .where(eq(orders.status, "paid"))
      .groupBy(orders.currency),
    db.select({ active: count() }).from(subscriptions).where(inArray(subscriptions.status, ["active", "trialing", "scheduled_cancel"])),
    db
      .select({ id: reports.id, idea: sql<string>`coalesce(${reports.report}->>'title', ${reports.idea})`, region: reports.region, createdAt: reports.createdAt, email: users.email })
      .from(reports)
      .leftJoin(users, eq(users.id, reports.userId))
      .orderBy(desc(reports.createdAt))
      .limit(8),
    db
      .select({ id: orders.id, kind: orders.kind, amount: orders.amount, currency: orders.currency, paidAt: orders.paidAt, email: users.email })
      .from(orders)
      .innerJoin(users, eq(users.id, orders.userId))
      .where(eq(orders.status, "paid"))
      .orderBy(desc(orders.paidAt))
      .limit(8),
  ]);
  return Response.json({
    users: { total: u.total, week: u.week },
    reports: { total: r.total, day: r.day, week: r.week },
    revenue,
    activePro: subs.active,
    mrr: subs.active * 4900, // cents, at the €49/month list price
    recentReports,
    recentPayments,
  });
}
