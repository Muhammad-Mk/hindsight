import { eq } from "drizzle-orm";
import { currentUserId, unauthorized } from "@/lib/auth";
import { db, orders, reports, subscriptions, users } from "@/lib/db";

// GDPR data export: everything we store about the signed-in user, as one JSON file.
export async function GET() {
  const userId = await currentUserId();
  if (!userId) return unauthorized();
  const [user, userReports, userOrders, userSubs] = await Promise.all([
    db.query.users.findFirst({ where: eq(users.id, userId) }),
    db.select().from(reports).where(eq(reports.userId, userId)),
    db.select().from(orders).where(eq(orders.userId, userId)),
    db.select().from(subscriptions).where(eq(subscriptions.userId, userId)),
  ]);
  const data = { exportedAt: new Date().toISOString(), user, reports: userReports, orders: userOrders, subscriptions: userSubs };
  return new Response(JSON.stringify(data, null, 2), {
    headers: { "Content-Type": "application/json", "Content-Disposition": 'attachment; filename="hindsight-my-data.json"' },
  });
}
