import { randomBytes } from "node:crypto";
import { db, sessions } from "./db";

const MAX_AGE = 30 * 24 * 60 * 60; // matches the Auth.js session lifetime

// Same cookie Auth.js uses, so a password login is an ordinary database session: it shows up in
// auth(), and signing out deletes it. "__Secure-" cookies only travel over HTTPS.
function cookieName() {
  const secure = (process.env.AUTH_URL ?? "").startsWith("https://");
  return { name: secure ? "__Secure-authjs.session-token" : "authjs.session-token", secure };
}

export async function startSession(userId: string) {
  const token = randomBytes(32).toString("hex");
  await db.insert(sessions).values({ sessionToken: token, userId, expires: new Date(Date.now() + MAX_AGE * 1000) });
  const { name, secure } = cookieName();
  return `${name}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${MAX_AGE}${secure ? "; Secure" : ""}`;
}

// The visitor's IP as seen by our proxy (Caddy sets X-Forwarded-For), for rate limiting.
export const clientIp = (req: Request) => req.headers.get("x-forwarded-for")?.split(",")[0].trim() || "unknown";
