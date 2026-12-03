import { z } from "zod";
import { currentUserId, unauthorized } from "@/lib/auth";
import { clarify } from "@/lib/report";

const Body = z.object({ idea: z.string().trim().min(3).max(200) });

// Before a report: if the idea could mean several markets, return them so the user can pick one.
export async function POST(req: Request) {
  if (!(await currentUserId())) return unauthorized();
  const body = Body.safeParse(await req.json().catch(() => null));
  if (!body.success) return Response.json({ error: "Describe the idea in 3-200 characters." }, { status: 400 });
  try {
    return Response.json(await clarify(body.data.idea));
  } catch (e) {
    console.error(e);
    // Clarifying is optional: on failure the page just researches the idea as typed.
    return Response.json({ ambiguous: false, options: [] });
  }
}
