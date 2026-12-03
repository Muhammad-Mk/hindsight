import { eq } from "drizzle-orm";
import { z } from "zod";
import { currentUserId, unauthorized } from "@/lib/auth";
import { db, users } from "@/lib/db";
import { DAY, LIMITS, peek } from "@/lib/limits";
import { activeSubscription } from "@/lib/store";

const ROLES = ["founder", "investor", "accelerator", "other"] as const;
const Profile = z.object({
  name: z.string().trim().max(80).optional(),
  company: z.string().trim().max(120).optional(),
  role: z.enum(ROLES).optional(),
  country: z.string().trim().max(60).optional(),
});

export async function GET() {
  const userId = await currentUserId();
  if (!userId) return unauthorized();
  const user = await db.query.users.findFirst({
    where: eq(users.id, userId),
    columns: { name: true, email: true, image: true, company: true, role: true, country: true, createdAt: true },
  });
  const [sub, today] = await Promise.all([activeSubscription(userId), peek(`report:${userId}`, DAY)]);
  const limit = sub ? LIMITS.reportsPerDayPro : LIMITS.reportsPerDayFree;
  return Response.json({
    user,
    usage: { reportsToday: Math.min(today.used, limit), limit, resetsAt: today.resetAt },
    plan: sub ? { name: "Pro", status: sub.status, currentPeriodEnd: sub.currentPeriodEnd } : { name: "Free" },
  });
}

export async function PATCH(req: Request) {
  const userId = await currentUserId();
  if (!userId) return unauthorized();
  const body = Profile.safeParse(await req.json().catch(() => null));
  if (!body.success) return Response.json({ error: "Please check the highlighted fields." }, { status: 400 });
  await db.update(users).set(body.data).where(eq(users.id, userId));
  return Response.json({ ok: true });
}

// Deletes the account and, by cascade, its sessions, reports and orders. Active CREEM subscriptions
// must be cancelled first (they're billed by CREEM, not by us).
export async function DELETE() {
  const userId = await currentUserId();
  if (!userId) return unauthorized();
  if (await activeSubscription(userId))
    return Response.json({ error: "Cancel your Pro subscription in Billing before deleting your account." }, { status: 409 });
  await db.delete(users).where(eq(users.id, userId));
  return Response.json({ ok: true });
}
