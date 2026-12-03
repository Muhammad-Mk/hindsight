import { adminSession, notFound } from "@/lib/auth";
import { getResearchSettings, ResearchSettings, saveResearchSettings } from "@/lib/settings";

export async function GET() {
  if (!(await adminSession())) return notFound();
  return Response.json(await getResearchSettings());
}

export async function PUT(req: Request) {
  const session = await adminSession();
  if (!session) return notFound();
  const body = ResearchSettings.safeParse(await req.json().catch(() => null));
  if (!body.success) return Response.json({ error: "Each limit must be a whole number from 3 to 15." }, { status: 400 });
  await saveResearchSettings(body.data);
  console.info(`research settings changed to ${JSON.stringify(body.data)} by ${session.user.email}`);
  return Response.json(body.data);
}
