import { desc, eq, ilike, or, sql } from "drizzle-orm";
import { z } from "zod";
import { listParams, PAGE_SIZE } from "@/lib/admin";
import { adminSession, isAdminEmail, notFound } from "@/lib/auth";
import { db, users } from "@/lib/db";

export async function GET(req: Request) {
  if (!(await adminSession())) return notFound();
  const { q, like, offset } = listParams(req);
  const rows = await db
    .select({
      id: users.id,
      name: users.name,
      email: users.email,
      image: users.image,
      company: users.company,
      role: users.role,
      country: users.country,
      isAdmin: users.isAdmin,
      createdAt: users.createdAt,
      reports: sql<number>`(select count(*) from report r where r."userId" = "user"."id")`.mapWith(Number),
      spent: sql<number>`(select coalesce(sum(o.amount), 0) from "order" o where o."userId" = "user"."id" and o.status = 'paid')`.mapWith(Number),
      plan: sql<string | null>`(select s.status from subscription s where s."userId" = "user"."id" order by s."updatedAt" desc limit 1)`,
    })
    .from(users)
    .where(q ? or(ilike(users.email, like), ilike(users.name, like), ilike(users.company, like)) : undefined)
    .orderBy(desc(users.createdAt))
    .limit(PAGE_SIZE + 1)
    .offset(offset);
  const page = rows.slice(0, PAGE_SIZE).map((r) => ({ ...r, owner: isAdminEmail(r.email) }));
  return Response.json({ rows: page, more: rows.length > PAGE_SIZE });
}

const Grant = z.object({ id: z.string().min(1).max(64), admin: z.boolean() });

// Grant or remove admin access. Owners (ADMIN_EMAILS) can't be changed here, and admins can't demote themselves.
export async function PATCH(req: Request) {
  const session = await adminSession();
  if (!session) return notFound();
  const body = Grant.safeParse(await req.json().catch(() => null));
  if (!body.success) return Response.json({ error: "Invalid request" }, { status: 400 });
  const { id, admin } = body.data;
  if (id === session.user.id) return Response.json({ error: "You can't change your own access." }, { status: 400 });
  const target = await db.query.users.findFirst({ where: eq(users.id, id), columns: { email: true } });
  if (!target) return Response.json({ error: "User not found" }, { status: 404 });
  if (isAdminEmail(target.email)) return Response.json({ error: "Owners are set on the server and can't be changed here." }, { status: 400 });
  await db.update(users).set({ isAdmin: admin }).where(eq(users.id, id));
  console.info(`admin access ${admin ? "granted to" : "removed from"} ${target.email} by ${session.user.email}`);
  return Response.json({ ok: true });
}
