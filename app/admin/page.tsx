"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { AppShell } from "../ui";

type Tab = "overview" | "users" | "reports" | "payments" | "subscriptions";
const TABS: { id: Tab; label: string }[] = [
  { id: "overview", label: "Overview" },
  { id: "users", label: "Users" },
  { id: "reports", label: "Reports" },
  { id: "payments", label: "Payments" },
  { id: "subscriptions", label: "Subscriptions" },
];

/* eslint-disable @typescript-eslint/no-explicit-any -- admin rows are rendered as plain tables */
type Row = Record<string, any>;

const when = (iso?: string | null) =>
  iso ? new Date(iso).toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "—";
const money = (cents?: number | null, currency?: string | null) =>
  cents == null ? "—" : new Intl.NumberFormat("en-IE", { style: "currency", currency: currency ?? "EUR" }).format(cents / 100);

function Badge({ children, tone = "muted" }: { children: React.ReactNode; tone?: "teal" | "rose" | "amber" | "muted" }) {
  const c = { teal: "bg-teal/10 text-teal", rose: "bg-rose/10 text-rose", amber: "bg-amber/10 text-amber", muted: "bg-subtle text-muted" }[tone];
  return <span className={`inline-block rounded-md px-1.5 py-0.5 text-[11px] font-medium ${c}`}>{children}</span>;
}

function Stat({ label, value, sub }: { label: string; value: React.ReactNode; sub?: string }) {
  return (
    <div className="glass p-5">
      <p className="text-xs font-medium text-muted">{label}</p>
      <p className="mt-2 text-3xl font-semibold tracking-tight tabular-nums leading-none">{value}</p>
      {sub && <p className="mt-2 text-xs text-muted">{sub}</p>}
    </div>
  );
}

const COLUMNS: Record<Exclude<Tab, "overview">, { head: string; cell: (r: Row) => React.ReactNode; right?: boolean }[]> = {
  users: [
    { head: "User", cell: (r) => (<div><p className="text-ink">{r.name ?? "—"}</p><p className="text-xs text-muted">{r.email}</p></div>) },
    { head: "Company", cell: (r) => (<div><p>{r.company ?? "—"}</p><p className="text-xs capitalize text-muted">{r.role ?? ""}</p></div>) },
    { head: "Country", cell: (r) => r.country ?? "—" },
    { head: "Plan", cell: (r) => (r.plan && ["active", "trialing", "scheduled_cancel"].includes(r.plan) ? <Badge tone="teal">Pro</Badge> : <Badge>Free</Badge>) },
    { head: "Reports", cell: (r) => r.reports, right: true },
    { head: "Spent", cell: (r) => money(r.spent, "EUR"), right: true },
    { head: "Joined", cell: (r) => when(r.createdAt) },
  ],
  reports: [
    { head: "Idea", cell: (r) => (<Link href={`/report/${r.id}`} className="text-ink hover:underline">{r.idea}</Link>) },
    { head: "Market", cell: (r) => r.region },
    { head: "User", cell: (r) => r.email ?? <span className="text-muted">before accounts</span> },
    { head: "Risk", cell: (r) => (r.risk ? `${r.risk}/10` : "—"), right: true },
    { head: "Unlocked", cell: (r) => (r.unlocked ? <Badge tone="teal">Paid</Badge> : <Badge>Preview</Badge>) },
    { head: "Created", cell: (r) => when(r.createdAt) },
  ],
  payments: [
    { head: "User", cell: (r) => r.email },
    { head: "Item", cell: (r) => (r.kind === "pro" ? "Pro subscription" : r.reportId ? <Link href={`/report/${r.reportId}`} className="hover:underline">Report: {r.idea}</Link> : `Report: ${r.idea ?? "deleted"}`) },
    { head: "Status", cell: (r) => <Badge tone={r.status === "paid" ? "teal" : r.status === "refunded" ? "rose" : "amber"}>{r.status}</Badge> },
    { head: "Amount", cell: (r) => money(r.amount, r.currency), right: true },
    { head: "CREEM checkout", cell: (r) => <span className="font-mono text-xs text-muted">{r.creemCheckoutId ?? "—"}</span> },
    { head: "Date", cell: (r) => when(r.paidAt ?? r.createdAt) },
  ],
  subscriptions: [
    { head: "User", cell: (r) => r.email },
    { head: "Status", cell: (r) => <Badge tone={["active", "trialing"].includes(r.status) ? "teal" : r.status === "scheduled_cancel" ? "amber" : "rose"}>{r.status}</Badge> },
    { head: "Current period ends", cell: (r) => when(r.currentPeriodEnd) },
    { head: "Cancelled", cell: (r) => when(r.canceledAt) },
    { head: "CREEM id", cell: (r) => <span className="font-mono text-xs text-muted">{r.id}</span> },
    { head: "Started", cell: (r) => when(r.createdAt) },
  ],
};

