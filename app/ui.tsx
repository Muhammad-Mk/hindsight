"use client";

import Link from "next/link";
import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent,
  type ReactNode,
} from "react";
import { signOut, useSession } from "next-auth/react";
import { toast } from "sonner";

export function Aurora({ dim = false }: { dim?: boolean }) {
  return (
    <div className={`aurora ${dim ? "dim" : ""}`} aria-hidden>
      <div className="stars" />
    </div>
  );
}

// Card that tilts toward the pointer, with a soft glare.
export function Tilt({
  children,
  className = "",
  max = 7,
}: {
  children: ReactNode;
  className?: string;
  max?: number;
}) {
  function move(e: PointerEvent<HTMLDivElement>) {
    const r = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width;
    const y = (e.clientY - r.top) / r.height;
    const s = e.currentTarget.style;
    s.setProperty("--rx", `${(0.5 - y) * max}deg`);
    s.setProperty("--ry", `${(x - 0.5) * max}deg`);
    s.setProperty("--mx", `${x * 100}%`);
    s.setProperty("--my", `${y * 100}%`);
  }
  function leave(e: PointerEvent<HTMLDivElement>) {
    e.currentTarget.style.setProperty("--rx", "0deg");
    e.currentTarget.style.setProperty("--ry", "0deg");
  }
  return (
    <div
      className={`tilt ${className}`}
      onPointerMove={move}
      onPointerLeave={leave}
    >
      {children}
    </div>
  );
}

export function Reveal({
  children,
  delay = 0,
  className = "",
}: {
  children: ReactNode;
  delay?: number;
  className?: string;
}) {
  return (
    <div
      className={`reveal ${className}`}
      style={{ "--d": `${delay}s` } as CSSProperties}
    >
      {children}
    </div>
  );
}

const TOMBS = [
  { name: "Webvan", years: "1996 – 2001", x: "-220px", z: "-160px" },
  { name: "Quibi", years: "2018 – 2020", x: "-110px", z: "40px" },
  { name: "Juicero", years: "2013 – 2017", x: "0px", z: "-60px" },
  { name: "Pets.com", years: "1998 – 2000", x: "110px", z: "70px" },
  { name: "Homejoy", years: "2012 – 2015", x: "220px", z: "-140px" },
];

// A wider field of graves for the page background, at three depths.
const FIELD = [
  { name: "Kozmo", years: "1998 – 2001", x: "-620px", z: "-520px" },
  { name: "Rdio", years: "2010 – 2015", x: "-430px", z: "-260px" },
  { name: "Webvan", years: "1996 – 2001", x: "-250px", z: "-40px" },
  { name: "Pebble", years: "2012 – 2016", x: "-120px", z: "-420px" },
  { name: "Quibi", years: "2018 – 2020", x: "20px", z: "60px" },
  { name: "Jawbone", years: "1999 – 2017", x: "150px", z: "-330px" },
  { name: "Juicero", years: "2013 – 2017", x: "290px", z: "-60px" },
  { name: "Beepi", years: "2014 – 2017", x: "450px", z: "-460px" },
  { name: "Pets.com", years: "1998 – 2000", x: "560px", z: "-150px" },
  { name: "Homejoy", years: "2012 – 2015", x: "-760px", z: "-200px" },
  { name: "Color", years: "2010 – 2012", x: "740px", z: "-380px" },
];

export function Graveyard({ backdrop = false }: { backdrop?: boolean }) {
  const graves = backdrop ? FIELD : TOMBS;
  return (
    <>
      <div className={backdrop ? "backdrop" : "graveyard"} aria-hidden>
        {!backdrop && <div className="moon" />}
        <div className="scene">
          <div className="floor" />
          {graves.map((t, i) => (
            <div
              key={t.name + i}
              className="tomb"
              style={
                {
                  "--x": t.x,
                  "--z": t.z,
                  "--d": `${i * -1.1}s`,
                } as CSSProperties
              }
            >
              <span className="tomb-name">{t.name}</span>
              <span className="tomb-years">{t.years}</span>
              <span className="tomb-rip">R.I.P.</span>
            </div>
          ))}
        </div>
        <div className="fog" />
      </div>
    </>
  );
}

const STAGES = [
  "Searching the web with Keenable",
  "Identifying who died and who won",
  "Digging up their old websites",
  "Writing your pre-mortem with Claude",
];
const BAR = ["12%", "34%", "52%", "95%"];

