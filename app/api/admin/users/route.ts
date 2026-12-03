import { desc, ilike, or, sql } from "drizzle-orm";
import { listParams, PAGE_SIZE } from "@/lib/admin";
import { adminSession, notFound } from "@/lib/auth";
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
  return Response.json({ rows: rows.slice(0, PAGE_SIZE), more: rows.length > PAGE_SIZE });
}