function Table({ tab }: { tab: Exclude<Tab, "overview"> }) {
  const [q, setQ] = useState("");
  const [page, setPage] = useState(0);
  const [data, setData] = useState<{ rows: Row[]; more: boolean } | null>(null);

  useEffect(() => {
    let stop = false;
    const t = setTimeout(async () => {
      const r = await fetch(`/api/admin/${tab}?${new URLSearchParams({ q, page: String(page) })}`);
      if (!stop && r.ok) setData(await r.json());
    }, 250);
    return () => {
      stop = true;
      clearTimeout(t);
    };
  }, [tab, q, page]);

  const cols = COLUMNS[tab];
  return (
    <div className="mt-6">
      <input
        value={q}
        onChange={(e) => {
          setQ(e.target.value);
          setPage(0);
        }}
        placeholder={`Search ${tab}…`}
        aria-label={`Search ${tab}`}
        className="w-full max-w-sm rounded-lg border border-line bg-surface px-3 py-2 text-sm outline-none transition placeholder:text-muted/60 focus:border-line-strong focus:ring-4 focus:ring-ink/5"
      />
      <div className="glass mt-4 overflow-x-auto">
        <table className="w-full min-w-[720px] text-sm">
          <thead className="text-left text-xs font-medium text-muted">
            <tr>
              {cols.map((c) => (
                <th key={c.head} className={`px-4 py-3 font-normal ${c.right ? "text-right" : ""}`}>
                  {c.head}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {data === null ? (
              <tr>
                <td colSpan={cols.length} className="px-4 py-8 text-center text-muted">
                  Loading…
                </td>
              </tr>
            ) : data.rows.length === 0 ? (
              <tr>
                <td colSpan={cols.length} className="px-4 py-8 text-center text-muted">
                  Nothing found.
                </td>
              </tr>
            ) : (
              data.rows.map((r) => (
                <tr key={r.id} className="align-top transition hover:bg-subtle">
                  {cols.map((c) => (
                    <td key={c.head} className={`px-4 py-3 ${c.right ? "text-right tabular-nums" : ""}`}>
                      {c.cell(r)}
                    </td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
      <div className="mt-4 flex items-center justify-end gap-2 text-sm">
        <button disabled={page === 0} onClick={() => setPage((p) => p - 1)} className="rounded-lg border border-line bg-surface px-4 py-2 transition hover:bg-subtle disabled:opacity-40">
          Previous
        </button>
        <span className="px-2 text-muted">Page {page + 1}</span>
        <button disabled={!data?.more} onClick={() => setPage((p) => p + 1)} className="rounded-lg border border-line bg-surface px-4 py-2 transition hover:bg-subtle disabled:opacity-40">
          Next
        </button>
      </div>
    </div>
  );
}

function Overview({ go }: { go: (t: Tab) => void }) {
  const [d, setD] = useState<Row | null>(null);
  useEffect(() => {
    fetch("/api/admin/overview").then(async (r) => r.ok && setD(await r.json()));
  }, []);
  if (!d) return <div className="mt-6 h-40 animate-pulse rounded-xl bg-subtle" />;
  const revenue = (d.revenue as Row[]).map((x) => money(x.total, x.currency)).join(" + ") || money(0, "EUR");
  const payments = (d.revenue as Row[]).reduce((n, x) => n + x.payments, 0);
  return (
    <>
      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Users" value={d.users.total} sub={`+${d.users.week} this week`} />
        <Stat label="Reports" value={d.reports.total} sub={`${d.reports.day} today · ${d.reports.week} this week`} />
        <Stat label="Revenue" value={revenue} sub={`${payments} payments`} />
        <Stat label="Pro subscribers" value={d.activePro} sub={`MRR ${money(d.mrr, "EUR")}`} />
      </div>
      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        <div className="glass p-5">
          <div className="flex items-center justify-between">
            <h3 className="font-semibold tracking-tight text-lg">Latest research</h3>
            <button onClick={() => go("reports")} className="text-xs text-muted hover:text-ink">View all</button>
          </div>
          <ul className="mt-3 divide-y divide-line text-sm">
            {(d.recentReports as Row[]).map((r) => (
              <li key={r.id} className="flex items-baseline justify-between gap-3 py-2.5">
                <Link href={`/report/${r.id}`} className="truncate text-ink hover:underline">{r.idea}</Link>
                <span className="shrink-0 text-xs text-muted">{r.email ?? "—"} · {when(r.createdAt)}</span>
              </li>
            ))}
          </ul>
        </div>
        <div className="glass p-5">
          <div className="flex items-center justify-between">
            <h3 className="font-semibold tracking-tight text-lg">Latest payments</h3>
            <button onClick={() => go("payments")} className="text-xs text-muted hover:text-ink">View all</button>
          </div>
          <ul className="mt-3 divide-y divide-line text-sm">
            {(d.recentPayments as Row[]).length === 0 && <li className="py-2.5 text-muted">No payments yet.</li>}
            {(d.recentPayments as Row[]).map((r) => (
              <li key={r.id} className="flex items-baseline justify-between gap-3 py-2.5">
                <span className="truncate">{r.email} <span className="text-muted">· {r.kind === "pro" ? "Pro" : "Report"}</span></span>
                <span className="shrink-0 tabular-nums">{money(r.amount, r.currency)}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </>
  );
}

export default function Admin() {
  const [tab, setTab] = useState<Tab>("overview");
  const [allowed, setAllowed] = useState<boolean | null>(null);
  useEffect(() => {
    fetch("/api/admin/overview", { method: "HEAD" }).then((r) => setAllowed(r.ok));
  }, []);

  if (allowed === false)
    return (
      <AppShell>
        <p className="glass mt-10 p-8 text-center text-muted">Page not found.</p>
      </AppShell>
    );

  return (
    <AppShell wide>
      <div className="pt-6">
        <p className="text-xs font-medium text-muted">Admin</p>
        <h1 className="mt-1 font-semibold tracking-tight text-3xl">Control room</h1>
      </div>
      <nav className="mt-8 flex flex-wrap gap-1 border-b border-line" role="tablist">
        {TABS.map((t) => (
          <button
            key={t.id}
            role="tab"
            aria-selected={tab === t.id}
            onClick={() => setTab(t.id)}
            className={`-mb-px border-b-2 px-4 py-2.5 text-sm transition ${tab === t.id ? "border-ink text-ink" : "border-transparent text-muted hover:text-ink"}`}
          >
            {t.label}
          </button>
        ))}
      </nav>
      {allowed && (tab === "overview" ? <Overview go={setTab} /> : <Table key={tab} tab={tab} />)}
    </AppShell>
  );
}
