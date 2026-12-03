"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

const EXAMPLES = ["10-minute grocery delivery", "Juice press subscription", "Short-form premium streaming"];

export default function Home() {
  const router = useRouter();
  const [idea, setIdea] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function run(text: string) {
    setBusy(true);
    setError("");
    const res = await fetch("/api/report", { method: "POST", body: JSON.stringify({ idea: text }) });
    const data = await res.json();
    if (res.ok) return router.push(`/report/${data.id}`);
    setError(data.error ?? "Something went wrong");
    setBusy(false);
  }

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col justify-center gap-6 px-4 py-16">
      <h1 className="text-4xl font-semibold tracking-tight">Hindsight</h1>
      <p className="text-lg text-zinc-600 dark:text-zinc-400">
        Before you build a startup, see who died trying it, who won, and how you can do better.
      </p>
      <form
        className="flex flex-col gap-3 sm:flex-row"
        onSubmit={(e) => {
          e.preventDefault();
          run(idea);
        }}
      >
        <input
          className="flex-1 rounded-md border border-zinc-300 bg-transparent px-3 py-2 dark:border-zinc-700"
          placeholder="Your startup idea, e.g. 10-minute grocery delivery"
          value={idea}
          onChange={(e) => setIdea(e.target.value)}
          disabled={busy}
          aria-label="Startup idea"
        />
        <button className="rounded-md bg-blue-900 px-4 py-2 font-medium text-white disabled:opacity-50" disabled={busy || idea.trim().length < 3}>
          {busy ? "Opening the graveyard…" : "Check my idea"}
        </button>
      </form>
      <div className="flex flex-wrap gap-2 text-sm">
        {EXAMPLES.map((ex) => (
          <button key={ex} className="rounded-full border border-zinc-300 px-3 py-1 dark:border-zinc-700" disabled={busy} onClick={() => { setIdea(ex); run(ex); }}>
            {ex}
          </button>
        ))}
      </div>
      {busy && <p className="text-sm text-zinc-500">Searching the web, digging up old websites and writing the report. This takes about a minute.</p>}
      {error && <p className="text-sm text-red-600">{error}</p>}
    </main>
  );
}
