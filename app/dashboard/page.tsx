"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { AppShell, goSignIn, startCheckout } from "../ui";

type Row = { id: string; idea: string; region: string; createdAt: string; verdict: string; risk: number; dead: number; winners: number };
type Me = { usage: { reportsToday: number; limit: number }; plan: { name: string } };

const date = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
const risk = (r: number) => (r >= 7 ? "bg-rose/10 text-rose" : r >= 4 ? "bg-amber/10 text-amber" : "bg-teal/10 text-teal");

function Stat({ label, value, children }: { label: string; value: string; children?: React.ReactNode }) {
  return (
    <div className="bg-surface p-5">
      <p className="text-xs font-medium text-muted">{label}</p>
      <p className="mt-2 text-2xl font-semibold tabular-nums tracking-tight">{value}</p>
      {children}
    </div>
  );
}

export default function Dashboard() {
  const [rows, setRows] = useState<Row[] | null>(null);
  const [me, setMe] = useState<Me | null>(null);
  const [confirmId, setConfirmId] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/me/reports").then(async (r) => {
      if (r.status === 401) return goSignIn();
      setRows(r.ok ? await r.json() : []);
    });
    fetch("/api/me")
      .then((r) => (r.ok ? r.json() : null))
      .then(setMe)
      .catch(() => {});
  }, []);

  async function remove(id: string) {
    const r = await fetch(`/api/report/${id}`, { method: "DELETE" });
    if (!r.ok) return toast.error("Couldn't delete the report");
    setRows((rs) => rs?.filter((x) => x.id !== id) ?? null);
    setConfirmId(null);
    toast.success("Report deleted");
  }

  const pro = me?.plan.name === "Pro";
  return (
    <AppShell wide>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Reports</h1>
          <p className="mt-1 text-sm text-muted">Every idea you&apos;ve researched, newest first.</p>
        </div>
        <Link href="/" className="btn-primary rounded-lg px-4 py-2 text-sm">
          New report
        </Link>
      </div>

      <div className="mt-8 grid gap-px overflow-hidden rounded-xl border border-line bg-line sm:grid-cols-3">
        <Stat label="Total reports" value={rows ? String(rows.length) : "–"} />
        <Stat label="Used today" value={me ? `${me.usage.reportsToday} / ${me.usage.limit}` : "–"} />
        <Stat label="Plan" value={me ? me.plan.name : "–"}>
          {me && !pro && (
            <button onClick={() => startCheckout("pro")} className="mt-1 text-xs text-muted underline-offset-2 hover:text-ink hover:underline">
              Upgrade to Pro · 30 reports a day
            </button>
          )}
        </Stat>
      </div>

      {rows === null ? (
        <div className="mt-8 space-y-2">
          {[0, 1, 2, 3].map((k) => (
            <div key={k} className="h-16 animate-pulse rounded-lg bg-subtle" />
          ))}
        </div>
      ) : rows.length === 0 ? (
        <div className="mt-8 rounded-xl border border-dashed border-line-strong p-12 text-center">
          <p className="font-semibold tracking-tight">No reports yet</p>
          <p className="mx-auto mt-1 max-w-sm text-sm text-muted">Type a startup idea and we&apos;ll show who died trying it, who won, and how to do better.</p>
          <Link href="/" className="btn-primary mt-5 inline-block rounded-lg px-4 py-2 text-sm">
            Research your first idea
          </Link>
        </div>
      ) : (
        <div className="glass mt-8 overflow-hidden">
          <div className="hidden grid-cols-[1fr_7rem_6rem_9rem_7rem] gap-4 border-b border-line bg-subtle px-5 py-2.5 text-xs font-medium text-muted md:grid">
            <span>Idea</span>
            <span>Market</span>
            <span>Risk</span>
            <span>Companies</span>
            <span className="text-right">Created</span>
          </div>
          <ul className="divide-y divide-line">
            {rows.map((r) => (
              <li key={r.id} className="group relative grid gap-2 px-5 py-4 transition hover:bg-subtle md:grid-cols-[1fr_7rem_6rem_9rem_7rem] md:items-center md:gap-4">
                <div className="min-w-0">
                  <Link href={`/report/${r.id}`} className="block truncate font-medium after:absolute after:inset-0">
                    {r.idea}
                  </Link>
                  {r.verdict && <p className="mt-0.5 truncate text-sm text-muted">{r.verdict}</p>}
                </div>
                <span className="truncate text-sm text-muted">{r.region}</span>
                <span>
                  {r.risk > 0 && <span className={`rounded-md px-2 py-0.5 text-xs font-medium tabular-nums ${risk(r.risk)}`}>{r.risk}/10</span>}
                </span>
                <span className="text-sm text-muted">
                  <span className="text-rose">{r.dead}</span> died · <span className="text-teal">{r.winners}</span> won
                </span>
                <span className="relative z-10 flex items-center justify-end gap-2 text-sm text-muted">
                  {confirmId === r.id ? (
                    <>
                      <button onClick={() => remove(r.id)} className="rounded-md bg-rose px-2.5 py-1 text-xs font-medium text-white">
                        Delete
                      </button>
                      <button onClick={() => setConfirmId(null)} className="rounded-md px-2 py-1 text-xs hover:text-ink">
                        Cancel
                      </button>
                    </>
                  ) : (
                    <>
                      <span className="hidden tabular-nums md:inline md:group-hover:hidden md:group-focus-within:hidden">{date(r.createdAt)}</span>
                      <button
                        onClick={() => setConfirmId(r.id)}
                        className="rounded-md px-2 py-1 text-xs hover:bg-rose/10 hover:text-rose md:hidden md:group-hover:block md:group-focus-within:block"
                        aria-label={`Delete report: ${r.idea}`}
                      >
                        Delete
                      </button>
                    </>
                  )}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </AppShell>
  );
}
