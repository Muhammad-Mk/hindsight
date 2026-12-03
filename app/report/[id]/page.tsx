"use client";

import { useParams } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { toast } from "sonner";
import type { Report, Snapshot } from "@/lib/report";
import { AccountMenu, Aurora, Check, Favicon, LegalLinks, Logo, Reveal, startCheckout, Tilt } from "../../ui";

type Claim = Report["dead"][number]["cause_of_death"][number];
type Data = {
  idea: string;
  region?: string;
  paid: boolean;
  pro?: boolean;
  snapshots: Snapshot[];
  report: Partial<Report> & Pick<Report, "verdict" | "summary" | "risk_score" | "top_killers" | "dead" | "winners">;
};

const month = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { month: "short", year: "numeric" });
const host = (url: string) => url.replace(/^https?:\/\//, "").replace(/\/$/, "");
const knownYears = (y: string) => !/^[?\s–-]*$/.test(y);

function riskLook(score: number) {
  if (score >= 7) return { label: "High risk", color: "var(--rose)" };
  if (score >= 4) return { label: "Medium risk", color: "var(--amber)" };
  return { label: "Lower risk", color: "var(--teal)" };
}

// Circular gauge for the 1-10 risk score.
function RiskGauge({ score }: { score: number }) {
  const { label, color } = riskLook(score);
  const r = 42;
  const c = 2 * Math.PI * r;
  return (
    <div className="flex items-center gap-5">
      <svg viewBox="0 0 100 100" className="size-28 shrink-0 -rotate-90" aria-hidden>
        <circle cx="50" cy="50" r={r} fill="none" stroke="rgba(255,255,255,.08)" strokeWidth="9" />
        <circle
          cx="50"
          cy="50"
          r={r}
          fill="none"
          stroke={color}
          strokeWidth="9"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - Math.min(score, 10) / 10)}
          className="gauge"
        />
      </svg>
      <div>
        <p className="font-serif text-5xl leading-none" style={{ color }}>
          {score}
          <span className="text-2xl text-muted">/10</span>
        </p>
        <p className="mt-1 text-sm font-medium" style={{ color }}>
          {label}
        </p>
        <p className="text-xs text-muted">for a new entrant with the obvious approach</p>
      </div>
    </div>
  );
}

function Reasons({ items, label }: { items: Claim[]; label: string }) {
  if (!items.length) return null;
  return (
    <details className="group mt-4 border-t border-white/5 pt-3">
      <summary className="flex cursor-pointer list-none items-center gap-2 text-xs font-medium uppercase tracking-[.15em] text-muted transition hover:text-ink">
        <svg className="size-3.5 transition group-open:rotate-90" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden>
          <path d="M7 4l6 6-6 6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        {label} · {items.length} {items.length === 1 ? "reason" : "reasons"}
      </summary>
      <ul className="mt-3 space-y-2.5">
        {items.map((c, i) => (
          <li key={i} className="flex gap-2.5 text-sm leading-relaxed text-ink/85">
            <span className="mt-2 size-1.5 shrink-0 rounded-full bg-white/30" />
            <span>
              {c.text}{" "}
              <a className="whitespace-nowrap text-xs text-teal/90 hover:underline" href={c.source_url} target="_blank" rel="noreferrer">
                source ↗
              </a>
              {c.confidence === "inferred" && <span className="ml-1.5 text-[10px] uppercase tracking-wider text-amber/80">inferred</span>}
            </span>
          </li>
        ))}
      </ul>
    </details>
  );
}

// The dead company's homepage as it looked before it shut down, in an old browser window.
function Archive({ snap, name }: { snap: Snapshot; name: string }) {
  return (
    <div className="mt-4 overflow-hidden rounded-xl border border-white/10 bg-[#0b0f19]">
      <div className="flex items-center gap-2 border-b border-white/10 bg-white/[.04] px-3 py-1.5">
        <span className="size-2 rounded-full bg-rose/70" />
        <span className="size-2 rounded-full bg-amber/70" />
        <span className="size-2 rounded-full bg-teal/70" />
        <span className="ml-1 min-w-0 flex-1 truncate font-mono text-[10px] text-muted">{host(snap.url)}</span>
        <span className="shrink-0 rounded bg-amber/15 px-1.5 py-px text-[10px] text-amber">archived {month(snap.as_of)}</span>
      </div>
      <div className="archive p-4">
        <p className="font-serif text-lg text-ink">{snap.title ?? name}</p>
        <p className="mt-1.5 line-clamp-4 whitespace-pre-line text-xs leading-relaxed text-ink/70">{snap.excerpt}</p>
      </div>
    </div>
  );
}

