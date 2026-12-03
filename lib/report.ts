import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod";
import { fetchLive, fetchSnapshot, search, snapshotDates, type SearchResult } from "./keenable";

const MODEL = "claude-opus-5-5";

const Picks = z.object({
  dead: z.array(z.object({ name: z.string(), domain: z.string(), shutdown_year: z.number().int() })),
  winners: z.array(z.object({ name: z.string(), domain: z.string() })),
});

const Claim = z.object({ text: z.string(), source_url: z.string(), confidence: z.enum(["confirmed", "inferred"]) });

const ReportSchema = z.object({
  summary: z.string(),
  dead: z.array(
    z.object({ name: z.string(), domain: z.string(), years: z.string(), old_pricing: z.string(), cause_of_death: z.array(Claim) }),
  ),
  winners: z.array(
    z.object({ name: z.string(), domain: z.string(), pricing_today: z.string(), what_they_did_differently: z.array(Claim) }),
  ),
  playbook: z.array(z.string()),
  beat_the_winners: z.array(z.string()),
  suggested_pricing: z.object({
    product_name: z.string(),
    price_eur: z.number(),
    billing: z.enum(["one-time", "monthly"]),
    why: z.string(),
  }),
});

export type Report = z.infer<typeof ReportSchema>;
export type Snapshot = { company: string; url: string; as_of: string; title?: string; excerpt: string };

// Live progress events streamed to the browser while a report is built.
export type Progress =
  | { type: "stage"; stage: "search" | "pick" | "archive" | "write" }
  | { type: "sources"; items: { title: string; url: string }[] }
  | { type: "companies"; dead: { name: string; domain: string }[]; winners: { name: string; domain: string }[] }
  | { type: "archive"; company: string; found: boolean }
  | { type: "done"; id: string }
  | { type: "error"; message: string };

async function ask<T extends z.ZodType>(schema: T, prompt: string, effort: "low" | "medium" | "high") {
  const res = await new Anthropic().beta.messages.parse({
    model: MODEL,
    max_tokens: 16000,
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    output_config: { effort, format: betaZodOutputFormat(schema) },
    messages: [{ role: "user", content: prompt }],
  });
  if (res.stop_reason === "refusal" || !res.parsed_output) throw new Error(`Claude returned no report (${res.stop_reason})`);
  return res.parsed_output as z.infer<T>;
}

const fmt = (rs: SearchResult[]) => rs.map((r) => `- ${r.title} | ${r.url}\n  ${r.snippet ?? ""}`).join("\n");

// Last snapshot before the shutdown year, so we show the site while it was still alive.
// NOTE: naive pick; Role A can refine (e.g. last snapshot that still shows pricing).
function pickDate(dates: string[], shutdownYear: number) {
  const before = dates.filter((d) => d < `${shutdownYear}-01-01`);
  return before.at(-1) ?? dates.at(-1);
}

async function snapshotOf(company: string, domain: string, shutdownYear: number): Promise<Snapshot | null> {
  const url = `https://${domain.replace(/^https?:\/\//, "").replace(/\/.*$/, "")}`;
  try {
    const as_of = pickDate((await snapshotDates(url)).sort(), shutdownYear);
    if (!as_of) return null;
    const page = await fetchSnapshot(url, as_of);
    if (page?.status !== "ok" || !page.content) return null;
    return { company, url, as_of: page.acquired_at ?? as_of, title: page.title, excerpt: page.content.slice(0, 3000) };
  } catch (e) {
    console.warn(`snapshot failed for ${url}:`, (e as Error).message);
    return null;
  }
}

export async function buildReport(idea: string, emit: (e: Progress) => void = () => {}) {
  emit({ type: "stage", stage: "search" });
  const [dead, postmortems, winners, rivals] = await Promise.all([
    search(`${idea} startup shut down`, 10),
    search(`${idea} startup post-mortem why it failed`, 10),
    search(`${idea} market leader company pricing`, 10),
    search(`${idea} top startups competitors alternatives`, 10),
  ]);
  const seen = new Set<string>();
  const sources = [...dead, ...postmortems, ...winners, ...rivals].filter((r) => !seen.has(r.url) && seen.add(r.url));
  emit({ type: "sources", items: sources.map(({ title, url }) => ({ title, url })) });
  emit({ type: "stage", stage: "pick" });
  const results = `Shutdown news:\n${fmt(dead)}\n\nPost-mortems:\n${fmt(postmortems)}\n\nLeaders:\n${fmt(winners)}\n\nCompetitors:\n${fmt(rivals)}`;

  const picks = await ask(
    Picks,
    `Startup idea: "${idea}".\nFrom these web search results, pick 5 companies that tried this and shut down (with their own website domain and shutdown year) and 5 companies that succeeded at it. Use your own knowledge to fill gaps. If fewer than 5 companies tried this exact idea, fill the list with the closest real startups that died (same business model, category or customers). Only name real companies; never invent one.\n\n${results}`,
    "low",
  );
  emit({ type: "companies", dead: picks.dead, winners: picks.winners });
  emit({ type: "stage", stage: "archive" });

  const [snapshots, winnerPages] = await Promise.all([
    Promise.all(
      picks.dead.map(async (d) => {
        const snap = await snapshotOf(d.name, d.domain, d.shutdown_year);
        emit({ type: "archive", company: d.name, found: !!snap });
        return snap;
      }),
    ),
    fetchLive(picks.winners.map((w) => `https://${w.domain}`)).catch(() => []),
  ]);
  const found = snapshots.filter((s): s is Snapshot => s !== null);
  emit({ type: "stage", stage: "write" });

  const report = await ask(
    ReportSchema,
    `You write "Hindsight" reports: before a founder builds a startup, show who died trying it, who won, and how to do better.

Startup idea: "${idea}"

Web search results:
${results}

Archived homepages of the dead companies (from before they shut down):
${found.map((s) => `## ${s.company} (${s.url}, captured ${s.as_of})\n${s.excerpt}`).join("\n\n") || "(none available)"}

Winners' websites today:
${winnerPages.map((p) => `## ${p.url}\n${(p.content ?? "").slice(0, 3000)}`).join("\n\n") || "(none available)"}

Write the report. Dead companies: ${picks.dead.map((d) => `${d.name} (${d.domain})`).join(", ")}. Winners: ${picks.winners.map((w) => `${w.name} (${w.domain})`).join(", ")}. Use these domains.
Every claim needs a source_url taken from the material above, and confidence "confirmed" only if a source states it, otherwise "inferred". Give each company 2-4 claims. "years" is short, like "2019–2022" (use "?" for an unknown year). Old pricing comes from the archived pages or sources ("unknown" if absent). The playbook is 5 concrete steps; beat_the_winners lists gaps today's winners leave open; suggested_pricing is what this founder should charge.`,
    "medium",
  );

  return { report, snapshots: found };
}
