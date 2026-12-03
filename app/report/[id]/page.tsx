"use client";

import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import type { Report, Snapshot } from "@/lib/report";

type Claim = Report["dead"][number]["cause_of_death"][number];
type Data = {
  idea: string;
  paid: boolean;
  snapshots: Snapshot[];
  report: Partial<Report> & Pick<Report, "summary" | "dead" | "winners">;
  locked?: { dead: number; winners: number };
};

function Claims({ items }: { items: Claim[] }) {
  return (
    <ul className="list-disc space-y-1 pl-5">
      {items.map((c, i) => (
        <li key={i}>
          {c.text}{" "}
          <a className="text-xs text-blue-700 underline dark:text-blue-400" href={c.source_url} target="_blank" rel="noreferrer">
            source
          </a>{" "}
          <span className="text-xs text-zinc-500">({c.confidence})</span>
        </li>
      ))}
    </ul>
  );
}

const card = "rounded-lg border border-zinc-200 p-4 dark:border-zinc-800";

export default function ReportPage() {
  const { id } = useParams<{ id: string }>();
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState("");

  // Poll while unpaid so the CREEM webhook unlocks the report live.
  useEffect(() => {
    let stop = false;
    async function tick() {
      const res = await fetch(`/api/report/${id}`);
      const json = await res.json();
      if (stop) return;
      if (!res.ok) return setError(json.error);
      setData(json);
      if (!json.paid) setTimeout(tick, 3000);
    }
    tick();
    return () => {
      stop = true;
    };
  }, [id]);

  async function unlock() {
    const res = await fetch("/api/checkout", { method: "POST", body: JSON.stringify({ id }) });
    const json = await res.json();
    if (res.ok) window.location.href = json.url;
    else setError(json.error);
  }

  if (error) return <main className="mx-auto max-w-3xl px-4 py-16 text-red-600">{error}</main>;
  if (!data) return <main className="mx-auto max-w-3xl px-4 py-16">Loading…</main>;
  const { report, snapshots, paid, locked } = data;

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-12">
      <a href="/" className="text-sm text-zinc-500">← Hindsight</a>
      <h1 className="text-3xl font-semibold">{data.idea}</h1>
      <p className="text-zinc-700 dark:text-zinc-300">{report.summary}</p>

      <section className="flex flex-col gap-3">
        <h2 className="text-xl font-semibold">Why they died</h2>
        {report.dead.map((d) => {
          const snap = snapshots.find((s) => s.company === d.name);
          return (
            <div key={d.name} className={card}>
              <h3 className="font-semibold">{d.name} <span className="font-normal text-zinc-500">{d.years}</span></h3>
              <p className="text-sm">Old pricing: {d.old_pricing}</p>
              {snap && (
                <details className="my-2 rounded bg-zinc-50 p-2 text-sm dark:bg-zinc-900">
                  <summary>Their homepage on {snap.as_of.slice(0, 10)}: {snap.title}</summary>
                  <p className="mt-2 whitespace-pre-wrap text-zinc-600 dark:text-zinc-400">{snap.excerpt.slice(0, 1200)}</p>
                </details>
              )}
              <Claims items={d.cause_of_death} />
            </div>
          );
        })}
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-xl font-semibold">Why they won</h2>
        {report.winners.map((w) => (
          <div key={w.name} className={card}>
            <h3 className="font-semibold">{w.name}</h3>
            <p className="text-sm">Pricing today: {w.pricing_today}</p>
            <Claims items={w.what_they_did_differently} />
          </div>
        ))}
      </section>

      {paid ? (
        <>
          <section className={card}>
            <h2 className="mb-2 text-xl font-semibold">Your playbook</h2>
            <ol className="list-decimal space-y-1 pl-5">{report.playbook?.map((p) => <li key={p}>{p}</li>)}</ol>
            <h3 className="mt-4 font-semibold">Where to beat today&apos;s winners</h3>
            <ul className="list-disc space-y-1 pl-5">{report.beat_the_winners?.map((p) => <li key={p}>{p}</li>)}</ul>
          </section>
          {report.suggested_pricing && (
            <section className={card}>
              <h2 className="mb-2 text-xl font-semibold">Suggested pricing</h2>
              <p>
                <b>{report.suggested_pricing.product_name}</b>: €{report.suggested_pricing.price_eur} {report.suggested_pricing.billing}
              </p>
              <p className="text-sm text-zinc-600 dark:text-zinc-400">{report.suggested_pricing.why}</p>
            </section>
          )}
        </>
      ) : (
        <section className={`${card} flex flex-col items-start gap-3 bg-zinc-50 dark:bg-zinc-900`}>
          <p>
            Unlock {locked?.dead ?? 0} more dead companies, {locked?.winners ?? 0} more winners, your playbook and suggested pricing.
          </p>
          <button onClick={unlock} className="rounded-md bg-blue-900 px-4 py-2 font-medium text-white">
            Unlock the full report for €9
          </button>
        </section>
      )}
    </main>
  );
}