function Heading({ kicker, title, note }: { kicker: string; title: string; note?: string }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-2">
      <div>
        <p className="text-xs uppercase tracking-[.25em] text-teal/80">{kicker}</p>
        <h2 className="font-serif text-4xl tracking-tight">{title}</h2>
      </div>
      {note && <p className="text-sm text-muted">{note}</p>}
    </div>
  );
}

export default function ReportPage() {
  const { id } = useParams<{ id: string }>();
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState("");
  const [paying, setPaying] = useState(false);

  // Poll while unpaid so the CREEM webhook unlocks the report live.
  useEffect(() => {
    let stop = false;
    let wasUnpaid = false;
    let confirming = false;
    // Back from CREEM checkout: show progress until the payment is confirmed.
    const query = new URLSearchParams(window.location.search);
    const checkoutId = query.get("checkout_id");
    const order = query.get("order");
    if (checkoutId && order) {
      confirming = true;
      toast.loading("Confirming your payment…", { id: "payment" });
      fetch("/api/orders/confirm", { method: "POST", body: JSON.stringify({ order, checkout_id: checkoutId }) }).catch(() => {});
    }
    async function tick() {
      const res = await fetch(`/api/report/${id}`).catch(() => null);
      const json = await res?.json().catch(() => null);
      if (stop) return;
      if (!res || !json) return void setTimeout(tick, 3000); // network blip: try again
      if (!res.ok) return setError(json.error);
      setData(json);
      if (json.paid && (wasUnpaid || confirming)) {
        if (json.pro) toast.success("Welcome to Hindsight Pro", { id: "payment", description: "Every report is now unlocked." });
        else toast.success("Payment confirmed", { id: "payment", description: "Your full pre-mortem is unlocked." });
        confirming = false;
        window.history.replaceState(null, "", window.location.pathname);
      }
      wasUnpaid = !json.paid;
      if (!json.paid) setTimeout(tick, 3000);
    }
    tick();
    return () => {
      stop = true;
    };
  }, [id]);

  async function unlock(plan: "report" | "pro") {
    setPaying(true);
    await startCheckout(plan, id);
    setPaying(false);
  }

  const shell = (body: ReactNode) => (
    <main className="relative flex flex-1 flex-col">
      <Aurora dim />
      <nav className="mx-auto flex w-full max-w-5xl items-center justify-between px-4 py-6 sm:px-6">
        <Logo />
        {data && (
          <div className="flex items-center gap-2">
            {data.paid && (
              <a href={`/api/report/${id}/pdf`} className="glass rounded-full px-3 py-1 text-xs text-ink transition hover:text-teal">
                Download PDF
              </a>
            )}
            <span className={`glass rounded-full px-3 py-1 text-xs ${data.paid ? "text-teal" : "text-muted"}`}>
              {data.pro ? "Pro" : data.paid ? "Full report unlocked" : "Free preview"}
            </span>
            <AccountMenu />
          </div>
        )}
      </nav>
      <div className="mx-auto w-full max-w-5xl px-4 pb-16 sm:px-6">
        {body}
        {data && (
          <p className="mt-16 border-t border-white/5 pt-6 text-xs leading-relaxed text-muted">
            AI-generated research based on public web sources. It can contain mistakes; claims marked &ldquo;inferred&rdquo; aren&apos;t directly stated by a
            source. Check the linked sources before acting on it. Not financial, legal or investment advice.
          </p>
        )}
      </div>
      <footer className="mx-auto w-full max-w-5xl px-4 pb-8 text-xs text-muted sm:px-6">
        <LegalLinks />
      </footer>
    </main>
  );

  if (error) return shell(<p className="glass p-6 text-rose">{error}</p>);
  if (!data) return shell(<p className="pt-20 text-center font-serif text-2xl text-muted">Exhuming your report…</p>);
  const { report, snapshots, paid } = data;
  const maxKill = Math.max(1, ...report.top_killers.map((k) => k.count));

  return shell(
    <div className="flex flex-col gap-20">
      {/* Verdict */}
      <Reveal className="pt-4">
        <p className="text-xs uppercase tracking-[.25em] text-muted">
          Pre-mortem · {data.region || "Worldwide"}
        </p>
        <h1 className="mt-2 font-serif text-5xl leading-[1.05] tracking-tight sm:text-6xl">
          <span className="shine">{data.idea}</span>
        </h1>
        {report.verdict && <p className="mt-6 max-w-3xl font-serif text-2xl leading-snug text-ink sm:text-3xl">“{report.verdict}”</p>}
        <p className="mt-4 max-w-3xl leading-relaxed text-muted">{report.summary}</p>
        {paid && (
          <a
            href={`/api/report/${id}/pdf`}
            className="btn-primary mt-6 inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-sm"
            onClick={() => toast.success("Preparing your PDF", { description: "The download starts in a moment." })}
          >
            <svg className="size-4" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
              <path d="M10 3v10m0 0l-4-4m4 4l4-4M4 16h12" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            Download PDF report
          </a>
        )}
      </Reveal>

      {/* Scoreboard */}
      <Reveal delay={0.1}>
        <div className={`grid gap-4 ${report.risk_score > 0 ? "md:grid-cols-[1.4fr_1fr_1fr]" : "md:grid-cols-2"}`}>
          {report.risk_score > 0 && (
            <div className="glass p-6">
              <RiskGauge score={report.risk_score} />
            </div>
          )}
          <div className="glass flex flex-col justify-center p-6">
            <p className="font-serif text-6xl leading-none text-rose">{report.dead.length}</p>
            <p className="mt-2 text-sm text-ink">companies died trying</p>
          </div>
          <div className="glass flex flex-col justify-center p-6">
            <p className="font-serif text-6xl leading-none text-teal">{report.winners.length}</p>
            <p className="mt-2 text-sm text-ink">still winning today</p>
          </div>
        </div>
        {report.top_killers.length > 0 && (
          <div className="glass mt-4 p-6">
            <p className="text-xs uppercase tracking-[.2em] text-muted">What killed them</p>
            <ul className="mt-4 space-y-3">
              {report.top_killers.map((k, i) => (
                <li key={k.cause} className="grid grid-cols-[minmax(7rem,12rem)_1fr_auto] items-center gap-4 text-sm">
                  <span className="truncate text-ink">{k.cause}</span>
                  <span className="h-2.5 overflow-hidden rounded-full bg-white/5">
                    <span
                      className="bar block h-full rounded-full bg-gradient-to-r from-rose/80 to-amber/70"
                      style={{ width: `${(k.count / maxKill) * 100}%`, animationDelay: `${0.2 + i * 0.12}s` }}
                    />
                  </span>
                  <span className="tabular-nums text-muted">
                    {k.count} of {report.dead.length}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </Reveal>

      {/* Graveyard */}
      <section>
        <Reveal>
          <Heading kicker="The graveyard" title="Why they died" note="Tap a company for the full story" />
        </Reveal>
        <div className="grid gap-4 md:grid-cols-2 md:[&>*:last-child:nth-child(odd)]:col-span-2">
          {report.dead.length === 0 && (
            <p className="glass p-6 text-ink/85 md:col-span-2">
              No shutdowns found for this idea. That can mean open ground, or that the idea is new or described too broadly.
            </p>
          )}
          {report.dead.map((d, i) => {
            const snap = snapshots.find((s) => s.company === d.name);
            return (
              <Reveal key={d.name} delay={0.05 + i * 0.06}>
                <Tilt className="glass relative h-full overflow-hidden p-5" max={4}>
                  <span className="absolute inset-y-0 left-0 w-[3px] bg-gradient-to-b from-rose to-transparent" />
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <Favicon domain={d.domain} size={32} />
                      <div className="min-w-0">
                        <h3 className="truncate font-serif text-2xl leading-tight">{d.name}</h3>
                        <p className="text-xs text-muted">{[knownYears(d.years) && d.years, d.raised && `raised ${d.raised}`].filter(Boolean).join(" · ")}</p>
                      </div>
                    </div>
                    <span className="shrink-0 rounded-full border border-rose/30 px-2 py-0.5 text-[10px] tracking-[.25em] text-rose">R.I.P.</span>
                  </div>
                  {d.killer && (
                    <p className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-rose/10 px-2.5 py-1 text-xs text-rose">
                      <span className="size-1.5 rounded-full bg-rose" /> {d.killer}
                    </p>
                  )}
                  <p className="mt-3 text-lg leading-snug text-ink">{d.one_liner || d.cause_of_death[0]?.text}</p>
                  {!/^unknown/i.test(d.old_pricing) && <p className="mt-2 text-xs text-muted">Charged: {d.old_pricing}</p>}
                  {snap && <Archive snap={snap} name={d.name} />}
                  <Reasons items={d.cause_of_death} label="Why it died" />
                </Tilt>
              </Reveal>
            );
          })}
        </div>
      </section>

      {/* Survivors */}
      <section>
        <Reveal>
          <Heading kicker="The survivors" title="Why they won" />
        </Reveal>
        <div className="grid gap-4 md:grid-cols-2 md:[&>*:last-child:nth-child(odd)]:col-span-2">
          {report.winners.map((w, i) => (
            <Reveal key={w.name} delay={0.05 + i * 0.06}>
              <Tilt className="glass relative h-full overflow-hidden p-5" max={4}>
                <span className="absolute inset-y-0 left-0 w-[3px] bg-gradient-to-b from-teal to-transparent" />
                <div className="flex items-center justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <Favicon domain={w.domain} size={32} />
                    <h3 className="truncate font-serif text-2xl leading-tight">{w.name}</h3>
                  </div>
                  <span className="size-2.5 shrink-0 rounded-full bg-teal shadow-[0_0_14px_var(--teal)]" />
                </div>
                {w.edge && (
                  <p className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-teal/10 px-2.5 py-1 text-xs text-teal">
                    <span className="size-1.5 rounded-full bg-teal" /> {w.edge}
                  </p>
                )}
                <p className="mt-3 text-lg leading-snug text-ink">{w.one_liner || w.what_they_did_differently[0]?.text}</p>
                <p className="mt-2 line-clamp-2 text-xs text-muted">Pricing today: {w.pricing_today}</p>
                <Reasons items={w.what_they_did_differently} label="What they did right" />
              </Tilt>
            </Reveal>
          ))}
        </div>
      </section>

      {paid ? (
        <>
          <section>
            <Reveal>
              <Heading kicker="Your move" title="Your playbook" />
            </Reveal>
            <ol className="glass divide-y divide-white/5">
              {report.playbook?.map((p, i) => (
                <li key={p.title} className="flex gap-5 p-5 sm:p-6">
                  <span className="font-serif text-3xl leading-none text-teal/80">{String(i + 1).padStart(2, "0")}</span>
                  <div className="min-w-0">
                    {p.detail ? (
                      <>
                        <p className="text-lg font-semibold leading-snug">{p.title}</p>
                        <p className="mt-1 leading-relaxed text-muted">{p.detail}</p>
                      </>
                    ) : (
                      <p className="leading-relaxed text-ink/90">{p.title}</p>
                    )}
                  </div>
                </li>
              ))}
            </ol>
          </section>

          <section className="grid gap-4 md:grid-cols-[1.3fr_1fr]">
            <Reveal>
              <div className="glass h-full p-6">
                <p className="text-xs uppercase tracking-[.25em] text-teal/80">Open ground</p>
                <h2 className="font-serif text-3xl tracking-tight">Where to beat the winners</h2>
                <ul className="mt-5 space-y-4">
                  {report.beat_the_winners?.map((p) => (
                    <li key={p.title} className="flex gap-3">
                      <Check className="mt-1 text-teal" />
                      <div>
                        <p className={p.detail ? "font-medium text-ink" : "text-sm leading-relaxed text-ink/90"}>{p.title}</p>
                        {p.detail && <p className="text-sm leading-relaxed text-muted">{p.detail}</p>}
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            </Reveal>
            {report.suggested_pricing && (
              <Reveal delay={0.12}>
                <Tilt className="h-full rounded-[20px] bg-gradient-to-br from-teal/30 via-white/5 to-violet/30 p-px" max={10}>
                  <div className="lift flex h-full flex-col rounded-[19px] bg-[#070b14]/90 p-6">
                    <p className="text-xs uppercase tracking-[.25em] text-teal/80">Suggested pricing</p>
                    <p className="mt-3 font-serif text-2xl">{report.suggested_pricing.product_name}</p>
                    <p className="mt-2 text-6xl font-semibold tracking-tight">
                      €{report.suggested_pricing.price_eur}
                      <span className="ml-1 text-base font-normal text-muted">
                        {report.suggested_pricing.billing === "monthly" ? "/ month" : "one-time"}
                      </span>
                    </p>
                    <p className="mt-4 text-sm leading-relaxed text-muted">{report.suggested_pricing.why}</p>
                  </div>
                </Tilt>
              </Reveal>
            )}
          </section>
        </>
      ) : (
        <Reveal>
          <section className="relative overflow-hidden rounded-[20px]">
            <div className="pointer-events-none absolute inset-0 grid gap-5 opacity-60 blur-md md:grid-cols-3" aria-hidden>
              {[0, 1, 2, 3, 4, 5].map((k) => (
                <div key={k} className="glass h-40 p-5">
                  <div className="h-8 w-10 rounded bg-teal/20" />
                  <div className="mt-4 h-4 w-3/5 rounded bg-white/15" />
                  <div className="mt-3 space-y-2">
                    <div className="h-3 rounded bg-white/10" />
                    <div className="h-3 w-4/5 rounded bg-white/10" />
                  </div>
                </div>
              ))}
            </div>
            <div className="relative grid place-items-center px-4 py-12">
              <div className="glass w-full max-w-md p-7 text-center shadow-2xl shadow-black/60">
                <svg className="mx-auto size-9 text-teal" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden>
                  <rect x="4.5" y="10.5" width="15" height="10" rx="2.5" />
                  <path d="M8 10.5V7.5a4 4 0 018 0v3" strokeLinecap="round" />
                </svg>
                <h2 className="mt-3 font-serif text-3xl">Unlock your playbook</h2>
                <ul className="mx-auto mt-4 w-fit space-y-1.5 text-left text-sm text-ink/90">
                  <li className="flex items-center gap-2"><Check /> 5 steps to win this market</li>
                  <li className="flex items-center gap-2"><Check /> Where to beat today&apos;s winners</li>
                  <li className="flex items-center gap-2"><Check /> Suggested pricing, with the reasoning</li>
                  <li className="flex items-center gap-2"><Check /> The full report as a PDF</li>
                </ul>
                <button onClick={() => unlock("report")} disabled={paying} className="btn-primary mt-6 w-full rounded-full px-5 py-3">
                  {paying ? "Opening secure checkout…" : "Unlock this report for €9"}
                </button>
                <div className="my-4 flex items-center gap-3 text-[11px] uppercase tracking-[.2em] text-muted">
                  <span className="h-px flex-1 bg-white/10" /> or <span className="h-px flex-1 bg-white/10" />
                </div>
                <button
                  onClick={() => unlock("pro")}
                  disabled={paying}
                  className="w-full rounded-full border border-violet/40 bg-violet/10 px-5 py-3 text-sm font-medium text-ink transition hover:bg-violet/20"
                >
                  Go Pro for €49/month: every report unlocked
                </button>
                <p className="mt-2 text-xs text-muted">For investors and accelerators screening deals. Cancel anytime.</p>
                <p className="mt-4 text-xs text-muted">Secure checkout by CREEM · unlocks here automatically</p>
              </div>
            </div>
          </section>
        </Reveal>
      )}
    </div>,
  );
}
