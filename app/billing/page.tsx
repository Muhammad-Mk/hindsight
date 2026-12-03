"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { AppShell, Check, goSignIn, startCheckout } from "../ui";

type Billing = {
  plan: { name: "Free" } | { name: "Pro"; status: string; currentPeriodEnd?: string; canceledAt?: string };
  canManage: boolean;
  orders: { id: string; kind: "report" | "pro"; reportId: string | null; idea: string | null; amount: number | null; currency: string | null; paidAt: string }[];
};

const date = (iso?: string) => (iso ? new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" }) : "");
const money = (amount: number | null, currency: string | null) =>
  amount == null ? "" : new Intl.NumberFormat("en-IE", { style: "currency", currency: currency ?? "EUR" }).format(amount / 100);

export default function BillingPage() {
  const [data, setData] = useState<Billing | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const r = await fetch("/api/billing");
    if (r.status === 401) return goSignIn();
    if (r.ok) setData(await r.json());
  }, []);

  useEffect(() => {
    // Back from the Pro checkout (?order=…&checkout_id=…): confirm with CREEM, then refresh.
    const q = new URLSearchParams(window.location.search);
    const order = q.get("order");
    const checkoutId = q.get("checkout_id");
    if (order && checkoutId) {
      toast.loading("Confirming your payment…", { id: "payment" });
      fetch("/api/orders/confirm", { method: "POST", body: JSON.stringify({ order, checkout_id: checkoutId }) })
        .then((r) => r.json())
        .then((j) => {
          if (j.paid) toast.success("Welcome to Hindsight Pro", { id: "payment", description: "Every report is now unlocked." });
          else toast.info("Payment is still processing", { id: "payment", description: "This page updates in a moment." });
          window.history.replaceState(null, "", "/billing");
          load();
        });
      // Loading data once on mount; the state update happens after the fetch resolves.
      // eslint-disable-next-line react-hooks/set-state-in-effect
    } else load();
  }, [load]);

  async function manage() {
    setBusy(true);
    const r = await fetch("/api/billing/portal", { method: "POST" });
    const j = await r.json().catch(() => ({}));
    if (r.ok) window.location.href = j.url;
    else {
      toast.error("Couldn't open billing", { description: j.error });
      setBusy(false);
    }
  }

  const pro = data?.plan.name === "Pro" ? (data.plan as Extract<Billing["plan"], { name: "Pro" }>) : null;
  const ending = pro && (pro.canceledAt || pro.status === "canceled" || pro.status === "scheduled_cancel");

  return (
    <AppShell>
      <div className="pt-6">
        <p className="text-xs font-medium text-muted">Your account</p>
        <h1 className="mt-1 font-semibold tracking-tight text-3xl">Plan &amp; billing</h1>
      </div>

      {data === null ? (
        <div className="mt-10 h-48 animate-pulse rounded-xl bg-subtle" />
      ) : (
        <>
          <section className="glass mt-10 p-6 sm:p-8">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <p className="text-xs font-medium text-muted">Current plan</p>
                <p className="mt-1 font-semibold tracking-tight text-3xl">{pro ? "Pro" : "Free"}</p>
                <p className="mt-1 text-sm text-muted">
                  {pro
                    ? ending
                      ? `Cancelled. You keep Pro until ${date(pro.currentPeriodEnd)}.`
                      : `€49/month · renews ${date(pro.currentPeriodEnd) || "monthly"}`
                    : "Free previews, and €9 to unlock any single report."}
                </p>
              </div>
              {pro ? (
                <button onClick={manage} disabled={busy || !data.canManage} className="rounded-lg border border-line bg-surface px-4 py-2 transition hover:bg-subtle text-sm text-ink transition hover:border-line-strong disabled:opacity-50">
                  {busy ? "Opening…" : "Manage subscription"}
                </button>
              ) : (
                <button onClick={() => startCheckout("pro")} className="btn-primary rounded-lg px-5 py-2.5 text-sm">
                  Upgrade to Pro · €49/month
                </button>
              )}
            </div>
            {!pro && (
              <ul className="mt-6 grid gap-2 text-sm text-ink/90 sm:grid-cols-2">
                {["Every report fully unlocked", "Playbook, open gaps and pricing", "PDF download of every report", "Cancel anytime"].map((f) => (
                  <li key={f} className="flex items-center gap-2">
                    <Check /> {f}
                  </li>
                ))}
              </ul>
            )}
            {pro && data.canManage && <p className="mt-4 text-xs text-muted">Change or cancel your plan, update your card and download invoices in the secure CREEM portal.</p>}
          </section>

          <section className="mt-10">
            <h2 className="font-semibold tracking-tight text-lg">Payment history</h2>
            {data.orders.length === 0 ? (
              <p className="mt-4 text-sm text-muted">No payments yet.</p>
            ) : (
              <div className="glass mt-4 overflow-hidden">
                <table className="w-full text-sm">
                  <thead className="text-left text-xs font-medium text-muted">
                    <tr>
                      <th className="px-5 py-3 font-normal">Date</th>
                      <th className="px-5 py-3 font-normal">Item</th>
                      <th className="px-5 py-3 text-right font-normal">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {data.orders.map((o) => (
                      <tr key={o.id}>
                        <td className="whitespace-nowrap px-5 py-3 text-muted">{date(o.paidAt)}</td>
                        <td className="px-5 py-3">
                          {o.kind === "pro" ? (
                            "Hindsight Pro (monthly)"
                          ) : o.reportId ? (
                            <Link href={`/report/${o.reportId}`} className="hover:underline">
                              Report: {o.idea}
                            </Link>
                          ) : (
                            `Report: ${o.idea}`
                          )}
                        </td>
                        <td className="whitespace-nowrap px-5 py-3 text-right tabular-nums">{money(o.amount, o.currency)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}
    </AppShell>
  );
}
