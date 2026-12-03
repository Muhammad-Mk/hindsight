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

const Point = z.object({ title: z.string(), detail: z.string() });

const ReportSchema = z.object({
  verdict: z.string(),
  summary: z.string(),
  risk_score: z.number().int(),
  top_killers: z.array(z.object({ cause: z.string(), count: z.number().int() })),
  dead: z.array(
    z.object({
      name: z.string(),
      domain: z.string(),
      years: z.string(),
      raised: z.string(),
      killer: z.string(),
      one_liner: z.string(),
      old_pricing: z.string(),
      cause_of_death: z.array(Claim),
    }),
  ),
  winners: z.array(
    z.object({
      name: z.string(),
      domain: z.string(),
      edge: z.string(),
      one_liner: z.string(),
      pricing_today: z.string(),
      what_they_did_differently: z.array(Claim),
    }),
  ),
  playbook: z.array(Point),
  beat_the_winners: z.array(Point),
  suggested_pricing: z.object({
    product_name: z.string(),
    price_eur: z.number(),
    billing: z.enum(["one-time", "monthly"]),
    why: z.string(),
  }),
});

// title: a short display name for the idea (reports saved before titles existed don't have one).
export type Report = z.infer<typeof ReportSchema> & { title?: string };

// A short title for the report and, for long descriptions, a focused topic for web searches.
const Frame = z.object({ title: z.string(), search_topic: z.string() });

// The title to show for a report: its generated title, or the idea itself for older reports.
export const titleOf = (r: { title?: string } | null | undefined, idea: string) => r?.title?.trim() || idea;

// Reports saved before the redesign have plain strings and no headline fields; fill the gaps.
export function normalize(r: Report): Report {
  const point = (p: Report["playbook"][number] | string) => (typeof p === "string" ? { title: p, detail: "" } : p);
  return {
    ...r,
    verdict: r.verdict ?? "",
    risk_score: r.risk_score ?? 0,
    top_killers: r.top_killers ?? [],
    dead: r.dead.map((d) => ({ ...d, raised: d.raised ?? "", killer: d.killer ?? "", one_liner: d.one_liner ?? "" })),
    winners: r.winners.map((w) => ({ ...w, edge: w.edge ?? "", one_liner: w.one_liner ?? "" })),
    playbook: (r.playbook ?? []).map(point),
    beat_the_winners: (r.beat_the_winners ?? []).map(point),
  };
}

// Before researching: does this idea name one clear market, or several? (e.g. "ResQ" is a roadside
// repair app, a restaurant maintenance tool and an insurance product.)
const ClarifySchema = z.object({
  ambiguous: z.boolean(),
  options: z.array(z.object({ title: z.string(), description: z.string(), query: z.string() })),
});
export type Clarify = z.infer<typeof ClarifySchema>;

export async function clarify(idea: string): Promise<Clarify> {
  const results = await search(idea.slice(0, 200), 8).catch(() => []);
  return ask(
    ClarifySchema,
    `A founder typed this startup idea: "${idea}".
Web results for it:
${fmt(results)}

Could this mean clearly different markets or business categories (different customers or products)? If yes, set ambiguous=true and give 2-4 options. Each option has a short title (2-5 words), a one-line description, and "query": a precise rewrite of the idea for that market. If the idea is already clear, set ambiguous=false and return one option with the cleaned-up query.`,
    "low",
  );
}
export type Snapshot = { company: string; url: string; as_of: string; title?: string; excerpt: string };

// Live progress events streamed to the browser while a report is built.
export type Progress =
  | { type: "stage"; stage: "search" | "pick" | "archive" | "write" }
  | { type: "sources"; items: { title: string; url: string }[] }
  | { type: "companies"; dead: { name: string; domain: string }[]; winners: { name: string; domain: string }[] }
  | { type: "archive"; company: string; found: boolean }
  | { type: "title"; title: string }
  | { type: "done"; id: string }
  | { type: "error"; message: string };

// Tokens and Keenable requests one research run used, so its cost can be recorded.
export type Usage = { inputTokens: number; outputTokens: number; keenableRequests: number };
const newUsage = (): Usage => ({ inputTokens: 0, outputTokens: 0, keenableRequests: 0 });

