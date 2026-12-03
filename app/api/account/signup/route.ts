import { eq } from "drizzle-orm";
import { z } from "zod";
import { db, users } from "@/lib/db";
import { sendWelcome } from "@/lib/email";
import { HOUR, hit, tooMany } from "@/lib/limits";
import { hashPassword } from "@/lib/password";
import { clientIp, startSession } from "@/lib/session";

const Body = z.object({
  name: z.string().trim().min(1, "Enter your name").max(80),
  email: z.string().trim().toLowerCase().email("Enter a valid email").max(254),
  password: z.string().min(8, "Use at least 8 characters").max(128, "Use at most 128 characters"),
});

export async function POST(req: Request) {
  const limit = await hit(`signup:${clientIp(req)}`, 10, HOUR);
  if (!limit.ok) return tooMany("Too many sign-ups from your network. Please try again later.", limit.resetAt);

  const body = Body.safeParse(await req.json().catch(() => null));
  if (!body.success) return Response.json({ error: body.error.issues[0]?.message ?? "Please check the form." }, { status: 400 });
  const { name, email, password } = body.data;

  const existing = await db.query.users.findFirst({ where: eq(users.email, email), columns: { id: true, passwordHash: true } });
  if (existing)
    return Response.json(
      { error: existing.passwordHash ? "An account with this email already exists. Sign in instead." : "This email is registered with GitHub. Continue with GitHub instead." },
      { status: 409 },
    );

  const [user] = await db
    .insert(users)
    .values({ name, email, passwordHash: await hashPassword(password) })
    .returning({ id: users.id });
  await sendWelcome(email, name);
  return Response.json({ ok: true }, { headers: { "Set-Cookie": await startSession(user.id) } });
}
