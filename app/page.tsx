"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, type PointerEvent } from "react";
import { toast } from "sonner";
import type { Clarify, Progress } from "@/lib/report";
import { useSession } from "next-auth/react";
import { AccountMenu, Aurora, emptyLive, goSignIn, Graveyard, LegalLinks, LiveProgress, Logo, MarketPicker, Reveal, startCheckout, type Live } from "./ui";

const EXAMPLES = ["10-minute grocery delivery", "Juice press subscription", "Short-form premium streaming"];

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
  const [usage, setUsage] = useState<{ reportsToday: number; limit: number; pro: boolean } | null>(null);

  // Today's quota for signed-in users ("2 of 3 free reports left today").
  useEffect(() => {
    if (status !== "authenticated" || busy) return;
    fetch("/api/me")
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => j && setUsage({ ...j.usage, pro: j.plan.name === "Pro" }))
      .catch(() => {});
  }, [status, busy]);
  const [region, setRegion] = useState("Worldwide");
  const [phase, setPhase] = useState<"input" | "clarifying" | "choose">("input");
  const [options, setOptions] = useState<Clarify["options"]>([]);

  // Step 1: if the idea could mean several markets (e.g. "ResQ"), let the user pick one first.
  async function check(text: string) {
    if (text.trim().length < 3 || !requireAccount(text)) return;
    setPhase("clarifying");
    const res = await fetch("/api/clarify", { method: "POST", body: JSON.stringify({ idea: text }) }).catch(() => null);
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
    if (q.get("idea")) setIdea(q.get("idea")!.slice(0, 200));
    if (q.get("region")) setRegion(q.get("region")!.slice(0, 60));
    if (q.size) window.history.replaceState(null, "", "/");
  }, []);

  // Research costs real money, so it needs an account; keep the idea across the sign-in round trip.
  function requireAccount(text: string) {
    if (status === "authenticated") return true;
    window.history.replaceState(null, "", `/?${new URLSearchParams({ idea: text, region })}`);
    goSignIn("Create a free account to run your first report.");
    return false;
  }

  async function run(text: string) {
    if (text.trim().length < 3 || !requireAccount(text)) return;
    setBusy(true);
    setIdea(text);
    setLive(emptyLive);
    try {
      const res = await fetch("/api/report", { method: "POST", body: JSON.stringify({ idea: text, region }) });
      if (res.status === 401) return goSignIn("Please sign in again to continue.");
      if (res.status === 429 || res.status === 409 || res.status === 503) {
        const j = await res.json().catch(() => ({}));
        setBusy(false);
        const upsell = res.status === 429 && !usage?.pro;
        return toast.error(res.status === 429 ? "Daily limit reached" : res.status === 409 ? "Already researching" : "At capacity", {
          description: j.error,
          ...(upsell ? { action: { label: "Go Pro", onClick: () => startCheckout("pro") } } : {}),
        });
      }
      if (!res.ok || !res.body) throw new Error((await res.json().catch(() => ({}))).error ?? `Request failed (${res.status})`);

      // The server streams one JSON progress event per line.
      const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
      let buffer = "";
      for (;;) {
        const { value, done } = await reader.read();
        if (done) throw new Error("The connection closed before the report was ready");
        buffer += value;
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";
        for (const line of lines.filter(Boolean)) {
          const e = JSON.parse(line) as Progress;
          if (e.type === "error") throw new Error(e.message);
          if (e.type === "done") {
            toast.success("Your pre-mortem is ready", { description: text });
            return router.push(`/report/${e.id}`);
          }
          setLive((l) => {
            if (e.type === "stage") return { ...l, stage: ["search", "pick", "archive", "write"].indexOf(e.stage) };
            if (e.type === "sources") return { ...l, sources: e.items };
            if (e.type === "companies") return { ...l, dead: e.dead, winners: e.winners };
            if (e.type === "archive") return { ...l, archives: { ...l.archives, [e.company]: e.found } };
            return l;
          });
        }
      }
    } catch (e) {
      toast.error("Couldn't build the report", { description: (e as Error).message });
      setBusy(false);
    }
  }

  // Feed the pointer position to the 3D scene as CSS variables (-0.5 .. 0.5).
  function parallax(e: PointerEvent<HTMLElement>) {
    e.currentTarget.style.setProperty("--px", (e.clientX / window.innerWidth - 0.5).toFixed(3));
    e.currentTarget.style.setProperty("--py", (e.clientY / window.innerHeight - 0.5).toFixed(3));
  }

  return (
    <main onPointerMove={parallax} className="relative flex flex-1 flex-col overflow-x-hidden">
      <Aurora />
      <Graveyard backdrop />

      <nav className="mx-auto flex w-full max-w-6xl items-center justify-between px-4 py-6 sm:px-6">
        <Logo />
        <AccountMenu />
      </nav>

      <section className="mx-auto relative z-20 flex w-full max-w-3xl flex-col items-center px-4 pt-10 text-center sm:px-6 lg:pt-16">
        <div className="flex w-full flex-col items-center gap-6">
          <Reveal className={busy ? "hidden" : ""}>
            <span className="glass inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs text-muted">
              <span className="size-1.5 rounded-full bg-teal" /> Most startup ideas have been tried before
            </span>
          </Reveal>
          <Reveal delay={0.1}>
            <h1 className="font-serif text-5xl leading-[1.02] tracking-tight sm:text-7xl lg:text-8xl">
              Before you build it, see who <em className="shine">died trying.</em>
            </h1>
          </Reveal>
          <Reveal delay={0.2} className={busy ? "hidden" : ""}>
            <p className="mx-auto max-w-2xl text-lg text-muted">
              Hindsight finds the startups that tried your idea and failed, brings back their old websites and prices, and
              shows what the survivors did differently.
            </p>
          </Reveal>

          <Reveal delay={0.3} className="w-full text-left">
            {busy ? (
              <LiveProgress idea={region === "Worldwide" ? idea : `${idea} · ${region}`} live={live} />
            ) : (
              <div className="flex flex-col gap-4">
                <form
                  className="glow-ring"
                  onSubmit={(e) => {
                    e.preventDefault();
                    check(idea);
                  }}
                >
                  <div className="flex items-center gap-2 rounded-full bg-[#070b14]/95 p-2 pl-6">
                    <input
                      className="min-w-0 flex-1 bg-transparent py-2.5 text-lg outline-none placeholder:text-muted/70"
                      placeholder="Your startup idea…"
                      value={idea}
                      onChange={(e) => setIdea(e.target.value)}
                      aria-label="Startup idea"
                    />
                    <button className="btn-primary shrink-0 rounded-full px-6 py-3 text-sm" disabled={idea.trim().length < 3 || phase !== "input"}>
                      {phase === "clarifying" ? "Understanding…" : "Check my idea"}
                    </button>
                  </div>
                </form>

                <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-3 text-sm">
                  <div className="flex items-center gap-2">
                    <span className="text-muted">Market</span>
                    <MarketPicker value={region} onChange={setRegion} />
                  </div>
                  {usage && (
                    <span className="text-muted">
                      {Math.max(0, usage.limit - usage.reportsToday)} of {usage.limit} {usage.pro ? "" : "free "}reports left today
                      {!usage.pro && (
                        <>
                          {" · "}
                          <button type="button" onClick={() => startCheckout("pro")} className="text-ink underline-offset-2 hover:underline">
                            Go Pro
                          </button>
                        </>
                      )}
                    </span>
                  )}
                </div>

                {phase === "choose" && (
                  <div className="glass solid reveal p-5">
                    <p className="font-serif text-2xl">Which market do you mean?</p>
                    <p className="mt-1 text-sm text-muted">&ldquo;{idea}&rdquo; could mean different businesses. Pick one so we research the right companies.</p>
                    <div className="mt-4 grid gap-2 sm:grid-cols-2">
                      {options.map((o) => (
                        <button
                          key={o.title}
                          onClick={() => {
                            setPhase("input");
                            run(o.query);
                          }}
                          className="rounded-xl border border-white/10 bg-white/[.03] p-3 text-left transition hover:border-teal/50 hover:bg-teal/5"
                        >
                          <p className="font-medium text-ink">{o.title}</p>
                          <p className="mt-0.5 text-xs leading-relaxed text-muted">{o.description}</p>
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
                      <button className="text-muted underline-offset-2 hover:text-ink hover:underline" onClick={() => setPhase("input")}>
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
                      className="rounded-full border border-white/10 bg-white/[.03] px-3 py-1 text-ink/85 transition hover:border-white/25 hover:text-ink"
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
        <section className="mx-auto w-full max-w-4xl px-4 pb-16 pt-24 sm:px-6">
          <Reveal className="text-center">
            <p className="text-xs uppercase tracking-[.25em] text-muted">What you get</p>
            <h2 className="mt-2 font-serif text-4xl tracking-tight sm:text-5xl">A sourced pre-mortem in about a minute</h2>
          </Reveal>

          <Reveal delay={0.1}>
            <div className="glass solid mt-10 p-6 sm:p-8">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
                <span className="uppercase tracking-[.2em]">Sample report · Finland</span>
                <span>10-minute grocery delivery</span>
              </div>
              <p className="mt-4 font-serif text-2xl leading-snug sm:text-3xl">
                &ldquo;Pure 10-minute dark stores have died in Finland; only a niche, asset-light, larger-basket model can work.&rdquo;
              </p>
              <div className="mt-6 grid grid-cols-3 gap-3">
                {[
                  { v: "9/10", l: "High risk", c: "text-rose" },
                  { v: "5", l: "died trying", c: "text-rose" },
                  { v: "5", l: "still winning", c: "text-teal" },
                ].map((x) => (
                  <div key={x.l} className="rounded-xl border border-white/5 bg-white/[.02] p-4">
                    <p className={`font-serif text-4xl leading-none ${x.c}`}>{x.v}</p>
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
                  <div key={k} className="grid grid-cols-[9rem_1fr_auto] items-center gap-3 text-sm">
                    <span className="text-ink/90">{k}</span>
                    <span className="h-2 overflow-hidden rounded-full bg-white/5">
                      <span className="bar block h-full rounded-full bg-rose/70" style={{ width: `${(Number(n) / 5) * 100}%` }} />
                    </span>
                    <span className="text-xs tabular-nums text-muted">{n} of 5</span>
                  </div>
                ))}
              </div>
              <div className="mt-6 grid gap-3 sm:grid-cols-2">
                {[
                  { name: "Kavall", tag: "Funding dried up", text: "Nordic 10-minute dark stores; sold in distress, then went bankrupt.", dead: true },
                  { name: "Wolt Market", tag: "Retail partnerships", text: "Delivers from partner stores, so it never owns the shelves.", dead: false },
                ].map((c) => (
                  <div key={c.name} className={`rounded-xl border-l-2 bg-white/[.02] p-4 ${c.dead ? "border-rose/70" : "border-teal/70"}`}>
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-serif text-xl">{c.name}</p>
                      <span className={`text-[10px] uppercase tracking-[.2em] ${c.dead ? "text-rose" : "text-teal"}`}>{c.dead ? "R.I.P." : "Winning"}</span>
                    </div>
                    <p className={`mt-1 text-xs ${c.dead ? "text-rose/90" : "text-teal/90"}`}>{c.tag}</p>
                    <p className="mt-2 text-sm leading-relaxed text-ink/85">{c.text}</p>
                  </div>
                ))}
              </div>
            </div>
          </Reveal>

          <div className="glass solid mt-6 grid gap-8 p-6 sm:grid-cols-3 sm:p-8">
            {STEPS.map((x, i) => (
              <Reveal key={x.n} delay={0.1 + i * 0.08}>
                <p className="font-serif text-3xl text-teal/70">{x.n}</p>
                <h3 className="mt-2 font-semibold">{x.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-muted">{x.text}</p>
              </Reveal>
            ))}
          </div>
        </section>
      )}

      <footer className="mx-auto w-full max-w-6xl px-4 pb-10 pt-6 text-center text-xs text-muted/80 sm:px-6">
        Powered by Keenable, Claude, CREEM and Verda · Built at Arctic Express 2026
        <div className="mt-3">
          <LegalLinks />
        </div>
      </footer>
    </main>
  );
}
