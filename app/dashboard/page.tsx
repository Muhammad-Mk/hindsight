"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { AppShell, goSignIn } from "../ui";

type Row = { id: string; idea: string; region: string; createdAt: string; verdict: string; risk: number; dead: number; winners: number };

const date = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
const riskColor = (r: number) => (r >= 7 ? "text-rose" : r >= 4 ? "text-amber" : "text-teal");

export default function Dashboard() {
  const [rows, setRows] = useState<Row[] | null>(null);
  const [confirmId, setConfirmId] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/me/reports").then(async (r) => {
      if (r.status === 401) return goSignIn();
      setRows(r.ok ? await r.json() : []);
    });
  }, []);

  async function remove(id: string) {
    const r = await fetch(`/api/report/${id}`, { method: "DELETE" });
    if (!r.ok) return toast.error("Couldn't delete the report");
    setRows((rs) => rs?.filter((x) => x.id !== id) ?? null);
    setConfirmId(null);
    toast.success("Report deleted");
  }

  return (
    <AppShell wide>
      <div className="flex flex-wrap items-end justify-between gap-4 pt-6">
        <div>
          <p className="text-xs uppercase tracking-[.25em] text-muted">Your account</p>
          <h1 className="mt-1 font-serif text-5xl tracking-tight">My reports</h1>
        </div>
        <Link href="/" className="btn-primary rounded-full px-5 py-2.5 text-sm">
          New report
        </Link>
      </div>

      {rows === null ? (
        <div className="mt-10 grid gap-4 md:grid-cols-2">
          {[0, 1, 2, 3].map((k) => (
            <div key={k} className="h-40 animate-pulse rounded-[20px] bg-white/[.04]" />
          ))}
        </div>
      ) : rows.length === 0 ? (
        <div className="glass solid mt-10 p-10 text-center">
          <p className="font-serif text-3xl">No reports yet</p>
          <p className="mx-auto mt-2 max-w-md text-muted">Type a startup idea and we&apos;ll show you who died trying it, who won, and how to do better.</p>
          <Link href="/" className="btn-primary mt-6 inline-block rounded-full px-5 py-2.5 text-sm">
            Research your first idea
          </Link>
        </div>
      ) : (
        <ul className="mt-10 grid gap-4 md:grid-cols-2">
          {rows.map((r) => (
            <li key={r.id} className="glass solid group relative flex flex-col p-6">
              <div className="flex items-start justify-between gap-3 text-xs text-muted">
                <span>
                  {date(r.createdAt)} · {r.region}
                </span>
                {r.risk > 0 && <span className={`font-medium ${riskColor(r.risk)}`}>Risk {r.risk}/10</span>}
              </div>
              <Link href={`/report/${r.id}`} className="mt-3 font-serif text-2xl leading-tight after:absolute after:inset-0 hover:text-teal">
                {r.idea}
              </Link>
              {r.verdict && <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-muted">{r.verdict}</p>}
              <div className="mt-auto flex items-center justify-between gap-3 pt-5 text-xs">
                <span className="text-muted">
                  <span className="text-rose">{r.dead} died</span> · <span className="text-teal">{r.winners} winning</span>
                </span>
                {confirmId === r.id ? (
                  <span className="relative z-10 flex items-center gap-2">
                    <span className="text-muted">Delete?</span>
                    <button onClick={() => remove(r.id)} className="rounded-full bg-rose/15 px-3 py-1 text-rose hover:bg-rose/25">
                      Delete
                    </button>
                    <button onClick={() => setConfirmId(null)} className="rounded-full px-3 py-1 text-muted hover:text-ink">
                      Cancel
                    </button>
                  </span>
                ) : (
                  <button
                    onClick={() => setConfirmId(r.id)}
                    className="relative z-10 rounded-full px-3 py-1 text-muted opacity-0 transition hover:text-rose focus:opacity-100 group-hover:opacity-100"
                    aria-label={`Delete report: ${r.idea}`}
                  >
                    Delete
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </AppShell>
  );
}
