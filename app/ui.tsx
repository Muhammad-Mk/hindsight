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
      className="shrink-0 rounded-[5px] bg-subtle"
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
    <div className="glass p-5 sm:p-6" role="status" aria-live="polite">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="text-xs font-medium text-muted">
            Researching
          </p>
          <p className="mt-1 truncate text-xl font-semibold tracking-tight">
            {idea}
          </p>
        </div>
        <div className="shrink-0 text-right">
          <p className="font-mono text-2xl tabular-nums tracking-tight">
            {Math.floor(secs / 60)}:{String(secs % 60).padStart(2, "0")}
          </p>
          <p className="text-[11px] text-muted">usually about 1:20</p>
        </div>
      </div>

      <div className="mt-4 h-1 overflow-hidden rounded-full bg-subtle">
        <div
          className="h-full rounded-full bg-ink transition-[width] ease-out"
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
                className={`mx-[3px] size-2.5 shrink-0 rounded-full ${i === live.stage ? "pulse-dot bg-teal" : "bg-line-strong"}`}
              />
            )}
            <span className={i === live.stage ? "text-ink" : "text-muted"}>
              {label}
            </span>
          </li>
        ))}
      </ul>

      <div className="mt-5 rounded-lg border border-line bg-subtle px-4 py-3">
        <p className="text-xs font-medium text-muted">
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
              className="pop flex items-center gap-2 rounded-md border border-line bg-surface py-1 pl-1.5 pr-3 text-xs"
              style={{ "--d": `${i * 0.12}s` } as CSSProperties}
            >
              <Favicon domain={d.domain} size={16} />
              <span className="text-ink/90">{d.name}</span>
              <span className="text-rose">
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
              className="pop flex items-center gap-2 rounded-md border border-line bg-surface py-1 pl-1.5 pr-3 text-xs"
              style={
                { "--d": `${(live.dead.length + i) * 0.12}s` } as CSSProperties
              }
            >
              <Favicon domain={w.domain} size={16} />
              <span className="text-ink/90">{w.name}</span>
              <span className="text-teal">· winning</span>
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
        <div className="absolute left-1/2 top-full z-30 mt-2 w-64 -translate-x-1/2 rounded-lg border border-line bg-surface p-1 text-left shadow-lg">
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
                  className={`flex w-full items-center justify-between rounded-md px-3 py-1.5 text-sm transition hover:bg-subtle ${c === value ? "text-teal" : "text-ink/90"}`}
                >
                  {c}
                  {c === value && <Check />}
                </button>
              </li>
            ))}
            {typed && !list.some((c) => c.toLowerCase() === typed.toLowerCase()) && (
              <li>
                <button type="button" onClick={() => pick(typed)} className="w-full rounded-md px-3 py-1.5 text-left text-sm text-teal hover:bg-subtle">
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
