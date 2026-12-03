import { eq, inArray } from "drizzle-orm";
import { currentUserId, unauthorized } from "@/lib/auth";
import { db, reports, users } from "@/lib/db";
import { activeSubscription, listOrders } from "@/lib/store";

export async function GET() {
  const userId = await currentUserId();
  if (!userId) return unauthorized();
  const [sub, paid, user] = await Promise.all([
    activeSubscription(userId),
    listOrders(userId),
    db.query.users.findFirst({ where: eq(users.id, userId), columns: { creemCustomerId: true } }),
  ]);
  const ids = paid.map((o) => o.reportId).filter((x): x is string => !!x);
  const titles = ids.length ? await db.select({ id: reports.id, idea: reports.idea }).from(reports).where(inArray(reports.id, ids)) : [];
  const ideaOf = new Map(titles.map((t) => [t.id, t.idea]));
  return Response.json({
    plan: sub ? { name: "Pro", status: sub.status, currentPeriodEnd: sub.currentPeriodEnd, canceledAt: sub.canceledAt } : { name: "Free" },
    canManage: !!user?.creemCustomerId,
    orders: paid.map((o) => ({
      id: o.id,
      kind: o.kind,
      reportId: o.reportId,
      idea: o.reportId ? (ideaOf.get(o.reportId) ?? "Deleted report") : null,
      amount: o.amount,
      currency: o.currency,
      paidAt: o.paidAt,
    })),
  });
}
