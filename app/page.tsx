"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import type { Clarify, Progress } from "@/lib/report";
import { useSession } from "next-auth/react";
import {
  emptyLive,
  goSignIn,
  LegalLinks,
  LiveProgress,
  MarketPicker,
  Reveal,
  startCheckout,
  TopNav,
  type Live,
} from "./ui";

// Long ideas are shortened for display ("Monthly subscription for in-home cold-press juicing s…").
const short = (t: string, n = 60) =>
  t.length > n ? `${t.slice(0, n).trimEnd()}…` : t;

const EXAMPLES = [
  "10-minute grocery delivery",
  "Juice press subscription",
  "Short-form premium streaming",
];

const STEPS = [
  {
    n: "01",
    title: "Dig up the dead",
    text: "We search the web for every company that tried your idea and shut down, and bring back their old websites and prices.",
    tag: "Keenable Search + Time Machine",
  },
  {
    n: "02",
    title: "Learn why",
    text: "A sourced post-mortem: what killed them, what the survivors did differently, every claim linked to its source.",
    tag: "Claude",
  },
  {
    n: "03",
    title: "Launch smarter",
    text: "Your playbook and a suggested price, so you start where they failed instead of repeating it.",
    tag: "CREEM",
  },
];

export default function Home() {
  const router = useRouter();
  const [idea, setIdea] = useState("");
  const [busy, setBusy] = useState(false);
  const [live, setLive] = useState<Live>(emptyLive);
  const { status } = useSession();
  const [usage, setUsage] = useState<{
    reportsToday: number;
    limit: number;
    pro: boolean;
  } | null>(null);

  // Today's quota for signed-in users ("2 of 3 free reports left today").
  useEffect(() => {
    if (status !== "authenticated" || busy) return;
    fetch("/api/me")
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => j && setUsage({ ...j.usage, pro: j.plan.name === "Pro" }))
      .catch(() => {});
  }, [status, busy]);
  const [region, setRegion] = useState("Worldwide");
  const [phase, setPhase] = useState<"input" | "clarifying" | "choose">(
    "input",
  );
  const [options, setOptions] = useState<Clarify["options"]>([]);

  // Step 1: if the idea could mean several markets (e.g. "ResQ"), let the user pick one first.
  async function check(text: string) {
    if (text.trim().length < 3 || !requireAccount(text)) return;
    setPhase("clarifying");
    const res = await fetch("/api/clarify", {
      method: "POST",
      body: JSON.stringify({ idea: text }),
    }).catch(() => null);
    const c: Clarify | null = await res?.json().catch(() => null);
    if (c?.ambiguous && c.options.length > 1) {
      setOptions(c.options);
      setPhase("choose");
    } else {
      setPhase("input");
      run(text);
    }
  }

  // Coming back from sign-in with the idea they had typed (?idea=…&region=…): restore it.
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    // Restoring state from the URL once on load is the intended use of an effect here.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (q.get("idea")) setIdea(q.get("idea")!.slice(0, 5000));
    if (q.get("region")) setRegion(q.get("region")!.slice(0, 60));
    if (q.size) window.history.replaceState(null, "", "/");
  }, []);

  // Research costs real money, so it needs an account; keep the idea across the sign-in round trip.
  function requireAccount(text: string) {
    if (status === "authenticated") return true;
    window.history.replaceState(
      null,
      "",
      `/?${new URLSearchParams({ idea: text, region })}`,
    );
    goSignIn("Create a free account to run your first report.");
    return false;
  }

  async function run(text: string) {
    if (text.trim().length < 3 || !requireAccount(text)) return;
    setBusy(true);
    setIdea(text);
    setLive(emptyLive);
    try {
      const res = await fetch("/api/report", {
        method: "POST",
        body: JSON.stringify({ idea: text, region }),
      });
      if (res.status === 401)
        return goSignIn("Please sign in again to continue.");
      if (res.status === 429 || res.status === 409 || res.status === 503) {
        const j = await res.json().catch(() => ({}));
        setBusy(false);
        const upsell = res.status === 429 && !usage?.pro;
        return toast.error(
          res.status === 429
            ? "Daily limit reached"
            : res.status === 409
              ? "Already researching"
              : "At capacity",
          {
            description: j.error,
            ...(upsell
              ? {
                  action: {
                    label: "Go Pro",
                    onClick: () => startCheckout("pro"),
                  },
                }
              : {}),
          },
        );
      }
      if (!res.ok || !res.body)
        throw new Error(
          (await res.json().catch(() => ({}))).error ??
            `Request failed (${res.status})`,
        );

      let title = ""; // the short report title, once the server sends it
      // The server streams one JSON progress event per line.
      const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
      let buffer = "";
      for (;;) {
        const { value, done } = await reader.read();
        if (done)
          throw new Error("The connection closed before the report was ready");
        buffer += value;
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";
        for (const line of lines.filter(Boolean)) {
          const e = JSON.parse(line) as Progress;
          if (e.type === "error") throw new Error(e.message);
          if (e.type === "title") title = e.title;
          if (e.type === "done") {
            toast.success("Your pre-mortem is ready", {
              description: title || short(text),
            });
            // Reset before leaving: Next keeps this page's state, so "back" must land on a fresh search box.
            setBusy(false);
            setLive(emptyLive);
            setIdea("");
            return router.push(`/report/${e.id}`);
          }
          setLive((l) => {
            if (e.type === "stage")
              return {
                ...l,
                stage: ["search", "pick", "archive", "write"].indexOf(e.stage),
              };
            if (e.type === "sources") return { ...l, sources: e.items };
            if (e.type === "title") return { ...l, title: e.title };
            if (e.type === "companies")
              return { ...l, dead: e.dead, winners: e.winners };
            if (e.type === "archive")
              return {
                ...l,
                archives: { ...l.archives, [e.company]: e.found },
              };
            return l;
          });
        }
      }
    } catch (e) {
      toast.error("Couldn't build the report", {
        description: (e as Error).message,
      });
      setBusy(false);
    }
  }

  return (
    <main className="relative flex flex-1 flex-col overflow-x-hidden">
      <TopNav />

      {/* z-10 keeps the market dropdown above the sections below. */}
      <section
        className={`relative z-10 mx-auto flex w-full flex-col items-center px-4 text-center sm:px-6 ${busy ? "max-w-4xl pt-12 lg:pt-16" : "max-w-3xl pt-16 lg:pt-24"}`}
      >
        <div className="flex w-full flex-col items-center gap-6">
          <Reveal className={busy ? "hidden" : ""}>
            <span className="inline-flex items-center gap-2 rounded-full border border-line bg-surface px-3 py-1 text-xs text-muted">
              <span className="size-1.5 rounded-full bg-teal" /> Most startup
              ideas have been tried before
            </span>
          </Reveal>
          <Reveal delay={0.05} className={busy ? "hidden" : ""}>
            <h1 className="text-balance text-4xl font-semibold leading-[1.05] tracking-[-0.035em] sm:text-6xl">
              Before you build it, see who{" "}
              <span className="text-muted">died trying.</span>
            </h1>
          </Reveal>
          <Reveal delay={0.1} className={busy ? "hidden" : ""}>
            <p className="mx-auto max-w-xl text-balance text-base text-muted sm:text-lg">
              Hindsight finds the startups that tried your idea and failed,
              brings back their old websites and prices, and shows what the
              survivors did differently.
            </p>
          </Reveal>

          <Reveal delay={0.3} className="w-full text-left">
            {busy ? (
              <>
                <div className="mb-6 text-center">
                  <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">
                    Looking back so you can look ahead
                  </h2>
                  <p className="mt-2 text-sm text-muted">
                    We&apos;re reading what happened to everyone who tried this
                    before you.
                  </p>
                </div>
                <LiveProgress idea={idea} region={region} live={live} />
              </>
            ) : (
              <div className="flex flex-col gap-4">
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    check(idea);
                  }}
                  className="rounded-2xl border border-blue/40 bg-surface shadow-[0_0_0_4px] shadow-blue/10 transition focus-within:border-blue focus-within:shadow-blue/20"
                >
                  <textarea
                    rows={2}
                    className="block max-h-72 min-h-20 w-full resize-none bg-transparent px-4 pt-4 text-base leading-relaxed outline-none [field-sizing:content] placeholder:text-muted/70"
                    placeholder="Describe your startup idea, e.g. a subscription for fresh cold-pressed juice…"
                    value={idea}
                    onChange={(e) => setIdea(e.target.value)}
                    onKeyDown={(e) => {
                      // Enter submits, Shift+Enter adds a line, like a chat prompt.
                      if (e.key === "Enter" && !e.shiftKey) {
                        e.preventDefault();
                        e.currentTarget.form?.requestSubmit();
                      }
                    }}
                    aria-label="Startup idea"
                  />
                  <div className="flex flex-wrap items-center justify-between gap-3 px-3 pb-3 pt-2">
                    <div className="flex min-w-0 items-center gap-3 text-xs text-muted">
                      <MarketPicker value={region} onChange={setRegion} />
                      {usage && (
                        <span className="hidden sm:inline">
                          {Math.max(0, usage.limit - usage.reportsToday)} of{" "}
                          {usage.limit} {usage.pro ? "" : "free "}left today
                          {!usage.pro && (
                            <>
                              {" · "}
                              <button
                                type="button"
                                onClick={() => startCheckout("pro")}
                                className="font-medium text-blue underline-offset-2 hover:underline"
                              >
                                Go Pro
                              </button>
                            </>
                          )}
                        </span>
                      )}
                    </div>
                    <button
                      className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-blue px-4 py-2 text-sm font-medium text-white transition hover:opacity-90 disabled:cursor-not-allowed disabled:bg-subtle disabled:text-muted"
                      disabled={idea.trim().length < 3 || phase !== "input"}
                    >
                      {phase === "clarifying"
                        ? "Understanding…"
                        : "Check my idea"}
                      <svg
                        className="size-4"
                        viewBox="0 0 20 20"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        aria-hidden
                      >
                        <path
                          d="M4 10h12m0 0l-5-5m5 5l-5 5"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
                    </button>
                  </div>
                </form>

                {phase === "choose" && (
                  <div className="glass reveal p-5">
                    <p className="text-lg font-semibold tracking-tight">
                      Which market do you mean?
                    </p>
                    <p className="mt-1 text-sm text-muted">
                      &ldquo;{short(idea)}&rdquo; could mean different
                      businesses. Pick one so we research the right companies.
                    </p>
                    <div className="mt-4 grid gap-2 sm:grid-cols-2">
                      {options.map((o) => (
                        <button
                          key={o.title}
                          onClick={() => {
                            setPhase("input");
                            run(o.query);
                          }}
                          className="rounded-lg border border-line bg-surface p-3 text-left transition hover:border-line-strong hover:bg-subtle"
                        >
                          <p className="font-medium text-ink">{o.title}</p>
                          <p className="mt-0.5 text-xs leading-relaxed text-muted">
                            {o.description}
                          </p>
                        </button>
                      ))}
                    </div>
                    <div className="mt-3 flex gap-4 text-xs">
                      <button
                        className="text-muted underline-offset-2 hover:text-ink hover:underline"
                        onClick={() => {
                          setPhase("input");
                          run(idea);
                        }}
                      >
                        Research it exactly as typed
                      </button>
                      <button
                        className="text-muted underline-offset-2 hover:text-ink hover:underline"
                        onClick={() => setPhase("input")}
                      >
                        Edit my idea
                      </button>
                    </div>
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-center gap-2 text-sm">
                  <span className="text-muted">Try:</span>
                  {EXAMPLES.map((ex) => (
                    <button
                      key={ex}
                      className="rounded-md border border-line bg-surface px-2.5 py-1 text-ink/80 transition hover:border-line-strong hover:text-ink"
                      onClick={() => {
                        setIdea(ex);
                        run(ex);
                      }}
                    >
                      {ex}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </Reveal>
        </div>
      </section>

      {!busy && (
        <section className="mx-auto w-full max-w-4xl px-4 pb-20 pt-28 sm:px-6">
          <Reveal className="text-center">
            <p className="text-sm font-medium text-muted">What you get</p>
            <h2 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">
              A sourced pre-mortem in about a minute
            </h2>
          </Reveal>

          <Reveal delay={0.1}>
            <div className="glass mt-10 p-6 sm:p-8">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
                <span className="rounded-md border border-line px-2 py-0.5 font-medium">
                  Sample report · Finland
                </span>
                <span>10-minute grocery delivery</span>
              </div>
              <p className="mt-5 text-xl font-medium leading-snug tracking-tight sm:text-2xl">
                &ldquo;Pure 10-minute dark stores have died in Finland; only a
                niche, asset-light, larger-basket model can work.&rdquo;
              </p>
              <div className="mt-6 grid grid-cols-3 gap-3">
                {[
                  { v: "9/10", l: "High risk", c: "text-rose" },
                  { v: "5", l: "died trying", c: "text-rose" },
                  { v: "5", l: "still winning", c: "text-teal" },
                ].map((x) => (
                  <div key={x.l} className="rounded-lg border border-line p-4">
                    <p
                      className={`text-3xl font-semibold tabular-nums tracking-tight leading-none ${x.c}`}
                    >
                      {x.v}
                    </p>
                    <p className="mt-1.5 text-xs text-muted">{x.l}</p>
                  </div>
                ))}
              </div>
              <div className="mt-6 space-y-2.5">
                {[
                  ["Unit economics", 4],
                  ["Funding dried up", 3],
                  ["Competition", 2],
                ].map(([k, n]) => (
                  <div
                    key={k}
                    className="grid grid-cols-[9rem_1fr_auto] items-center gap-3 text-sm"
                  >
                    <span className="text-ink/90">{k}</span>
                    <span className="h-1.5 overflow-hidden rounded-full bg-subtle">
                      <span
                        className="bar block h-full rounded-full bg-rose"
                        style={{ width: `${(Number(n) / 5) * 100}%` }}
                      />
                    </span>
                    <span className="text-xs tabular-nums text-muted">
                      {n} of 5
                    </span>
                  </div>
                ))}
              </div>
              <div className="mt-6 grid gap-3 sm:grid-cols-2">
                {[
                  {
                    name: "Kavall",
                    tag: "Funding dried up",
                    text: "Nordic 10-minute dark stores; sold in distress, then went bankrupt.",
                    dead: true,
                  },
                  {
                    name: "Wolt Market",
                    tag: "Retail partnerships",
                    text: "Delivers from partner stores, so it never owns the shelves.",
                    dead: false,
                  },
                ].map((c) => (
                  <div
                    key={c.name}
                    className="rounded-lg border border-line p-4"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-semibold tracking-tight">{c.name}</p>
                      <span
                        className={`rounded-md px-1.5 py-0.5 text-[11px] font-medium ${c.dead ? "bg-rose/10 text-rose" : "bg-teal/10 text-teal"}`}
                      >
                        {c.dead ? "Shut down" : "Winning"}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-muted">{c.tag}</p>
                    <p className="mt-2 text-sm leading-relaxed text-ink/85">
                      {c.text}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </Reveal>

          <div className="mt-6 grid overflow-hidden rounded-xl border border-line bg-line sm:grid-cols-3 gap-px">
            {STEPS.map((x, i) => (
              <Reveal
                key={x.n}
                delay={0.1 + i * 0.08}
                className="bg-surface p-6"
              >
                <p className="font-mono text-xs text-muted">{x.n}</p>
                <h3 className="mt-3 font-semibold tracking-tight">{x.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-muted">
                  {x.text}
                </p>
              </Reveal>
            ))}
          </div>
        </section>
      )}

      <footer className="mx-auto mt-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-3 border-t border-line px-4 py-6 text-xs text-muted sm:px-6">
        <span>Powered by Keenable, Claude, CREEM and Verda</span>
        <LegalLinks />
      </footer>
    </main>
  );
}
