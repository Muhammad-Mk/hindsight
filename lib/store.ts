import { and, desc, eq, gt, inArray, or } from "drizzle-orm";
import { db, orders, reports, subscriptions, users } from "./db";
import { costCents } from "./limits";
import type { Report, Snapshot, Usage } from "./report";

const isUuid = (id: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);

// ---------- Reports ----------

export type ReportRow = typeof reports.$inferSelect;

export async function createReport(userId: string, idea: string, region: string, report: Report, snapshots: Snapshot[], usage: Usage) {
  const cost = costCents(usage.inputTokens, usage.outputTokens, usage.keenableRequests);
  const [row] = await db
    .insert(reports)
    .values({ userId, idea, region, report, snapshots, ...usage, costCents: cost })
    .returning({ id: reports.id });
  return row.id;
}

export async function getReport(id: string): Promise<ReportRow | null> {
  if (!isUuid(id)) return null;
  return (await db.query.reports.findFirst({ where: eq(reports.id, id) })) ?? null;
}

// Owners see their reports; reports from before accounts existed (no owner) are public previews.
export const canView = (row: ReportRow, userId: string | null) => row.userId === null || row.userId === userId;

export function listReports(userId: string) {
  return db
    .select({ id: reports.id, idea: reports.idea, region: reports.region, report: reports.report, createdAt: reports.createdAt })
    .from(reports)
    .where(eq(reports.userId, userId))
    .orderBy(desc(reports.createdAt))
    .limit(200);
}

export async function deleteReport(userId: string, id: string) {
  if (!isUuid(id)) return false;
  const gone = await db.delete(reports).where(and(eq(reports.id, id), eq(reports.userId, userId))).returning({ id: reports.id });
  return gone.length > 0;
}

// ---------- Entitlements ----------

// CREEM statuses that still grant access; a canceled plan keeps access until its paid period ends.
const LIVE = ["active", "trialing", "scheduled_cancel"];

export async function activeSubscription(userId: string) {
  return (
    (await db.query.subscriptions.findFirst({
      where: and(
        eq(subscriptions.userId, userId),
        or(inArray(subscriptions.status, LIVE), and(eq(subscriptions.status, "canceled"), gt(subscriptions.currentPeriodEnd, new Date()))),
      ),
      orderBy: desc(subscriptions.updatedAt),
    })) ?? null
  );
}

export async function reportUnlocked(row: ReportRow, userId: string | null) {
  if (row.legacyUnlocked) return true;
  if (!userId) return false;
  if (await activeSubscription(userId)) return true;
  const paid = await db.query.orders.findFirst({
    where: and(eq(orders.userId, userId), eq(orders.reportId, row.id), eq(orders.status, "paid")),
  });
  return !!paid;
}

// ---------- Orders and subscriptions ----------

export async function createOrder(userId: string, kind: "report" | "pro", reportId: string | null) {
  const [row] = await db.insert(orders).values({ userId, kind, reportId }).returning({ id: orders.id });
  return row.id;
}

export const getOrder = async (id: string) => (isUuid(id) ? ((await db.query.orders.findFirst({ where: eq(orders.id, id) })) ?? null) : null);

export type PaidCheckout = {
  checkoutId: string;
  orderId?: string;
  amount?: number;
  currency?: string;
  customerId?: string;
  subscription?: { id: string; status: string; currentPeriodEnd?: Date };
};

// Idempotent: CREEM can confirm the same payment through the return page and the webhook.
export async function markOrderPaid(orderId: string, paid: PaidCheckout) {
  const order = await getOrder(orderId);
  if (!order) return null;
  await db.transaction(async (tx) => {
    if (order.status === "pending")
      await tx
        .update(orders)
        .set({
          status: "paid",
          paidAt: new Date(),
          creemCheckoutId: paid.checkoutId,
          creemOrderId: paid.orderId,
          amount: paid.amount,
          currency: paid.currency,
        })
        .where(eq(orders.id, orderId));
    if (paid.customerId) await tx.update(users).set({ creemCustomerId: paid.customerId }).where(eq(users.id, order.userId));
    if (order.kind === "pro" && paid.subscription) {
      const s = paid.subscription;
      await tx
        .insert(subscriptions)
        .values({ id: s.id, userId: order.userId, status: s.status, currentPeriodEnd: s.currentPeriodEnd })
        .onConflictDoUpdate({
          target: subscriptions.id,
          set: { status: s.status, currentPeriodEnd: s.currentPeriodEnd, updatedAt: new Date() },
        });
    }
  });
  return order;
}

export async function updateSubscription(id: string, status: string, currentPeriodEnd?: Date, canceledAt?: Date) {
  await db
    .update(subscriptions)
    .set({ status, currentPeriodEnd, canceledAt, updatedAt: new Date() })
    .where(eq(subscriptions.id, id));
}

export function listOrders(userId: string) {
  return db.query.orders.findMany({
    where: and(eq(orders.userId, userId), eq(orders.status, "paid")),
    orderBy: desc(orders.paidAt),
    limit: 100,
  });
}

// Insert or refresh a subscription for a user (webhooks may arrive before or after the checkout).
export async function upsertSubscription(userId: string, s: { id: string; status: string; currentPeriodEnd?: Date; canceledAt?: Date }) {
  await db
    .insert(subscriptions)
    .values({ id: s.id, userId, status: s.status, currentPeriodEnd: s.currentPeriodEnd, canceledAt: s.canceledAt })
    .onConflictDoUpdate({
      target: subscriptions.id,
      set: { status: s.status, currentPeriodEnd: s.currentPeriodEnd, canceledAt: s.canceledAt, updatedAt: new Date() },
    });
}

export const subscriptionExists = async (id: string) => !!(await db.query.subscriptions.findFirst({ where: eq(subscriptions.id, id) }));
