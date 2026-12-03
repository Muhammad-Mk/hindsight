"use client";

import { getProviders, signIn } from "next-auth/react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { AppShell } from "../ui";

type Provider = { id: string; name: string; type: string };

// Only same-site paths are allowed as a return address (no open redirects).
const safePath = (p: string | null) => (p && p.startsWith("/") && !p.startsWith("//") ? p : "/dashboard");
const callbackUrl = () => safePath(new URLSearchParams(window.location.search).get("callbackUrl"));

const ERRORS: Record<string, string> = {
  OAuthAccountNotLinked: "That email already has a Hindsight account. Sign in with your email and password.",
  AccessDenied: "Sign-in was cancelled.",
  Verification: "That sign-in link has expired or was already used. Request a new one.",
};

const field =
  "w-full rounded-xl border border-white/10 bg-white/[.03] px-4 py-3 text-sm outline-none transition placeholder:text-muted/60 focus:border-teal/50";

function GitHubIcon() {
  return (
    <svg className="size-5" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
      <path d="M12 2C6.5 2 2 6.6 2 12.2c0 4.5 2.9 8.3 6.8 9.6.5.1.7-.2.7-.5v-1.9c-2.8.6-3.4-1.2-3.4-1.2-.5-1.2-1.1-1.5-1.1-1.5-.9-.6.1-.6.1-.6 1 .1 1.5 1 1.5 1 .9 1.6 2.4 1.1 2.9.9.1-.7.4-1.1.6-1.4-2.2-.3-4.6-1.1-4.6-5 0-1.1.4-2 1-2.7-.1-.3-.4-1.3.1-2.7 0 0 .8-.3 2.8 1a9.5 9.5 0 015 0c1.9-1.3 2.8-1 2.8-1 .5 1.4.2 2.4.1 2.7.6.7 1 1.6 1 2.7 0 3.9-2.4 4.7-4.6 5 .4.3.7.9.7 1.9v2.8c0 .3.2.6.7.5A10.1 10.1 0 0022 12.2C22 6.6 17.5 2 12 2z" />
    </svg>
  );
}

export default function SignIn() {
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [providers, setProviders] = useState<Provider[]>([]);
  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const err = q.get("error");
    if (err) toast.error("Couldn't sign you in", { description: ERRORS[err] ?? "Please try again." });
    getProviders().then((p) => setProviders(Object.values((p as Record<string, Provider>) ?? {}).filter((x) => x.type === "oauth" || x.type === "oidc")));
  }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    const res = await fetch(`/api/account/${mode === "signup" ? "signup" : "login"}`, {
      method: "POST",
      body: JSON.stringify(mode === "signup" ? form : { email: form.email, password: form.password }),
    }).catch(() => null);
    const j = await res?.json().catch(() => ({}));
    if (res?.ok) {
      toast.success(mode === "signup" ? "Welcome to Hindsight" : "Signed in");
      window.location.assign(callbackUrl());
      return;
    }
    setError(j?.error ?? "Something went wrong. Please try again.");
    setBusy(false);
  }

  const signup = mode === "signup";
  return (
    <AppShell>
      <div className="mx-auto max-w-md pt-8">
        <div className="glass solid p-8">
          <h1 className="font-serif text-4xl tracking-tight">{signup ? "Create your account" : "Welcome back"}</h1>
          <p className="mt-2 text-sm text-muted">
            {signup ? "Free to start. Research your first idea in about a minute." : "Sign in to run reports, see your history and manage your plan."}
          </p>

          <div role="tablist" className="mt-6 grid grid-cols-2 rounded-full border border-white/10 p-1 text-sm">
            {(["signin", "signup"] as const).map((m) => (
              <button
                key={m}
                role="tab"
                aria-selected={mode === m}
                onClick={() => {
                  setMode(m);
                  setError("");
                }}
                className={`rounded-full py-2 transition ${mode === m ? "bg-white/10 text-ink" : "text-muted hover:text-ink"}`}
              >
                {m === "signin" ? "Sign in" : "Create account"}
              </button>
            ))}
          </div>

          <form onSubmit={submit} className="mt-6 space-y-4">
            {signup && (
              <label className="block space-y-1.5 text-sm">
                <span className="text-muted">Name</span>
                <input className={field} required maxLength={80} autoComplete="name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
              </label>
            )}
            <label className="block space-y-1.5 text-sm">
              <span className="text-muted">Email</span>
              <input
                className={field}
                type="email"
                required
                maxLength={254}
                autoComplete="email"
                placeholder="you@company.com"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
              />
            </label>
            <label className="block space-y-1.5 text-sm">
              <span className="text-muted">Password</span>
              <input
                className={field}
                type="password"
                required
                minLength={signup ? 8 : undefined}
                maxLength={128}
                autoComplete={signup ? "new-password" : "current-password"}
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
              />
              {signup && <span className="block text-xs text-muted">At least 8 characters.</span>}
            </label>
            {error && (
              <p role="alert" className="rounded-xl border border-rose/30 bg-rose/5 px-4 py-3 text-sm text-rose">
                {error}
              </p>
            )}
            <button disabled={busy} className="btn-primary w-full rounded-xl px-4 py-3 text-sm">
              {busy ? "Please wait…" : signup ? "Create account" : "Sign in"}
            </button>
          </form>

          {providers.length > 0 && (
            <>
              <div className="my-6 flex items-center gap-3 text-xs uppercase tracking-[.2em] text-muted">
                <span className="h-px flex-1 bg-white/10" /> or <span className="h-px flex-1 bg-white/10" />
              </div>
              {providers.map((p) => (
                <button
                  key={p.id}
                  onClick={() => signIn(p.id, { callbackUrl: callbackUrl() })}
                  className="flex w-full items-center justify-center gap-3 rounded-xl border border-white/10 bg-white/[.04] px-4 py-3 text-sm font-medium text-ink transition hover:border-white/25 hover:bg-white/[.07]"
                >
                  {p.id === "github" && <GitHubIcon />}
                  Continue with {p.name}
                </button>
              ))}
            </>
          )}

          <p className="mt-8 text-xs leading-relaxed text-muted">
            By continuing you agree to our{" "}
            <a href="/terms" className="underline-offset-2 hover:text-ink hover:underline">
              terms
            </a>{" "}
            and{" "}
            <a href="/privacy" className="underline-offset-2 hover:text-ink hover:underline">
              privacy policy
            </a>
            .
          </p>
        </div>
      </div>
    </AppShell>
  );
}
