"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, type PointerEvent } from "react";
import { toast } from "sonner";
import type { Clarify, Progress } from "@/lib/report";
import { activateProFromUrl, Aurora, emptyLive, Graveyard, LiveProgress, Logo, Reveal, startCheckout, Tilt, type Live } from "./ui";

const EXAMPLES = ["10-minute grocery delivery", "Juice press subscription", "Short-form premium streaming"];
const COUNTRIES = ["Finland", "Sweden", "Norway", "Denmark", "Estonia", "Germany", "France", "Netherlands", "Spain", "Italy", "United Kingdom", "Ireland", "Poland", "United States", "Canada", "India", "Pakistan", "United Arab Emirates", "Saudi Arabia", "Singapore", "Australia", "Brazil", "Nigeria", "Japan"];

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
  const [pro, setPro] = useState(false);
  const [scope, setScope] = useState<"world" | "country">("world");
  const [country, setCountry] = useState("");
  const [phase, setPhase] = useState<"input" | "clarifying" | "choose">("input");
  const [options, setOptions] = useState<Clarify["options"]>([]);
  const region = scope === "country" && country.trim() ? country.trim() : "Worldwide";

  // Step 1: if the idea could mean several markets (e.g. "ResQ"), let the user pick one first.
  async function check(text: string) {
    if (text.trim().length < 3) return;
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

  useEffect(() => {
    activateProFromUrl()
      .then(() => fetch("/api/pro"))
      .then((r) => r.json())
      .then((j) => setPro(!!j.pro))
      .catch(() => {});
  }, []);

  async function run(text: string) {
    if (text.trim().length < 3) return;
    setBusy(true);
    setIdea(text);
    setLive(emptyLive);
    try {
      const res = await fetch("/api/report", { method: "POST", body: JSON.stringify({ idea: text, region }) });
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
        {pro ? (
          <span className="glass rounded-full px-4 py-1.5 text-xs text-teal">Pro · unlimited reports</span>
        ) : (
          <button
            onClick={() => startCheckout("pro")}
            className="glass rounded-full px-4 py-1.5 text-xs text-ink transition hover:border-violet/50 hover:text-violet"
          >
            Go Pro · €49/month
          </button>
        )}
      </nav>

      <section className="mx-auto flex w-full max-w-3xl flex-col items-center px-4 pt-10 text-center sm:px-6 lg:pt-16">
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

                <div className="flex flex-wrap items-center justify-center gap-2 text-sm">
                  <span className="text-muted">Market:</span>
                  <div className="glass flex rounded-full p-0.5">
                    {(["world", "country"] as const).map((k) => (
                      <button
                        key={k}
                        type="button"
                        onClick={() => setScope(k)}
                        className={`rounded-full px-3 py-1 transition ${scope === k ? "bg-teal/15 text-teal" : "text-muted hover:text-ink"}`}
                      >
                        {k === "world" ? "Worldwide" : "A specific country"}
                      </button>
                    ))}
                  </div>
                  {scope === "country" && (
                    <>
                      <input
                        list="countries"
                        value={country}
                        onChange={(e) => setCountry(e.target.value)}
                        placeholder="e.g. Finland"
                        aria-label="Country"
                        className="glass w-40 rounded-full px-3 py-1 outline-none placeholder:text-muted/60 focus:border-teal/50"
                      />
                      <datalist id="countries">
                        {COUNTRIES.map((c) => (
                          <option key={c} value={c} />
                        ))}
                      </datalist>
                    </>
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
                      className="glass rounded-full px-3 py-1 text-ink/90 transition hover:border-teal/50 hover:text-teal"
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

      <section className="mx-auto grid w-full max-w-6xl gap-5 px-4 pb-20 pt-28 sm:px-6 md:grid-cols-3">
        {STEPS.map((s, i) => (
          <Reveal key={s.n} delay={0.35 + i * 0.1}>
            <Tilt className="glass solid h-full p-6">
              <div className="lift flex h-full flex-col gap-3">
                <span className="font-serif text-4xl text-teal/80">{s.n}</span>
                <h2 className="text-xl font-semibold">{s.title}</h2>
                <p className="flex-1 text-sm leading-relaxed text-muted">{s.text}</p>
                <span className="w-fit rounded-full border border-white/10 px-2.5 py-0.5 text-xs text-muted">{s.tag}</span>
              </div>
            </Tilt>
          </Reveal>
        ))}
      </section>

      <footer className="mx-auto w-full max-w-6xl px-4 pb-10 text-center text-xs text-muted sm:px-6">
        Built at Arctic Express 2026 · Research by Keenable · Analysis by Claude · Payments by CREEM
      </footer>
    </main>
  );
}
