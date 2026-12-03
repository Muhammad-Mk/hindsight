"use client";

import { signOut } from "next-auth/react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { AppShell, goSignIn, MarketPicker } from "../ui";

type Profile = { name: string; email: string; company: string; role: string; country: string };

const ROLES = [
  { v: "founder", l: "Founder" },
  { v: "investor", l: "Investor" },
  { v: "accelerator", l: "Accelerator" },
  { v: "other", l: "Other" },
];
const input = "w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm outline-none transition placeholder:text-muted/60 focus:border-line-strong focus:ring-4 focus:ring-ink/5";

export default function Settings() {
  const [p, setP] = useState<Profile | null>(null);
  const [saving, setSaving] = useState(false);
  const [confirm, setConfirm] = useState("");

  useEffect(() => {
    fetch("/api/me").then(async (r) => {
      if (r.status === 401) return goSignIn();
      const { user } = await r.json();
      setP({ name: user.name ?? "", email: user.email ?? "", company: user.company ?? "", role: user.role ?? "", country: user.country ?? "" });
    });
  }, []);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!p) return;
    setSaving(true);
    const r = await fetch("/api/me", {
      method: "PATCH",
      body: JSON.stringify({ name: p.name, company: p.company, country: p.country, ...(p.role ? { role: p.role } : {}) }),
    });
    setSaving(false);
    if (r.ok) toast.success("Profile saved");
    else toast.error("Couldn't save", { description: (await r.json().catch(() => ({}))).error });
  }

  async function deleteAccount() {
    const r = await fetch("/api/me", { method: "DELETE" });
    if (!r.ok) return toast.error("Couldn't delete your account", { description: (await r.json().catch(() => ({}))).error });
    toast.success("Your account has been deleted");
    signOut({ callbackUrl: "/" });
  }

  return (
    <AppShell>
      <div className="pt-6">
        <p className="text-xs font-medium text-muted">Your account</p>
        <h1 className="mt-1 font-semibold tracking-tight text-3xl">Settings</h1>
      </div>

      {!p ? (
        <div className="mt-10 h-72 animate-pulse rounded-xl bg-subtle" />
      ) : (
        <>
          <form onSubmit={save} className="glass mt-10 space-y-5 p-6 sm:p-8">
            <h2 className="font-semibold tracking-tight text-lg">Profile</h2>
            <div className="grid gap-5 sm:grid-cols-2">
              <label className="block space-y-1.5 text-sm">
                <span className="text-muted">Name</span>
                <input className={input} value={p.name} maxLength={80} onChange={(e) => setP({ ...p, name: e.target.value })} autoComplete="name" />
              </label>
              <label className="block space-y-1.5 text-sm">
                <span className="text-muted">Email</span>
                <input className={`${input} opacity-60`} value={p.email} disabled />
              </label>
              <label className="block space-y-1.5 text-sm">
                <span className="text-muted">Company</span>
                <input className={input} value={p.company} maxLength={120} onChange={(e) => setP({ ...p, company: e.target.value })} autoComplete="organization" />
              </label>
              <label className="block space-y-1.5 text-sm">
                <span className="text-muted">I am a…</span>
                <select className={input} value={p.role} onChange={(e) => setP({ ...p, role: e.target.value })}>
                  <option value="">Choose…</option>
                  {ROLES.map((r) => (
                    <option key={r.v} value={r.v}>
                      {r.l}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <div className="flex flex-wrap items-center gap-3 text-sm">
              <span className="text-muted">Home market</span>
              <MarketPicker value={p.country || "Worldwide"} onChange={(v) => setP({ ...p, country: v === "Worldwide" ? "" : v })} />
            </div>
            <div className="flex justify-end">
              <button disabled={saving} className="btn-primary rounded-lg px-5 py-2.5 text-sm">
                {saving ? "Saving…" : "Save changes"}
              </button>
            </div>
          </form>

          <section className="glass mt-6 space-y-4 p-6 sm:p-8">
            <h2 className="font-semibold tracking-tight text-lg">Your data</h2>
            <p className="text-sm text-muted">Download everything we store about you: your profile, reports and payments, as one JSON file.</p>
            <a href="/api/me/export" className="inline-block rounded-lg border border-line bg-surface px-4 py-2 transition hover:bg-subtle text-sm text-ink transition hover:border-line-strong">
              Download my data
            </a>
          </section>

          <section className="mt-6 space-y-4 rounded-xl border border-rose/25 bg-surface p-6 sm:p-8">
            <h2 className="font-semibold tracking-tight text-lg text-rose">Delete account</h2>
            <p className="text-sm text-muted">
              This permanently deletes your account, reports and payment history. Cancel any Pro subscription in Billing first. This can&apos;t be undone.
            </p>
            <div className="flex flex-wrap items-center gap-3">
              <input
                className={`${input} max-w-xs`}
                placeholder='Type "delete" to confirm'
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                aria-label='Type "delete" to confirm'
              />
              <button
                onClick={deleteAccount}
                disabled={confirm.trim().toLowerCase() !== "delete"}
                className="rounded-lg bg-rose px-4 py-2 text-sm font-medium text-white transition hover:opacity-90 disabled:opacity-40"
              >
                Delete my account
              </button>
            </div>
          </section>
        </>
      )}
    </AppShell>
  );
}
