import { clarify } from "@/lib/report";

// Before a report: if the idea could mean several markets, return them so the user can pick one.
export async function POST(req: Request) {
  const { idea } = await req.json().catch(() => ({}));
  if (typeof idea !== "string" || idea.trim().length < 3 || idea.length > 200)
    return Response.json({ error: "Describe the idea in 3-200 characters." }, { status: 400 });
  try {
    return Response.json(await clarify(idea.trim()));
  } catch (e) {
    console.error(e);
    // Clarifying is optional: on failure the page just researches the idea as typed.
    return Response.json({ ambiguous: false, options: [] });
  }
}
