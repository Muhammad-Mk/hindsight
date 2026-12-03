"use client";

import { useParams } from "next/navigation";
import QRCode from "qrcode";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { toast } from "sonner";
import type { Report, Snapshot } from "@/lib/report";
import {
  Check,
  Favicon,
  LegalLinks,
  Reveal,
  startCheckout,
  TopNav,
} from "../../ui";

type Claim = Report["dead"][number]["cause_of_death"][number];
type Data = {
  idea: string;
  region?: string;
  paid: boolean;
  pro?: boolean;
  snapshots: Snapshot[];
  report: Partial<Report> &
    Pick<
      Report,
      "verdict" | "summary" | "risk_score" | "top_killers" | "dead" | "winners"
    >;
};

const month = (iso: string) =>
  new Date(iso).toLocaleDateString("en-GB", {
    month: "short",
    year: "numeric",
  });
const host = (url: string) =>
  url.replace(/^https?:\/\//, "").replace(/\/$/, "");
const knownYears = (y: string) => !/^[?\s–-]*$/.test(y);

// "Open on phone": a QR code for this report's URL. Opens by itself right after a search finishes (?new=1).
function PhoneQR() {
  const [svg, setSvg] = useState("");
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const fresh = useRef<boolean | null>(null); // read once, so a re-run of the effect doesn't lose it
  useEffect(() => {
    const url = new URL(window.location.href);
    fresh.current ??= url.searchParams.has("new");
    url.searchParams.delete("new");
    window.history.replaceState(null, "", url);
    QRCode.toString(`${url.origin}${url.pathname}`, { type: "svg", margin: 0, errorCorrectionLevel: "M" }).then((s) => {
      setSvg(s);
      setOpen(!!fresh.current);
    });
  }, []);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) =>
      !ref.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [open]);
  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="inline-flex items-center gap-2 rounded-lg border border-line bg-surface px-4 py-2 text-sm transition hover:bg-subtle"
      >
        <svg
          className="size-4"
          viewBox="0 0 20 20"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.7"
          aria-hidden
        >
          <rect x="3" y="3" width="5" height="5" rx="1" />
          <rect x="12" y="3" width="5" height="5" rx="1" />
          <rect x="3" y="12" width="5" height="5" rx="1" />
          <path
            d="M12 12h2v2h-2zM15 15h2v2h-2zM12 16v1M16 12h1"
            strokeLinecap="round"
          />
        </svg>
        Open on phone
      </button>
      {open && svg && (
        <div className="absolute left-0 top-full z-30 mt-2 w-64 rounded-xl border border-line bg-surface p-4 shadow-lg">
          {/* Dark-on-white in both themes so every phone camera can read it. The SVG comes from the qrcode library. */}
          <div
            className="rounded-lg bg-white p-3 [&>svg]:h-auto [&>svg]:w-full"
            dangerouslySetInnerHTML={{ __html: svg }}
          />
          <p className="mt-3 text-sm font-medium">Scan to read on your phone</p>
          <p className="mt-0.5 text-xs text-muted">
            Sign in with the same account to open it.
          </p>
        </div>
      )}
    </div>
  );
}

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
      <svg
        viewBox="0 0 100 100"
        className="size-24 shrink-0 -rotate-90"
        aria-hidden
      >
        <circle
          cx="50"
          cy="50"
          r={r}
          fill="none"
          stroke="var(--subtle)"
          strokeWidth="9"
        />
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
        <p
          className="text-4xl font-semibold tabular-nums tracking-tight leading-none"
          style={{ color }}
        >
          {score}
          <span className="text-xl text-muted">/10</span>
        </p>
        <p className="mt-1 text-sm font-medium" style={{ color }}>
          {label}
        </p>
        <p className="text-xs text-muted">
          for a new entrant with the obvious approach
        </p>
      </div>
    </div>
  );
}

