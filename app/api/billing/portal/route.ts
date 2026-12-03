import { eq } from "drizzle-orm";
import { currentUserId, unauthorized } from "@/lib/auth";
import { customerPortalLink } from "@/lib/creem";
import { db, users } from "@/lib/db";

// Opens CREEM's customer portal (cancel or change the subscription, invoices, payment method).
export async function POST() {
  const userId = await currentUserId();
  if (!userId) return unauthorized();
  const user = await db.query.users.findFirst({ where: eq(users.id, userId), columns: { creemCustomerId: true } });
  if (!user?.creemCustomerId) return Response.json({ error: "No billing account yet. It's created with your first payment." }, { status: 404 });
  try {
    return Response.json({ url: await customerPortalLink(user.creemCustomerId) });
  } catch (e) {
    console.error(e);
    return Response.json({ error: "Couldn't open the billing portal. Please try again." }, { status: 502 });
  }
}
