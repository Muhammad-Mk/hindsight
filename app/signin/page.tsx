"use client";

import { getProviders, signIn } from "next-auth/react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { AppShell } from "../ui";

type Provider = { id: string; name: string; type: string };

// Only same-site paths are allowed as a return address (no open redirects).
const safePath = (p: string | null) => (p && p.startsWith("/") && !p.startsWith("//") ? p : "/dashboard");

const ERRORS: Record<string, string> = {
  OAuthAccountNotLinked: "That email is already linked to another sign-in method. Use the one you signed up with.",
  AccessDenied: "Sign-in was cancelled.",
  Verification: "That sign-in link has expired or was already used. Request a new one.",
};

function ProviderIcon({ id }: { id: string }) {
  if (id === "google")
    return (
      <svg className="size-5" viewBox="0 0 24 24" aria-hidden>
        <path fill="#EA4335" d="M12 10.2v3.9h5.5c-.2 1.3-1.6 3.9-5.5 3.9-3.3 0-6-2.7-6-6.1s2.7-6.1 6-6.1c1.9 0 3.2.8 3.9 1.5l2.7-2.6C16.9 3.1 14.7 2 12 2 6.5 2 2 6.5 2 12s4.5 10 10 10c5.8 0 9.6-4 9.6-9.8 0-.7-.1-1.2-.2-1.7H12z" />
      </svg>
    );
  if (id === "github")
    return (
      <svg className="size-5" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
        <path d="M12 2C6.5 2 2 6.6 2 12.2c0 4.5 2.9 8.3 6.8 9.6.5.1.7-.2.7-.5v-1.9c-2.8.6-3.4-1.2-3.4-1.2-.5-1.2-1.1-1.5-1.1-1.5-.9-.6.1-.6.1-.6 1 .1 1.5 1 1.5 1 .9 1.6 2.4 1.1 2.9.9.1-.7.4-1.1.6-1.4-2.2-.3-4.6-1.1-4.6-5 0-1.1.4-2 1-2.7-.1-.3-.4-1.3.1-2.7 0 0 .8-.3 2.8 1a9.5 9.5 0 015 0c1.9-1.3 2.8-1 2.8-1 .5 1.4.2 2.4.1 2.7.6.7 1 1.6 1 2.7 0 3.9-2.4 4.7-4.6 5 .4.3.7.9.7 1.9v2.8c0 .3.2.6.7.5A10.1 10.1 0 0022 12.2C22 6.6 17.5 2 12 2z" />
      </svg>
    );
  return null;
}

export default function SignIn() {
  const [providers, setProviders] = useState<Record<string, Provider> | null>(null);
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  useEffect(() => {
    const err = new URLSearchParams(window.location.search).get("error");
    if (err) toast.error("Couldn't sign you in", { description: ERRORS[err] ?? "Please try again." });
    getProviders().then((p) => setProviders((p as Record<string, Provider>) ?? {}));
  }, []);

  const oauth = Object.values(providers ?? {}).filter((p) => p.type === "oauth" || p.type === "oidc");
  const emailProvider = Object.values(providers ?? {}).find((p) => p.type === "email");
  const callbackUrl = () => safePath(new URLSearchParams(window.location.search).get("callbackUrl"));

  async function sendLink(e: React.FormEvent) {
    e.preventDefault();
    if (!emailProvider) return;
    setBusy("email");
    const res = await signIn(emailProvider.id, { email, callbackUrl: callbackUrl(), redirect: false });
    setBusy(null);
    if (res?.error) toast.error("Couldn't send the link", { description: "Check the address and try again." });
    else setSent(true);
  }

  return (
    <AppShell>
      <div className="mx-auto max-w-md pt-10">
        <div className="glass solid p-8">
          <h1 className="font-serif text-4xl tracking-tight">Welcome to Hindsight</h1>
          <p className="mt-2 text-sm leading-relaxed text-muted">Sign in to run reports, keep your history and manage your plan. New here? Signing in creates your free account.</p>

          {providers === null ? (
            <div className="mt-8 space-y-3">
              <div className="h-12 animate-pulse rounded-xl bg-white/5" />
              <div className="h-12 animate-pulse rounded-xl bg-white/5" />
            </div>
          ) : sent ? (
            <div className="mt-8 rounded-xl border border-teal/30 bg-teal/5 p-5">
              <p className="font-medium text-ink">Check your inbox</p>
              <p className="mt-1 text-sm text-muted">
                We sent a sign-in link to <span className="text-ink">{email}</span>. It expires in 24 hours.
              </p>
            </div>
          ) : (
            <div className="mt-8 space-y-3">
              {oauth.map((p) => (
                <button
                  key={p.id}
                  onClick={() => {
                    setBusy(p.id);
                    signIn(p.id, { callbackUrl: callbackUrl() });
                  }}
                  disabled={!!busy}
                  className="flex w-full items-center justify-center gap-3 rounded-xl border border-white/10 bg-white/[.04] px-4 py-3 text-sm font-medium text-ink transition hover:border-white/25 hover:bg-white/[.07] disabled:opacity-60"
                >
                  <ProviderIcon id={p.id} />
                  {busy === p.id ? "Redirecting…" : `Continue with ${p.name}`}
                </button>
              ))}

              {emailProvider && (
                <>
                  {oauth.length > 0 && (
                    <div className="flex items-center gap-3 py-2 text-xs uppercase tracking-[.2em] text-muted">
                      <span className="h-px flex-1 bg-white/10" /> or <span className="h-px flex-1 bg-white/10" />
                    </div>
                  )}
                  <form onSubmit={sendLink} className="space-y-3">
                    <label className="block text-sm text-muted" htmlFor="email">
                      Email
                    </label>
                    <input
                      id="email"
                      type="email"
                      required
                      autoComplete="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@company.com"
                      className="w-full rounded-xl border border-white/10 bg-white/[.03] px-4 py-3 text-sm outline-none transition placeholder:text-muted/60 focus:border-teal/50"
                    />
                    <button disabled={!!busy} className="btn-primary w-full rounded-xl px-4 py-3 text-sm">
                      {busy === "email" ? "Sending…" : "Email me a sign-in link"}
                    </button>
                  </form>
                </>
              )}

              {oauth.length === 0 && !emailProvider && (
                <p className="rounded-xl border border-amber/30 bg-amber/5 p-4 text-sm text-amber">
                  Sign-in isn&apos;t configured yet. Add Google, GitHub or email credentials to the server.
                </p>
              )}
            </div>
          )}

          <p className="mt-8 text-xs leading-relaxed text-muted">
            By continuing you agree to our terms and privacy policy. We only use your name and email to run your account.
          </p>
        </div>
      </div>
    </AppShell>
  );
}