async function ask<T extends z.ZodType>(schema: T, prompt: string, effort: "low" | "medium" | "high", usage: Usage = newUsage()) {
  const res = await new Anthropic().beta.messages.parse({
    model: MODEL,
    max_tokens: 20000, // room for up to 15 + 15 companies; stays under the SDK limit for non-streaming calls
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    output_config: { effort, format: betaZodOutputFormat(schema) },
    messages: [{ role: "user", content: prompt }],
  });
  usage.inputTokens += res.usage.input_tokens + (res.usage.cache_creation_input_tokens ?? 0) + (res.usage.cache_read_input_tokens ?? 0);
  usage.outputTokens += res.usage.output_tokens;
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

export async function buildReport(
  idea: string,
  region: string,
  emit: (e: Progress) => void = () => {},
  limits: { maxDead: number; maxWinners: number } = { maxDead: 5, maxWinners: 5 },
) {
  const { maxDead, maxWinners } = limits;
  // Wider searches when admins ask for more companies (Keenable returns up to 25 per query).
  const per = Math.min(25, Math.max(10, 2 * Math.max(maxDead, maxWinners)));
  const where = region && region !== "Worldwide" ? ` ${region}` : "";
  const scope = where ? `Focus on companies that operated in ${region}; fill gaps with the closest international examples.` : "Look worldwide.";
  const usage = newUsage();
  emit({ type: "stage", stage: "search" });
  const framing = ask(
    Frame,
    `Startup idea, as the founder described it:
"""${idea}"""

Return:
- title: a concise, elegant title for a report on this idea. 2-5 words, Title Case, no quotes, no trailing punctuation. Name the business, not a slogan (e.g. "Cold-Press Juice Subscriptions", "10-Minute Grocery Delivery", "Short-Form Premium Streaming").
- search_topic: the core business in at most 8 plain words, for web searches.`,
    "low",
    usage,
  ).then((f) => {
    emit({ type: "title", title: f.title });
    return f;
  });
  // Short ideas are already good search queries, so search right away; long descriptions wait for the topic.
  const topic = idea.length <= 80 ? idea : (await framing).search_topic || idea.slice(0, 120);
  const [dead, postmortems, winners, rivals] = await Promise.all([
    search(`${topic}${where} startup shut down`, per),
    search(`${topic}${where} startup post-mortem why it failed`, per),
    search(`${topic}${where} market leader company pricing`, per),
    search(`${topic}${where} top startups competitors alternatives`, per),
  ]);
  const seen = new Set<string>();
  const sources = [...dead, ...postmortems, ...winners, ...rivals].filter((r) => !seen.has(r.url) && seen.add(r.url));
  emit({ type: "sources", items: sources.map(({ title, url }) => ({ title, url })) });
  emit({ type: "stage", stage: "pick" });
  const results = `Shutdown news:\n${fmt(dead)}\n\nPost-mortems:\n${fmt(postmortems)}\n\nLeaders:\n${fmt(winners)}\n\nCompetitors:\n${fmt(rivals)}`;

  const picks = await ask(
    Picks,
    `Startup idea: "${idea}". Market: ${region || "Worldwide"}. ${scope}\nFrom these web search results and your own knowledge, list the companies that tried this and shut down (with their own website domain and shutdown year), and the companies that succeeded at it.
- Shut down: include every real, relevant one you can verify, most relevant first, up to ${maxDead}. If fewer than 3 tried this exact idea, add the closest real startups that died (same business model, category or customers).
- Succeeded: same rule, up to ${maxWinners}.
Don't pad the lists: fewer real companies beat more weak matches. Only name real companies; never invent one.\n\n${results}`,
    "low",
    usage,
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
Market: ${region || "Worldwide"}. ${scope}

Web search results:
${results}

Archived homepages of the dead companies (from before they shut down):
${found.map((s) => `## ${s.company} (${s.url}, captured ${s.as_of})\n${s.excerpt}`).join("\n\n") || "(none available)"}

Winners' websites today:
${winnerPages.map((p) => `## ${p.url}\n${(p.content ?? "").slice(0, 3000)}`).join("\n\n") || "(none available)"}

Write the report. Dead companies: ${picks.dead.map((d) => `${d.name} (${d.domain})`).join(", ")}. Winners: ${picks.winners.map((w) => `${w.name} (${w.domain})`).join(", ")}. Use these domains.
Every claim needs a source_url taken from the material above, and confidence "confirmed" only if a source states it, otherwise "inferred". Give each company 2-4 claims, each one short sentence.

Write for busy founders who skim. Keep every field short and concrete:
- verdict: one punchy sentence (max 18 words) on whether and how this idea can work.
- summary: 2 short sentences.
- risk_score: 1-10, how likely a new entrant fails with the obvious approach.
- top_killers: the 3-5 most common causes of death across the dead companies, each 1-3 words (e.g. "Unit economics", "Funding dried up", "Competition"), with how many of them it hit.
- dead[]: killer = the main cause in 1-3 words; one_liner = what happened in max 15 words; raised = total funding like "$86M" ("" if unknown); years like "2019–2022" (use "?" for an unknown year); old_pricing from the archived pages or sources ("unknown" if absent).
- winners[]: edge = their advantage in 1-3 words; one_liner = why they win in max 15 words.
- playbook: 5 steps, each a title (max 6 words) and a detail (max 25 words).
- beat_the_winners: 3-5 gaps today's winners leave open, each a title (max 6 words) and a detail (max 25 words).
- suggested_pricing: what this founder should charge, with a 1-2 sentence why.`,
    "medium",
    usage,
  );

  // 4 searches, one live read per winner, one archive read per snapshot found (listing snapshots is free).
  usage.keenableRequests += 4 + picks.winners.length + found.length;
  return { report: { ...report, title: (await framing).title }, snapshots: found, usage };
}
