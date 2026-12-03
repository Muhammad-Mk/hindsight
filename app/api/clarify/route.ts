import { z } from "zod";
import { currentUserId, unauthorized } from "@/lib/auth";
import { HOUR, hit, tooMany } from "@/lib/limits";
import { clarify } from "@/lib/report";

const Body = z.object({ idea: z.string().trim().min(3).max(5000) });

// Before a report: if the idea could mean several markets, return them so the user can pick one.
export async function POST(req: Request) {
  const userId = await currentUserId();
  if (!userId) return unauthorized();
  const limit = await hit(`clarify:${userId}`, 30, HOUR);
  if (!limit.ok) return tooMany("Too many requests. Please wait a few minutes.", limit.resetAt);
  const body = Body.safeParse(await req.json().catch(() => null));
  if (!body.success) return Response.json({ error: "Describe the idea in at least 3 characters (5,000 at most)." }, { status: 400 });
  try {
    return Response.json(await clarify(body.data.idea));
  } catch (e) {
    console.error(e);
    // Clarifying is optional: on failure the page just researches the idea as typed.
    return Response.json({ ambiguous: false, options: [] });
  }
}