function Reasons({ items, label }: { items: Claim[]; label: string }) {
  if (!items.length) return null;
  return (
    <details className="group mt-4 border-t border-line pt-3">
      <summary className="flex cursor-pointer list-none items-center gap-2 text-xs font-medium text-muted transition hover:text-ink">
        <svg
          className="size-3.5 transition group-open:rotate-90"
          viewBox="0 0 20 20"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.2"
          aria-hidden
        >
          <path d="M7 4l6 6-6 6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        {label} · {items.length} {items.length === 1 ? "reason" : "reasons"}
      </summary>
      <ul className="mt-3 space-y-2.5">
        {items.map((c, i) => (
          <li
            key={i}
            className="flex gap-2.5 text-sm leading-relaxed text-ink/85"
          >
            <span className="mt-2 size-1.5 shrink-0 rounded-full bg-line-strong" />
            <span>
              {c.text}{" "}
              <a
                className="whitespace-nowrap text-xs text-muted underline underline-offset-2 hover:text-ink"
                href={c.source_url}
                target="_blank"
                rel="noreferrer"
              >
                source ↗
              </a>
              {c.confidence === "inferred" && (
                <span className="ml-1.5 rounded bg-amber/10 px-1 text-[10px] font-medium text-amber">
                  inferred
                </span>
              )}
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
    <div className="mt-4 overflow-hidden rounded-lg border border-line bg-surface">
      <div className="flex items-center gap-2 border-b border-line bg-subtle px-3 py-1.5">
        <span className="size-2 rounded-full bg-line-strong" />
        <span className="size-2 rounded-full bg-line-strong" />
        <span className="size-2 rounded-full bg-line-strong" />
        <span className="ml-1 min-w-0 flex-1 truncate font-mono text-[10px] text-muted">
          {host(snap.url)}
        </span>
        <span className="shrink-0 rounded bg-amber/15 px-1.5 py-px text-[10px] text-amber">
          archived {month(snap.as_of)}
        </span>
      </div>
      <div className="archive p-4">
        <p className="font-medium text-ink">{snap.title ?? name}</p>
        <p className="mt-1.5 line-clamp-4 whitespace-pre-line text-xs leading-relaxed text-ink/70">
          {snap.excerpt}
        </p>
      </div>
    </div>
  );
}

function Heading({
  kicker,
  title,
  note,
}: {
  kicker: string;
  title: string;
  note?: string;
}) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-2 border-b border-line pb-3">
      <div>
        <p className="text-xs font-medium text-muted">{kicker}</p>
        <h2 className="mt-0.5 text-xl font-semibold tracking-tight">{title}</h2>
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
      fetch("/api/orders/confirm", {
        method: "POST",
        body: JSON.stringify({ order, checkout_id: checkoutId }),
      }).catch(() => {});
    }
    async function tick() {
      const res = await fetch(`/api/report/${id}`).catch(() => null);
      const json = await res?.json().catch(() => null);
      if (stop) return;
      if (!res || !json) return void setTimeout(tick, 3000); // network blip: try again
      if (!res.ok) return setError(json.error);
      setData(json);
      if (json.paid && (wasUnpaid || confirming)) {
        if (json.pro)
          toast.success("Welcome to Hindsight Pro", {
            id: "payment",
            description: "Every report is now unlocked.",
          });
        else
          toast.success("Payment confirmed", {
            id: "payment",
            description: "Your full pre-mortem is unlocked.",
          });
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
    <main className="flex flex-1 flex-col">
      <TopNav />
      <div className="mx-auto w-full max-w-5xl px-4 pb-16 pt-10 sm:px-6">
        {body}
        {data && (
          <p className="mt-16 border-t border-line pt-6 text-xs leading-relaxed text-muted">
            AI-generated research based on public web sources. It can contain
            mistakes; claims marked &ldquo;inferred&rdquo; aren&apos;t directly
            stated by a source. Check the linked sources before acting on it.
            Not financial, legal or investment advice.
          </p>
        )}
      </div>
      <footer className="mx-auto mt-auto flex w-full max-w-6xl justify-end border-t border-line px-4 py-6 text-xs text-muted sm:px-6">
        <LegalLinks />
      </footer>
    </main>
  );

  if (error) return shell(<p className="glass p-6 text-rose">{error}</p>);
  if (!data)
    return shell(
      <p className="pt-20 text-center text-sm text-muted">
        Exhuming your report…
      </p>,
    );
  const { report, snapshots, paid } = data;
  // Bars are out of all the dead companies, so "3 of 5" fills 60%, not the whole bar.
  const maxKill = Math.max(
    1,
    report.dead.length,
    ...report.top_killers.map((k) => k.count),
  );

  return shell(
    <div className="flex flex-col gap-16">
      {/* Verdict */}
      <Reveal className="relative z-10 pt-4">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="rounded-md border border-line px-2 py-0.5 font-medium text-muted">
            Pre-mortem · {data.region || "Worldwide"}
          </span>
          <span
            className={`rounded-md px-2 py-0.5 font-medium ${data.paid ? "bg-teal/10 text-teal" : "bg-subtle text-muted"}`}
          >
            {data.pro ? "Pro" : data.paid ? "Full report" : "Free preview"}
          </span>
        </div>
        <h1
          className="mt-4 line-clamp-2 max-w-4xl text-balance text-3xl font-semibold leading-[1.15] tracking-[-0.03em] sm:text-5xl"
          title={data.idea}
        >
          {data.idea}
        </h1>
        {report.verdict && (
          <p className="mt-5 max-w-3xl border-l-2 border-ink pl-4 text-lg font-medium leading-relaxed sm:text-xl">
            {report.verdict}
          </p>
        )}
        <p className="mt-4 max-w-3xl leading-relaxed text-muted">
          {report.summary}
        </p>
        <div className="mt-6 flex flex-wrap items-start gap-2">
          {paid && (
            <a
              href={`/api/report/${id}/pdf`}
              className="btn-primary inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm"
              onClick={() =>
                toast.success("Preparing your PDF", {
                  description: "The download starts in a moment.",
                })
              }
            >
              <svg
                className="size-4"
                viewBox="0 0 20 20"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                aria-hidden
              >
                <path
                  d="M10 3v10m0 0l-4-4m4 4l4-4M4 16h12"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
              Download PDF report
            </a>
          )}
          <PhoneQR />
        </div>
      </Reveal>

      {/* Scoreboard */}
      <Reveal delay={0.1}>
        <div
          className={`grid gap-4 ${report.risk_score > 0 ? "md:grid-cols-[1.4fr_1fr_1fr]" : "md:grid-cols-2"}`}
        >
          {report.risk_score > 0 && (
            <div className="glass p-6">
              <RiskGauge score={report.risk_score} />
            </div>
          )}
          <div className="glass flex flex-col justify-center p-6">
            <p className="text-4xl font-semibold tabular-nums tracking-tight leading-none text-rose">
              {report.dead.length}
            </p>
            <p className="mt-2 text-sm text-muted">companies died trying</p>
          </div>
          <div className="glass flex flex-col justify-center p-6">
            <p className="text-4xl font-semibold tabular-nums tracking-tight leading-none text-teal">
              {report.winners.length}
            </p>
            <p className="mt-2 text-sm text-muted">still winning today</p>
          </div>
        </div>
        {report.top_killers.length > 0 && (
          <div className="glass mt-4 p-6">
            <p className="text-sm font-medium">What killed them</p>
            <ul className="mt-4 space-y-3">
              {report.top_killers.map((k, i) => (
                <li
                  key={k.cause}
                  className="grid grid-cols-[minmax(7rem,12rem)_1fr_auto] items-center gap-4 text-sm"
                >
                  <span className="truncate text-ink">{k.cause}</span>
                  <span className="h-2 overflow-hidden rounded-full bg-subtle">
                    <span
                      className="bar block h-full rounded-full bg-rose"
                      style={{
                        width: `${(k.count / maxKill) * 100}%`,
                        animationDelay: `${0.2 + i * 0.12}s`,
                      }}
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
          <Heading
            kicker="Shut down"
            title="Why they died"
            note="Open a company for the full story"
          />
        </Reveal>
        <div className="grid gap-4 md:grid-cols-2 md:[&>*:last-child:nth-child(odd)]:col-span-2">
          {report.dead.length === 0 && (
            <p className="glass p-6 text-ink/85 md:col-span-2">
              No shutdowns found for this idea. That can mean open ground, or
              that the idea is new or described too broadly.
            </p>
          )}
          {report.dead.map((d, i) => {
            const snap = snapshots.find((s) => s.company === d.name);
            return (
              <Reveal key={d.name} delay={0.05 + i * 0.06}>
                <div className="glass h-full p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <Favicon domain={d.domain} size={32} />
                      <div className="min-w-0">
                        <h3 className="truncate text-lg font-semibold tracking-tight">
                          {d.name}
                        </h3>
                        <p className="text-xs text-muted">
                          {[
                            knownYears(d.years) && d.years,
                            d.raised && `raised ${d.raised}`,
                          ]
                            .filter(Boolean)
                            .join(" · ")}
                        </p>
                      </div>
                    </div>
                    <span className="shrink-0 rounded-md bg-rose/10 px-2 py-0.5 text-[11px] font-medium text-rose">
                      Shut down
                    </span>
                  </div>
                  {d.killer && (
                    <p className="mt-4 inline-flex items-center gap-1.5 rounded-md border border-line px-2 py-0.5 text-xs text-muted">
                      <span className="size-1.5 rounded-full bg-rose" />{" "}
                      {d.killer}
                    </p>
                  )}
                  <p className="mt-3 leading-relaxed text-ink">
                    {d.one_liner || d.cause_of_death[0]?.text}
                  </p>
                  {!/^unknown/i.test(d.old_pricing) && (
                    <p className="mt-2 text-xs text-muted">
                      Charged: {d.old_pricing}
                    </p>
                  )}
                  {snap && <Archive snap={snap} name={d.name} />}
                  <Reasons items={d.cause_of_death} label="Why it died" />
                </div>
              </Reveal>
            );
          })}
        </div>
      </section>

      {/* Survivors */}
      <section>
        <Reveal>
          <Heading kicker="Still operating" title="Why they won" />
        </Reveal>
        <div className="grid gap-4 md:grid-cols-2 md:[&>*:last-child:nth-child(odd)]:col-span-2">
          {report.winners.map((w, i) => (
            <Reveal key={w.name} delay={0.05 + i * 0.06}>
              <div className="glass h-full p-5">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <Favicon domain={w.domain} size={32} />
                    <h3 className="truncate text-lg font-semibold tracking-tight">
                      {w.name}
                    </h3>
                  </div>
                  <span className="shrink-0 rounded-md bg-teal/10 px-2 py-0.5 text-[11px] font-medium text-teal">
                    Winning
                  </span>
                </div>
                {w.edge && (
                  <p className="mt-4 inline-flex items-center gap-1.5 rounded-md border border-line px-2 py-0.5 text-xs text-muted">
                    <span className="size-1.5 rounded-full bg-teal" /> {w.edge}
                  </p>
                )}
                <p className="mt-3 leading-relaxed text-ink">
                  {w.one_liner || w.what_they_did_differently[0]?.text}
                </p>
                <p className="mt-2 line-clamp-2 text-xs text-muted">
                  Pricing today: {w.pricing_today}
                </p>
                <Reasons
                  items={w.what_they_did_differently}
                  label="What they did right"
                />
              </div>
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
            <ol className="glass divide-y divide-line">
              {report.playbook?.map((p, i) => (
                <li key={p.title} className="flex gap-5 p-5 sm:p-6">
                  <span className="font-mono text-sm leading-6 text-muted">
                    {String(i + 1).padStart(2, "0")}
                  </span>
                  <div className="min-w-0">
                    {p.detail ? (
                      <>
                        <p className="font-semibold leading-snug">{p.title}</p>
                        <p className="mt-1 leading-relaxed text-muted">
                          {p.detail}
                        </p>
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
                <p className="text-xs font-medium text-muted">Open ground</p>
                <h2 className="mt-0.5 text-xl font-semibold tracking-tight">
                  Where to beat the winners
                </h2>
                <ul className="mt-5 space-y-4">
                  {report.beat_the_winners?.map((p) => (
                    <li key={p.title} className="flex gap-3">
                      <Check className="mt-1 size-4 text-teal" />
                      <div>
                        <p
                          className={
                            p.detail
                              ? "font-medium text-ink"
                              : "text-sm leading-relaxed text-ink/90"
                          }
                        >
                          {p.title}
                        </p>
                        {p.detail && (
                          <p className="text-sm leading-relaxed text-muted">
                            {p.detail}
                          </p>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            </Reveal>
            {report.suggested_pricing && (
              <Reveal delay={0.12}>
                <div className="h-full rounded-xl bg-ink p-6 text-bg">
                  <div className="flex h-full flex-col">
                    <p className="text-xs font-medium opacity-60">
                      Suggested pricing
                    </p>
                    <p className="mt-3 text-lg font-semibold tracking-tight">
                      {report.suggested_pricing.product_name}
                    </p>
                    <p className="mt-2 text-5xl font-semibold tracking-tight">
                      €{report.suggested_pricing.price_eur}
                      <span className="ml-1 text-base font-normal opacity-60">
                        {report.suggested_pricing.billing === "monthly"
                          ? "/ month"
                          : "one-time"}
                      </span>
                    </p>
                    <p className="mt-4 text-sm leading-relaxed opacity-70">
                      {report.suggested_pricing.why}
                    </p>
                  </div>
                </div>
              </Reveal>
            )}
          </section>
        </>
      ) : (
        <Reveal>
          <section className="relative overflow-hidden rounded-xl">
            <div
              className="pointer-events-none absolute inset-0 grid gap-5 opacity-60 blur-md md:grid-cols-3"
              aria-hidden
            >
              {[0, 1, 2, 3, 4, 5].map((k) => (
                <div key={k} className="glass h-40 p-5">
                  <div className="h-8 w-10 rounded bg-subtle" />
                  <div className="mt-4 h-4 w-3/5 rounded bg-line-strong" />
                  <div className="mt-3 space-y-2">
                    <div className="h-3 rounded bg-subtle" />
                    <div className="h-3 w-4/5 rounded bg-subtle" />
                  </div>
                </div>
              ))}
            </div>
            <div className="relative grid place-items-center px-4 py-12">
              <div className="glass w-full max-w-md p-7 text-center shadow-lg">
                <svg
                  className="mx-auto size-8 text-ink"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  aria-hidden
                >
                  <rect x="4.5" y="10.5" width="15" height="10" rx="2.5" />
                  <path d="M8 10.5V7.5a4 4 0 018 0v3" strokeLinecap="round" />
                </svg>
                <h2 className="mt-3 font-semibold tracking-tight text-xl">
                  Unlock your playbook
                </h2>
                <ul className="mx-auto mt-4 w-fit space-y-1.5 text-left text-sm text-ink/90">
                  <li className="flex items-center gap-2">
                    <Check /> 5 steps to win this market
                  </li>
                  <li className="flex items-center gap-2">
                    <Check /> Where to beat today&apos;s winners
                  </li>
                  <li className="flex items-center gap-2">
                    <Check /> Suggested pricing, with the reasoning
                  </li>
                  <li className="flex items-center gap-2">
                    <Check /> The full report as a PDF
                  </li>
                </ul>
                <button
                  onClick={() => unlock("report")}
                  disabled={paying}
                  className="btn-primary mt-6 w-full rounded-lg px-5 py-2.5 text-sm"
                >
                  {paying
                    ? "Opening secure checkout…"
                    : "Unlock this report for €9"}
                </button>
                <div className="my-4 flex items-center gap-3 text-xs text-muted">
                  <span className="h-px flex-1 bg-line" /> or{" "}
                  <span className="h-px flex-1 bg-line" />
                </div>
                <button
                  onClick={() => unlock("pro")}
                  disabled={paying}
                  className="w-full rounded-lg border border-line bg-surface px-5 py-2.5 text-sm font-medium text-ink transition hover:bg-subtle"
                >
                  Go Pro for €49/month: every report unlocked
                </button>
                <p className="mt-2 text-xs text-muted">
                  For investors and accelerators screening deals. Cancel
                  anytime.
                </p>
                <p className="mt-4 text-xs text-muted">
                  Secure checkout by CREEM · unlocks here automatically
                </p>
              </div>
            </div>
          </section>
        </Reveal>
      )}
    </div>,
  );
}
