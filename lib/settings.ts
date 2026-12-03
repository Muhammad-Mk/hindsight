import { eq } from "drizzle-orm";
import { z } from "zod";
import { appSettings, db } from "./db";

// How deep each report goes. More companies means a longer, costlier run (the daily spend cap still applies).
export const ResearchSettings = z.object({
  maxDead: z.number().int().min(3).max(15),
  maxWinners: z.number().int().min(3).max(15),
});
export type ResearchSettings = z.infer<typeof ResearchSettings>;

const DEFAULTS: ResearchSettings = { maxDead: 5, maxWinners: 5 };

export async function getResearchSettings(): Promise<ResearchSettings> {
  const row = await db.query.appSettings.findFirst({ where: eq(appSettings.key, "research") });
  const parsed = ResearchSettings.safeParse(row?.value);
  return parsed.success ? parsed.data : DEFAULTS;
}

export async function saveResearchSettings(value: ResearchSettings) {
  await db
    .insert(appSettings)
    .values({ key: "research", value })
    .onConflictDoUpdate({ target: appSettings.key, set: { value, updatedAt: new Date() } });
}
