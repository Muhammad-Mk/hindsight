import { eq } from "drizzle-orm";
import { z } from "zod";
import { db, users } from "@/lib/db";
import { hit, tooMany } from "@/lib/limits";
import { verifyPassword } from "@/lib/password";
import { clientIp, startSession } from "@/lib/session";

const Body = z.object({ email: z.string().trim().toLowerCase().max(254), password: z.string().max(128) });
const WRONG = "Incorrect email or password.";

export async function POST(req: Request) {
  const body = Body.safeParse(await req.json().catch(() => null));
  if (!body.success) return Response.json({ error: WRONG }, { status: 400 });
  const { email, password } = body.data;

  // Brute-force protection per network and per account (15-minute windows).
  const [byIp, byEmail] = await Promise.all([hit(`login-ip:${clientIp(req)}`, 30, 900), hit(`login-email:${email}`, 10, 900)]);
  if (!byIp.ok || !byEmail.ok) return tooMany("Too many attempts. Please wait 15 minutes and try again.", byEmail.ok ? byIp.resetAt : byEmail.resetAt);

  const user = await db.query.users.findFirst({ where: eq(users.email, email), columns: { id: true, passwordHash: true } });
  if (!(await verifyPassword(password, user?.passwordHash)) || !user) return Response.json({ error: WRONG }, { status: 401 });
  return Response.json({ ok: true }, { headers: { "Set-Cookie": await startSession(user.id) } });
}
