"use client";

import Link from "next/link";
import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import { signOut, useSession } from "next-auth/react";
import { toast } from "sonner";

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

const STAGES = ["Searching the web", "Finding who died and who won", "Digging up old websites", "Writing your pre-mortem"];
const BAR = ["10%", "32%", "52%", "95%"];

const host = (url: string) => {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
};

export type Company = { name: string; domain: string };
export type Live = {
  stage: number;
  sources: { title: string; url: string }[];
  dead: Company[];
  winners: Company[];
  archives: Record<string, boolean>;
  title?: string; // short report title, sent early in the run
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
      className="shrink-0 rounded-[5px] bg-subtle"
      loading="lazy"
    />
  );
}

function StepIcon({ state }: { state: "done" | "now" | "todo" }) {
  if (state === "done")
    return (
      <span className="grid size-5 shrink-0 place-items-center rounded-full bg-teal/15">
        <Check className="size-3 text-teal" />
      </span>
    );
  if (state === "now") return <span className="toast-spinner m-[3px] shrink-0" />;
  return <span className="m-[3px] size-3.5 shrink-0 rounded-full border-2 border-line-strong" />;
}

function CompanyList({ title, items, tone, note, waiting }: { title: string; items: Company[]; tone: string; note: (c: Company) => string; waiting: boolean }) {
  return (
    <div>
      <p className="flex items-center justify-between text-xs font-medium text-muted">
        {title}
        <span className="tabular-nums">{items.length || ""}</span>
      </p>
      <ul className="mt-2 space-y-1">
        {items.length === 0 &&
          (waiting ? [0, 1, 2].map((k) => <li key={k} className="h-7 animate-pulse rounded-md bg-subtle" />) : <li className="text-sm text-muted">None found</li>)}
        {items.map((c, i) => (
          <li key={c.name} className="pop flex items-center gap-2 rounded-md px-1 py-1 text-sm" style={{ "--d": `${i * 0.08}s` } as CSSProperties}>
            <Favicon domain={c.domain} size={16} />
            <span className="min-w-0 flex-1 truncate">{c.name}</span>
            <span className={`shrink-0 text-xs ${tone}`}>{note(c)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

// Real progress streamed from the server: steps, a clock, the sources being read and the companies found.
export function LiveProgress({ idea, region, live }: { idea: string; region: string; live: Live }) {
  const [secs, setSecs] = useState(0);
  const [tick, setTick] = useState(0);
  useEffect(() => {
    const a = setInterval(() => setSecs((n) => n + 1), 1000);
    const b = setInterval(() => setTick((n) => n + 1), 2200);
    return () => {
      clearInterval(a);
      clearInterval(b);
    };
  }, []);

  const { stage, sources, dead, winners, archives } = live;
  const checked = Object.keys(archives).length;
  const detail = [
    sources.length ? `${sources.length} sources found` : "Looking for everyone who tried this",
    dead.length + winners.length ? `${dead.length} shut down · ${winners.length} still winning` : "Reading the sources",
    stage >= 2 ? `${checked} of ${dead.length} old sites checked` : "Archived homepages and prices",
    stage === 3 ? "Usually 40–60 seconds" : "Sourced verdict, playbook and pricing",
  ];
  // Show four sources at a time, scrolling through everything that was read.
  const shown = sources.length ? Array.from({ length: Math.min(4, sources.length) }, (_, i) => sources[(tick + i) % sources.length]) : [];

  return (
    <div className="glass overflow-hidden text-left" role="status" aria-live="polite">
      <div className="flex items-start justify-between gap-6 p-5 sm:p-6">
        <div className="min-w-0">
          <p className="flex items-center gap-2 text-xs font-medium text-muted">
            <span className="pulse-dot size-2 rounded-full bg-blue" /> Researching · {region}
          </p>
          <p className="mt-1.5 truncate text-lg font-semibold tracking-tight" title={idea}>
            {live.title || idea}
          </p>
        </div>
        <div className="shrink-0 text-right">
          <p className="font-mono text-xl tabular-nums">
            {Math.floor(secs / 60)}:{String(secs % 60).padStart(2, "0")}
          </p>
          <p className="text-xs text-muted">usually about 1:20</p>
        </div>
      </div>
      <div className="h-0.5 bg-subtle">
        <div className="h-full bg-blue transition-[width] ease-out" style={{ width: BAR[stage], transitionDuration: stage === 3 ? "70s" : "1s" }} />
      </div>

      <div className="grid md:grid-cols-[16rem_1fr]">
        <ol className="space-y-5 border-b border-line p-5 sm:p-6 md:border-b-0 md:border-r">
          {STAGES.map((label, i) => (
            <li key={label} className="flex gap-3">
              <StepIcon state={i < stage ? "done" : i === stage ? "now" : "todo"} />
              <div className={`min-w-0 ${i > stage ? "opacity-50" : ""}`}>
                <p className="text-sm font-medium leading-5">{label}</p>
                <p className="mt-0.5 text-xs text-muted">{detail[i]}</p>
              </div>
            </li>
          ))}
        </ol>

        <div className="min-w-0 p-5 sm:p-6">
          <p className="text-xs font-medium text-muted">{sources.length ? "Reading" : "Searching the web…"}</p>
          <ul className="mt-2 space-y-1">
            {shown.length === 0 && [0, 1, 2, 3].map((k) => <li key={k} className="h-7 animate-pulse rounded-md bg-subtle" />)}
            {shown.map((x) => (
              <li key={x.url} className="ticker flex items-center gap-2 rounded-md px-1 py-1 text-sm">
                <Favicon domain={host(x.url)} size={16} />
                <span className="min-w-0 flex-1 truncate">{x.title}</span>
                <span className="hidden shrink-0 text-xs text-muted sm:inline">{host(x.url)}</span>
              </li>
            ))}
          </ul>

          <div className="mt-6 grid gap-6 border-t border-line pt-5 sm:grid-cols-2">
            <CompanyList
              title="Shut down"
              items={dead}
              tone="text-muted"
              waiting={stage < 2}
              note={(c) => (c.name in archives ? (archives[c.name] ? "archive found" : "no archive") : "")}
            />
            <CompanyList title="Still winning" items={winners} tone="text-teal" waiting={stage < 2} note={() => "winning"} />
          </div>
        </div>
      </div>

      <p className="border-t border-line bg-subtle px-5 py-3 text-xs text-muted sm:px-6">
        Keep this tab open. When it&apos;s ready the report opens here and is saved under Reports.
      </p>
    </div>
  );
}

export function Check({ className = "size-4 text-teal" }: { className?: string }) {
  return (
    <svg
      className={`shrink-0 ${className}`}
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
    <Link href="/" className="flex items-center gap-2 text-ink">
      <span className="grid size-6 place-items-center rounded-md bg-ink text-[13px] font-bold text-bg">H</span>
      <span className="text-[15px] font-semibold tracking-tight">Hindsight</span>
    </Link>
  );
}

// Light/dark switch. The choice is saved; until then the system setting applies (see layout.tsx).
export function ThemeToggle() {
  function toggle() {
    const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    try {
      localStorage.setItem("theme", next);
    } catch {}
  }
  return (
    <button
      type="button"
      onClick={toggle}
      aria-label="Toggle dark mode"
      className="grid size-8 place-items-center rounded-md text-muted transition hover:bg-subtle hover:text-ink"
    >
      <svg className="size-4 dark:hidden" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden>
        <path d="M16.5 12.2A7 7 0 017.8 3.5a7 7 0 108.7 8.7z" />
      </svg>
      <svg className="hidden size-4 dark:block" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden>
        <circle cx="10" cy="10" r="3.2" />
        <path d="M10 2v1.5M10 16.5V18M2 10h1.5M16.5 10H18M4.3 4.3l1.1 1.1M14.6 14.6l1.1 1.1M4.3 15.7l1.1-1.1M14.6 5.4l1.1-1.1" />
      </svg>
    </button>
  );
}

// Sticky top bar used on every page.
export function TopNav({ wide = true }: { wide?: boolean }) {
  const { data } = useSession();
  const link = "rounded-md px-2.5 py-1.5 text-sm text-muted transition hover:bg-subtle hover:text-ink";
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-bg/80 backdrop-blur">
      <nav className={`mx-auto flex h-14 w-full ${wide ? "max-w-6xl" : "max-w-5xl"} items-center justify-between gap-4 px-4 sm:px-6`}>
        <div className="flex items-center gap-6">
          <Logo />
          {data?.user && (
            <div className="hidden items-center gap-1 sm:flex">
              <Link href="/dashboard" className={link}>Reports</Link>
              <Link href="/billing" className={link}>Billing</Link>
              {data.user.isAdmin && <Link href="/admin" className={link}>Admin</Link>}
            </div>
          )}
        </div>
        <div className="flex items-center gap-2">
          <ThemeToggle />
          <AccountMenu />
        </div>
      </nav>
    </header>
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
        className="flex items-center gap-2 rounded-md border border-line bg-surface px-3 py-1.5 text-sm text-ink transition hover:border-line-strong"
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
        <div className="absolute left-0 top-full z-50 mt-2 w-64 rounded-lg border border-line bg-surface p-1 text-left shadow-lg">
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
            className="w-full rounded-md bg-subtle px-3 py-2 text-sm outline-none placeholder:text-muted/60"
          />
          <ul role="listbox" className="mt-1 max-h-60 overflow-auto">
            {list.map((c) => (
              <li key={c}>
                <button
                  type="button"
                  role="option"
                  aria-selected={c === value}
                  onClick={() => pick(c)}
                  className={`flex w-full items-center justify-between rounded-md px-3 py-1.5 text-sm transition hover:bg-subtle ${c === value ? "bg-subtle font-medium text-ink" : "text-ink/80"}`}
                >
                  {c}
                  {c === value && <Check className="size-4 text-ink" />}
                </button>
              </li>
            ))}
            {typed && !list.some((c) => c.toLowerCase() === typed.toLowerCase()) && (
              <li>
                <button type="button" onClick={() => pick(typed)} className="w-full rounded-md px-3 py-1.5 text-left text-sm text-blue hover:bg-subtle">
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
    <span className="grid place-items-center rounded-full bg-subtle text-xs font-semibold text-ink" style={{ width: size, height: size }}>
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

  if (status === "loading") return <span className="size-8 animate-pulse rounded-full bg-subtle" />;
  if (!data?.user)
    return (
      <Link href="/signin" className="btn-primary rounded-md px-3.5 py-1.5 text-sm">
        Sign in
      </Link>
    );
  const u = data.user;
  const item = "block w-full rounded-md px-3 py-2 text-left text-sm text-ink/90 transition hover:bg-subtle";
  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label="Account menu"
        className="flex items-center gap-2 rounded-full p-0.5 ring-line-strong transition hover:ring-2"
      >
        <Avatar name={u.name ?? u.email} image={u.image} />
      </button>
      {open && (
        <div role="menu" className="absolute right-0 top-full z-40 mt-2 w-60 rounded-lg border border-line bg-surface p-1 shadow-lg">
          <div className="px-3 py-2">
            <p className="truncate text-sm font-medium text-ink">{u.name ?? "Your account"}</p>
            <p className="truncate text-xs text-muted">{u.email}</p>
          </div>
          <div className="my-1 h-px bg-line" />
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
          <div className="my-1 h-px bg-line" />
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
    <main className="flex flex-1 flex-col">
      <TopNav />
      <div className={`mx-auto w-full ${wide ? "max-w-6xl" : "max-w-3xl"} px-4 pb-16 pt-10 sm:px-6`}>{children}</div>
      <footer className="mx-auto mt-auto flex w-full max-w-6xl items-center justify-between border-t border-line px-4 py-6 text-xs text-muted sm:px-6">
        <span>Hindsight</span>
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
