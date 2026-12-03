import { DrizzleAdapter } from "@auth/drizzle-adapter";
import NextAuth from "next-auth";
import GitHub from "next-auth/providers/github";
import Google from "next-auth/providers/google";
import Resend from "next-auth/providers/resend";
import { accounts, db, sessions, users, verificationTokens } from "./db";

// A provider is enabled when its credentials are configured (AUTH_GOOGLE_ID/SECRET, AUTH_GITHUB_ID/SECRET,
// AUTH_RESEND_KEY + AUTH_EMAIL_FROM). Auth.js reads AUTH_SECRET and AUTH_URL itself.
const providers = [
  ...(process.env.AUTH_GOOGLE_ID ? [Google] : []),
  ...(process.env.AUTH_GITHUB_ID ? [GitHub] : []),
  ...(process.env.AUTH_RESEND_KEY ? [Resend({ from: process.env.AUTH_EMAIL_FROM })] : []),
];

export const { handlers, auth, signIn, signOut } = NextAuth({
  adapter: DrizzleAdapter(db, {
    usersTable: users,
    accountsTable: accounts,
    sessionsTable: sessions,
    verificationTokensTable: verificationTokens,
  }),
  providers,
  // Database sessions: the cookie holds an opaque token, so sessions can be revoked server-side.
  session: { strategy: "database", maxAge: 30 * 24 * 60 * 60, updateAge: 24 * 60 * 60 },
  pages: { signIn: "/signin" },
  trustHost: true, // behind our own Caddy proxy
  callbacks: {
    session: ({ session, user }) => ({ ...session, user: { ...session.user, id: user.id } }),
  },
});

// For API routes: the signed-in user's id, or null.
export async function currentUserId(): Promise<string | null> {
  return (await auth())?.user?.id ?? null;
}

export const unauthorized = () => Response.json({ error: "Please sign in to continue." }, { status: 401 });
