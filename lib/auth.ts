import { DrizzleAdapter } from "@auth/drizzle-adapter";
import NextAuth, { type DefaultSession } from "next-auth";
import GitHub from "next-auth/providers/github";
import Google from "next-auth/providers/google";
import Resend from "next-auth/providers/resend";
import { accounts, db, sessions, users, verificationTokens } from "./db";
import { sendWelcome } from "./email";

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
  events: {
    createUser: async ({ user }) => {
      if (user.email) await sendWelcome(user.email, user.name);
    },
  },
  callbacks: {
    // With database sessions both arguments are full rows (session token, password hash...). This object is sent
    // to the browser, so list exactly what the client may see.
    session: ({ session, user }) => ({
      expires: session.expires,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        image: user.image,
        isAdmin: isAdminEmail(user.email) || (user as { isAdmin?: boolean }).isAdmin === true,
      },
    }),
  },
});

declare module "next-auth" {
  interface Session {
    user: { id: string; isAdmin: boolean } & DefaultSession["user"];
  }
}

// Owners are listed in the server's ADMIN_EMAILS (comma-separated) and are always admins.
// Other admins are granted by an admin in the admin panel (user.isAdmin); users can't change it themselves.
export function isAdminEmail(email: string | null | undefined) {
  const admins = (process.env.ADMIN_EMAILS ?? "").split(",").map((e) => e.trim().toLowerCase()).filter(Boolean);
  return !!email && admins.includes(email.toLowerCase());
}

// For admin API routes: the session, or null for anyone who isn't an admin.
export async function adminSession() {
  const session = await auth();
  return session?.user?.isAdmin ? session : null;
}

// Non-admins get the same answer as for a page that doesn't exist.
export const notFound = () => Response.json({ error: "Not found" }, { status: 404 });

// For API routes: the signed-in user's id, or null.
export async function currentUserId(): Promise<string | null> {
  return (await auth())?.user?.id ?? null;
}

export const unauthorized = () => Response.json({ error: "Please sign in to continue." }, { status: 401 });
