// Transactional email through Resend. Does nothing until AUTH_RESEND_KEY and AUTH_EMAIL_FROM are set
// (the same key also enables email sign-in links).
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

async function send(to: string, subject: string, heading: string, body: string, cta?: { label: string; url: string }) {
  const key = process.env.AUTH_RESEND_KEY;
  const from = process.env.AUTH_EMAIL_FROM;
  if (!key || !from || !to) return;
  const button = cta
    ? `<p style="margin:28px 0"><a href="${esc(cta.url)}" style="background:#e8f1ee;color:#07110e;padding:12px 22px;border-radius:999px;text-decoration:none;font-weight:600">${esc(cta.label)}</a></p>`
    : "";
  const html = `<div style="font-family:system-ui,-apple-system,sans-serif;max-width:520px;margin:0 auto;padding:32px;color:#141824">
    <p style="letter-spacing:.2em;font-size:12px;color:#0f8f73;font-weight:700">HINDSIGHT</p>
    <h1 style="font-size:24px;margin:12px 0">${esc(heading)}</h1>
    <p style="font-size:15px;line-height:1.6;color:#3c4456">${esc(body)}</p>${button}
    <p style="font-size:12px;color:#8a93a8;margin-top:32px">You're receiving this because you have a Hindsight account.</p></div>`;
  const text = `${heading}\n\n${body}${cta ? `\n\n${cta.label}: ${cta.url}` : ""}`;
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from, to, subject, html, text }),
    });
    if (!res.ok) console.warn(`email to ${to} failed: ${res.status}`);
  } catch (e) {
    console.warn("email failed", (e as Error).message);
  }
}

const appUrl = () => process.env.APP_URL ?? "http://localhost:3000";

export const sendWelcome = (to: string, name?: string | null) =>
  send(
    to,
    "Welcome to Hindsight",
    `Welcome${name ? `, ${name.split(" ")[0]}` : ""}`,
    "Type any startup idea and Hindsight shows you who died trying it, who won, and how to do better, with every claim linked to its source.",
    { label: "Research your first idea", url: appUrl() },
  );

export const sendReportReady = (to: string, idea: string, id: string) =>
  send(to, `Your pre-mortem is ready: ${idea}`, "Your report is ready", `We finished researching “${idea}”. Open it to see who died trying, who won, and your verdict.`, {
    label: "Open the report",
    url: `${appUrl()}/report/${id}`,
  });
