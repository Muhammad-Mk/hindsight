"use client";

import { useParams } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { toast } from "sonner";
import type { Report, Snapshot } from "@/lib/report";
import { Aurora, Check, Favicon, Logo, Reveal, Tilt } from "../../ui";

type Claim = Report["dead"][number]["cause_of_death"][number];
type Data = {
  idea: string;
  paid: boolean;
  snapshots: Snapshot[];
  report: Partial<Report> & Pick<Report, "summary" | "dead" | "winners">;
  locked?: { dead: number; winners: number };
};

const month = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { month: "short", year: "numeric" });
const host = (url: string) => url.replace(/^https?:\/\//, "").replace(/\/$/, "");

function Claims({ items, wide = false }: { items: Claim[]; wide?: boolean }) {
  return (
    <ul className={wide ? "gap-8 space-y-2.5 md:columns-2 [&>li]:break-inside-avoid" : "space-y-2.5"}>
      {items.map((c, i) => (
        <li key={i} className="flex gap-2.5 text-sm leading-relaxed">
          <span className="mt-2 size-1.5 shrink-0 rounded-full bg-white/40" />
          <span>
            {c.text}{" "}
            <a className="whitespace-nowrap text-xs text-teal/90 underline-offset-2 hover:underline" href={c.source_url} target="_blank" rel="noreferrer">
              source ↗
            </a>{" "}
            <span
              className={`ml-1 rounded-full px-1.5 py-px text-[10px] uppercase tracking-wider ${
                c.confidence === "confirmed" ? "bg-teal/10 text-teal" : "bg-amber/10 text-amber"
              }`}
            >
              {c.confidence}
            </span>
          </span>
        </li>
      ))}
    </ul>
  );
}

// The dead company's homepage as it looked before it shut down, in an old browser window.
function Archive({ snap, name }: { snap: Snapshot; name: string }) {
  return (
    <Tilt className="h-full" max={9}>
      <div className="lift flex h-full flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#0b0f19] shadow-2xl shadow-black/60">
        <div className="flex items-center gap-2 border-b border-white/10 bg-white/[.04] px-3 py-2">
          <span className="size-2.5 rounded-full bg-rose/70" />
          <span className="size-2.5 rounded-full bg-amber/70" />
          <span className="size-2.5 rounded-full bg-teal/70" />
          <span className="ml-2 min-w-0 flex-1 truncate rounded-md bg-black/40 px-2 py-0.5 font-mono text-[11px] text-muted">
            {host(snap.url)}
          </span>
          <span className="shrink-0 rounded-md bg-amber/15 px-2 py-0.5 text-[10px] text-amber">archived {month(snap.as_of)}</span>
        </div>
        <div className="archive flex-1 p-5">
          <p className="font-serif text-2xl text-ink">{snap.title ?? name}</p>
          <p className="mt-3 line-clamp-[9] whitespace-pre-line text-sm leading-relaxed text-ink/70">{snap.excerpt}</p>
        </div>
      </div>
    </Tilt>
  );
}

function Heading({ kicker, title }: { kicker: string; title: string }) {
  return (
    <div className="mb-5">
      <p className="text-xs uppercase tracking-[.25em] text-teal/80">{kicker}</p>
      <h2 className="font-serif text-4xl tracking-tight">{title}</h2>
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
    // Back from CREEM checkout: show progress until the webhook marks the report paid.
    if (new URLSearchParams(window.location.search).has("checkout_id"))
      toast.loading("Confirming your payment…", { id: "payment" });
    async function tick() {
      const res = await fetch(`/api/report/${id}`).catch(() => null);
      const json = await res?.json().catch(() => null);
      if (stop) return;
      if (!res || !json) return void setTimeout(tick, 3000); // network blip: try again
      if (!res.ok) return setError(json.error);
      setData(json);
      if (json.paid && wasUnpaid)
        toast.success("Payment confirmed", { id: "payment", description: "Your full pre-mortem is unlocked." });
      wasUnpaid = !json.paid;
      if (!json.paid) setTimeout(tick, 3000);
    }
    tick();
    return () => {
      stop = true;
    };
  }, [id]);

  async function unlock() {
    setPaying(true);
    const res = await fetch("/api/checkout", { method: "POST", body: JSON.stringify({ id }) });
    const json = await res.json();
    if (res.ok) window.location.href = json.url;
    else {
      toast.error("Couldn't open checkout", { description: json.error });
      setPaying(false);
    }
  }

  const shell = (body: ReactNode) => (
    <main className="relative flex flex-1 flex-col">
      <Aurora dim />
      <nav className="mx-auto flex w-full max-w-5xl items-center justify-between px-4 py-6 sm:px-6">
        <Logo />
        {data && (
          <span className={`glass rounded-full px-3 py-1 text-xs ${data.paid ? "text-teal" : "text-muted"}`}>
            {data.paid ? "Full report unlocked" : "Free preview"}
          </span>
        )}
      </nav>
      <div className="mx-auto w-full max-w-5xl px-4 pb-24 sm:px-6">{body}</div>
    </main>
  );

  if (error) return shell(<p className="glass p-6 text-rose">{error}</p>);
  if (!data) return shell(<p className="pt-20 text-center font-serif text-2xl text-muted">Exhuming your report…</p>);
  const { report, snapshots, paid, locked } = data;

  return shell(
    <div className="flex flex-col gap-16">
      <Reveal className="pt-6">
        <p className="text-xs uppercase tracking-[.25em] text-muted">Pre-mortem for</p>
        <h1 className="mt-2 font-serif text-5xl leading-tight tracking-tight sm:text-6xl">
          <span className="shine">{data.idea}</span>
        </h1>
        <p className="glass mt-6 p-6 text-lg leading-relaxed text-ink/90">{report.summary}</p>
      </Reveal>

      <section>
        <Reveal>
          <Heading kicker="The graveyard" title="Why they died" />
        </Reveal>
        <div className="flex flex-col gap-8">
          {report.dead.length === 0 && (
            <p className="glass p-6 text-ink/85">
              No shutdowns found for this idea. That can mean open ground, or that the idea is new or described too broadly. Try a more
              specific description.
            </p>
          )}
          {report.dead.map((d, i) => {
            const snap = snapshots.find((s) => s.company === d.name);
            return (
              <Reveal key={d.name} delay={0.1 + i * 0.12}>
                <div className={snap ? "grid gap-5 md:grid-cols-[1.05fr_1fr]" : ""}>
                  {snap && <Archive snap={snap} name={d.name} />}
                  <div className="glass relative overflow-hidden p-6">
                    <span className="absolute inset-y-0 left-0 w-[3px] bg-gradient-to-b from-rose/70 to-transparent" />
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <Favicon domain={d.domain} size={28} />
                        <h3 className="font-serif text-3xl">{d.name}</h3>
                        <span className="rounded-full border border-rose/30 px-2 py-0.5 text-[10px] tracking-[.25em] text-rose/90">R.I.P.</span>
                      </div>
                      <span className="text-xs tracking-[.2em] text-muted">{d.years}</span>
                    </div>
                    {!/^unknown/i.test(d.old_pricing) && (
                      <p className="mt-3 inline-block rounded-full bg-rose/10 px-3 py-1 text-xs text-rose">Old pricing: {d.old_pricing}</p>
                    )}
                    <div className="mt-5">
                      <Claims items={d.cause_of_death} wide={!snap} />
                    </div>
                  </div>
                </div>
              </Reveal>
            );
          })}
        </div>
      </section>

      <section>
        <Reveal>
          <Heading kicker="The survivors" title="Why they won" />
        </Reveal>
        <div className={`grid gap-5 ${report.winners.length > 1 ? "md:grid-cols-2" : ""}`}>
          {report.winners.map((w, i) => (
            <Reveal key={w.name} delay={0.1 + i * 0.1}>
              <Tilt className="glass h-full p-6">
                <div className="lift">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <Favicon domain={w.domain} size={28} />
                      <h3 className="font-serif text-3xl">{w.name}</h3>
                    </div>
                    <span className="size-2.5 rounded-full bg-teal shadow-[0_0_14px_var(--teal)]" />
                  </div>
                  <p className="mt-2 inline-block rounded-full bg-teal/10 px-3 py-1 text-xs text-teal">Pricing today: {w.pricing_today}</p>
                  <div className="mt-5">
                    <Claims items={w.what_they_did_differently} wide={report.winners.length === 1} />
                  </div>
                </div>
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
            <ol className="relative ml-3 border-l border-white/10">
              {report.playbook?.map((p, i) => (
                <Reveal key={p} delay={0.08 * i}>
                  <li className="relative pb-6 pl-8">
                    <span className="absolute -left-[13px] top-0 grid size-6 place-items-center rounded-full bg-gradient-to-br from-teal to-violet text-xs font-semibold text-[#03110c]">
                      {i + 1}
                    </span>
                    <p className="pt-0.5 leading-relaxed">{p}</p>
                  </li>
                </Reveal>
              ))}
            </ol>
          </section>

          <section className="grid gap-5 md:grid-cols-[1.2fr_1fr]">
            <Reveal>
              <div className="glass h-full p-6">
                <Heading kicker="Open ground" title="Where to beat the winners" />
                <ul className="space-y-3">
                  {report.beat_the_winners?.map((p) => (
                    <li key={p} className="flex gap-3 text-sm leading-relaxed">
                      <Check /> {p}
                    </li>
                  ))}
                </ul>
              </div>
            </Reveal>
            {report.suggested_pricing && (
              <Reveal delay={0.12}>
                <Tilt className="h-full rounded-[20px] bg-gradient-to-br from-teal/25 via-white/5 to-violet/25 p-px" max={10}>
                  <div className="lift flex h-full flex-col rounded-[19px] bg-[#070b14]/90 p-6">
                    <p className="text-xs uppercase tracking-[.25em] text-teal/80">Suggested pricing</p>
                    <p className="mt-3 font-serif text-2xl">{report.suggested_pricing.product_name}</p>
                    <p className="mt-2 text-5xl font-semibold tracking-tight">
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
            <div className="pointer-events-none absolute inset-0 grid gap-5 opacity-60 blur-md md:grid-cols-2" aria-hidden>
              {[0, 1, 2, 3].map((k) => (
                <div key={k} className="glass h-44 p-6">
                  <div className="h-6 w-2/5 rounded bg-white/15" />
                  <div className="mt-5 space-y-2">
                    <div className="h-3 rounded bg-white/10" />
                    <div className="h-3 w-4/5 rounded bg-white/10" />
                    <div className="h-3 w-3/5 rounded bg-white/10" />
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
                <h2 className="mt-3 font-serif text-3xl">Unlock the full pre-mortem</h2>
                <ul className="mx-auto mt-4 w-fit space-y-1.5 text-left text-sm text-ink/90">
                  {!!locked?.dead && <li className="flex items-center gap-2"><Check /> {locked.dead} more failed {locked.dead === 1 ? "company" : "companies"}</li>}
                  {!!locked?.winners && <li className="flex items-center gap-2"><Check /> {locked.winners} more {locked.winners === 1 ? "winner" : "winners"}</li>}
                  <li className="flex items-center gap-2"><Check /> Your 5-step playbook</li>
                  <li className="flex items-center gap-2"><Check /> Where to beat today&apos;s winners</li>
                  <li className="flex items-center gap-2"><Check /> Suggested pricing</li>
                </ul>
                <button onClick={unlock} disabled={paying} className="btn-primary mt-6 w-full rounded-full px-5 py-3">
                  {paying ? "Opening secure checkout…" : "Unlock for €9"}
                </button>
                <p className="mt-3 text-xs text-muted">Secure checkout by CREEM · unlocks here automatically</p>
              </div>
            </div>
          </section>
        </Reveal>
      )}
    </div>,
  );
}