export type Company = { name: string; domain: string };
export type Live = {
  stage: number;
  sources: { title: string; url: string }[];
  dead: Company[];
  winners: Company[];
  archives: Record<string, boolean>;
};
export const emptyLive: Live = {
  stage: 0,
  sources: [],
  dead: [],
  winners: [],
  archives: {},
};

// Company logo from its domain (falls back to a blank tile if the site has no favicon).
export function Favicon({
  domain,
  size = 20,
}: {
  domain?: string;
  size?: number;
}) {
  if (!domain) return null;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={`https://www.google.com/s2/favicons?domain=${encodeURIComponent(domain)}&sz=64`}
      alt=""
      width={size}
      height={size}
      className="shrink-0 rounded-[5px] bg-white/10"
      loading="lazy"
    />
  );
}

// Real progress streamed from the server, with a clock and a rotating feed of what was found.
export function LiveProgress({ idea, live }: { idea: string; live: Live }) {
  const [secs, setSecs] = useState(0);
  const [tick, setTick] = useState(0);
  useEffect(() => {
    const a = setInterval(() => setSecs((n) => n + 1), 1000);
    const b = setInterval(() => setTick((n) => n + 1), 2800);
    return () => {
      clearInterval(a);
      clearInterval(b);
    };
  }, []);

  const feed =
    live.stage >= 3
      ? [
          ...live.dead.map((d) => `Why did ${d.name} die?`),
          ...live.winners.map((w) => `What did ${w.name} get right?`),
          ...live.sources.map((x) => x.title),
        ]
      : live.sources.map((x) => x.title);
  const line = feed.length
    ? feed[tick % feed.length]
    : "Asking the web who tried this before…";

  return (
    <div className="glass solid p-5 sm:p-6" role="status" aria-live="polite">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="text-[11px] uppercase tracking-[.25em] text-teal/80">
            Researching
          </p>
          <p className="mt-1 truncate font-serif text-2xl leading-tight">
            {idea}
          </p>
        </div>
        <div className="shrink-0 text-right">
          <p className="font-mono text-3xl tabular-nums tracking-tight">
            {Math.floor(secs / 60)}:{String(secs % 60).padStart(2, "0")}
          </p>
          <p className="text-[11px] text-muted">usually about 1:20</p>
        </div>
      </div>

      <div className="mt-4 h-1 overflow-hidden rounded-full bg-white/10">
        <div
          className="h-full rounded-full bg-gradient-to-r from-teal to-violet transition-[width] ease-out"
          style={{
            width: BAR[live.stage],
            transitionDuration: live.stage === 3 ? "70s" : "1s",
          }}
        />
      </div>

      <ul className="mt-4 grid gap-2 sm:grid-cols-2">
        {STAGES.map((label, i) => (
          <li
            key={label}
            className={`flex items-center gap-2.5 text-[13px] transition-opacity ${i > live.stage ? "opacity-35" : ""}`}
          >
            {i < live.stage ? (
              <Check />
            ) : (
              <span
                className={`mx-[3px] size-2.5 shrink-0 rounded-full ${i === live.stage ? "pulse-dot bg-teal" : "bg-white/20"}`}
              />
            )}
            <span className={i === live.stage ? "text-ink" : "text-muted"}>
              {label}
            </span>
          </li>
        ))}
      </ul>

      <div className="mt-5 rounded-xl border border-white/5 bg-black/20 px-4 py-3">
        <p className="text-[11px] uppercase tracking-[.2em] text-muted">
          {live.sources.length
            ? `${live.sources.length} sources read`
            : "Live feed"}
        </p>
        <p
          key={line}
          className="ticker mt-1.5 line-clamp-2 min-h-10 text-sm text-ink/85"
        >
          {line}
        </p>
      </div>

      {(live.dead.length > 0 || live.winners.length > 0) && (
        <div className="mt-4 flex flex-wrap gap-2">
          {live.dead.map((d, i) => (
            <span
              key={d.name}
              className="pop flex items-center gap-2 rounded-full border border-rose/25 bg-rose/10 py-1 pl-1.5 pr-3 text-xs"
              style={{ "--d": `${i * 0.12}s` } as CSSProperties}
            >
              <Favicon domain={d.domain} size={16} />
              <span className="text-ink/90">{d.name}</span>
              <span className="text-rose/80">
                {d.name in live.archives
                  ? live.archives[d.name]
                    ? "· archive found"
                    : "· no archive"
                  : "· died"}
              </span>
            </span>
          ))}
          {live.winners.map((w, i) => (
            <span
              key={w.name}
              className="pop flex items-center gap-2 rounded-full border border-teal/25 bg-teal/10 py-1 pl-1.5 pr-3 text-xs"
              style={
                { "--d": `${(live.dead.length + i) * 0.12}s` } as CSSProperties
              }
            >
              <Favicon domain={w.domain} size={16} />
              <span className="text-ink/90">{w.name}</span>
              <span className="text-teal/80">· winning</span>
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

export function Check({ className = "text-teal" }: { className?: string }) {
  return (
    <svg
      className={`size-4 shrink-0 ${className}`}
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      aria-hidden
    >
      <path d="M4 10.5l4 4 8-9" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function Logo() {
  return (
    <Link href="/" className="flex items-center gap-2.5 text-ink">
      <span className="grid size-8 place-items-center rounded-[10px_10px_4px_4px] bg-gradient-to-b from-[#4a5570] to-[#151a27] shadow-[inset_0_1px_0_rgba(160,255,225,.5)]">
        <span className="font-serif text-sm text-teal">H</span>
      </span>
      <span className="font-serif text-2xl tracking-tight">Hindsight</span>
    </Link>
  );
}

// Opens CREEM checkout for one report (€9) or Pro (€49/month). Shows a toast if it can't.
export async function startCheckout(
  plan: "report" | "pro",
  id?: string,
): Promise<void> {
  const res = await fetch("/api/checkout", {
    method: "POST",
    body: JSON.stringify({ id, plan }),
  });
  const json = await res.json().catch(() => ({}));
  if (res.status === 401) return goSignIn("Sign in to unlock reports.");
  if (res.ok) window.location.href = json.url;
  else
    toast.error("Couldn't open checkout", {
      description: json.error ?? `Request failed (${res.status})`,
    });
}

export const COUNTRIES = ["Finland", "Sweden", "Norway", "Denmark", "Estonia", "Germany", "France", "Netherlands", "Spain", "Italy", "United Kingdom", "Ireland", "Poland", "United States", "Canada", "India", "Pakistan", "United Arab Emirates", "Saudi Arabia", "Singapore", "Australia", "Brazil", "Nigeria", "Japan"];

// Searchable market picker: "Worldwide" or one country (any name can be typed).
export function MarketPicker({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [open]);
  const list = ["Worldwide", ...COUNTRIES].filter((c) => c.toLowerCase().includes(q.trim().toLowerCase()));
  const typed = q.trim();
  const pick = (c: string) => {
    onChange(c);
    setOpen(false);
    setQ("");
  };
  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="listbox"
        aria-expanded={open}
        className="flex items-center gap-2 rounded-full border border-white/10 bg-white/[.04] px-3.5 py-1.5 text-sm text-ink transition hover:border-white/25"
      >
        <svg className="size-4 text-muted" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden>
          <circle cx="10" cy="10" r="7.5" />
          <path d="M2.5 10h15M10 2.5c2.2 2.3 2.2 12.7 0 15M10 2.5c-2.2 2.3-2.2 12.7 0 15" />
        </svg>
        {value}
        <svg className={`size-3.5 text-muted transition ${open ? "rotate-180" : ""}`} viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
          <path d="M5 8l5 5 5-5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
      {open && (
        <div className="absolute left-1/2 top-full z-30 mt-2 w-64 -translate-x-1/2 rounded-xl border border-white/10 bg-[#0d121d] p-1.5 text-left shadow-2xl shadow-black/70">
          <input
            autoFocus
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Escape") setOpen(false);
              if (e.key === "Enter") {
                e.preventDefault();
                if (list[0] || typed) pick(list[0] ?? typed);
              }
            }}
            placeholder="Search a country…"
            aria-label="Search a country"
            className="w-full rounded-lg bg-white/5 px-3 py-2 text-sm outline-none placeholder:text-muted/60"
          />
          <ul role="listbox" className="mt-1 max-h-60 overflow-auto">
            {list.map((c) => (
              <li key={c}>
                <button
                  type="button"
                  role="option"
                  aria-selected={c === value}
                  onClick={() => pick(c)}
                  className={`flex w-full items-center justify-between rounded-lg px-3 py-1.5 text-sm transition hover:bg-white/5 ${c === value ? "text-teal" : "text-ink/90"}`}
                >
                  {c}
                  {c === value && <Check />}
                </button>
              </li>
            ))}
            {typed && !list.some((c) => c.toLowerCase() === typed.toLowerCase()) && (
              <li>
                <button type="button" onClick={() => pick(typed)} className="w-full rounded-lg px-3 py-1.5 text-left text-sm text-teal hover:bg-white/5">
                  Use &ldquo;{typed}&rdquo;
                </button>
              </li>
            )}
          </ul>
        </div>
      )}
    </div>
  );
}

// Send the visitor to sign in, then back to where they were.
export function goSignIn(message?: string) {
  if (message) toast.info(message);
  const back = window.location.pathname + window.location.search;
  window.location.href = `/signin?callbackUrl=${encodeURIComponent(back)}`;
}

function Avatar({ name, image, size = 32 }: { name?: string | null; image?: string | null; size?: number }) {
  return image ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={image} alt="" width={size} height={size} className="rounded-full" referrerPolicy="no-referrer" />
  ) : (
    <span className="grid place-items-center rounded-full bg-white/10 text-xs font-semibold text-ink" style={{ width: size, height: size }}>
      {(name ?? "?").slice(0, 1).toUpperCase()}
    </span>
  );
}

// Top-right of every page: "Sign in", or the user's avatar with a menu.
export function AccountMenu() {
  const { data, status } = useSession();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [open]);

  if (status === "loading") return <span className="size-8 animate-pulse rounded-full bg-white/10" />;
  if (!data?.user)
    return (
      <Link href="/signin" className="rounded-full border border-white/15 px-4 py-1.5 text-sm text-ink transition hover:border-white/35">
        Sign in
      </Link>
    );
  const u = data.user;
  const item = "block w-full rounded-lg px-3 py-2 text-left text-sm text-ink/90 transition hover:bg-white/5";
  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label="Account menu"
        className="flex items-center gap-2 rounded-full p-0.5 ring-white/20 transition hover:ring-2"
      >
        <Avatar name={u.name ?? u.email} image={u.image} />
      </button>
      {open && (
        <div role="menu" className="absolute right-0 top-full z-40 mt-2 w-60 rounded-xl border border-white/10 bg-[#0d121d] p-1.5 shadow-2xl shadow-black/70">
          <div className="px-3 py-2">
            <p className="truncate text-sm font-medium text-ink">{u.name ?? "Your account"}</p>
            <p className="truncate text-xs text-muted">{u.email}</p>
          </div>
          <div className="my-1 h-px bg-white/5" />
          <Link role="menuitem" href="/dashboard" className={item}>
            My reports
          </Link>
          <Link role="menuitem" href="/billing" className={item}>
            Plan &amp; billing
          </Link>
          <Link role="menuitem" href="/settings" className={item}>
            Settings
          </Link>
          {u.isAdmin && (
            <Link role="menuitem" href="/admin" className={`${item} text-teal`}>
              Admin
            </Link>
          )}
          <div className="my-1 h-px bg-white/5" />
          <button role="menuitem" onClick={() => signOut({ callbackUrl: "/" })} className={item}>
            Sign out
          </button>
        </div>
      )}
    </div>
  );
}

// Standard frame for account pages.
export function AppShell({ children, wide = false }: { children: ReactNode; wide?: boolean }) {
  return (
    <main className="relative flex flex-1 flex-col">
      <Aurora dim />
      <nav className="mx-auto flex w-full max-w-5xl items-center justify-between px-4 py-6 sm:px-6">
        <Logo />
        <AccountMenu />
      </nav>
      <div className={`mx-auto w-full ${wide ? "max-w-5xl" : "max-w-3xl"} px-4 pb-16 sm:px-6`}>{children}</div>
      <footer className="mx-auto mt-auto w-full max-w-5xl px-4 pb-8 text-xs text-muted sm:px-6">
        <LegalLinks />
      </footer>
    </main>
  );
}

export function LegalLinks() {
  return (
    <span className="inline-flex gap-4">
      <Link href="/privacy" className="hover:text-ink">Privacy</Link>
      <Link href="/terms" className="hover:text-ink">Terms</Link>
    </span>
  );
}
