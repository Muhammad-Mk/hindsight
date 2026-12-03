import { LEGAL } from "@/lib/legal";
import { AppShell } from "../ui";

export const metadata = { title: "Privacy Policy · Hindsight" };

const contact = LEGAL.email ? <a href={`mailto:${LEGAL.email}`} className="text-teal hover:underline">{LEGAL.email}</a> : "the contact address on our website";

export default function Privacy() {
  return (
    <AppShell>
      <article className="legal pt-6">
        <p className="text-xs uppercase tracking-[.25em] text-muted">Legal</p>
        <h1 className="mt-1 font-serif text-5xl tracking-tight">Privacy Policy</h1>
        <p className="text-sm text-muted">Last updated {LEGAL.updated}</p>

        <h2>Who we are</h2>
        <p>Hindsight is operated by {LEGAL.name}, the data controller for the personal data described here. Questions or requests: {contact}.</p>

        <h2>What we collect</h2>
        <ul>
          <li><b>Account:</b> your name, email address and profile picture from the sign-in provider you use (GitHub), plus anything you add in Settings (company, role, home market).</li>
          <li><b>Research:</b> the ideas and markets you submit and the reports we generate for you.</li>
          <li><b>Payments:</b> order and subscription records (what you bought, amount, date, status). Card details are entered on and processed by CREEM; we never see or store them.</li>
          <li><b>Security logs:</b> technical request logs (including IP address) kept for a short period to protect the service against abuse.</li>
        </ul>

        <h2>Why we use it</h2>
        <ul>
          <li>To provide the service you signed up for: running research, saving your reports, unlocking what you paid for (performance of a contract).</li>
          <li>To keep the service secure and fair: rate limits, fraud prevention and abuse detection (legitimate interest).</li>
          <li>To meet legal obligations, such as accounting for payments.</li>
        </ul>
        <p>We don&apos;t sell your data, and we don&apos;t use it for advertising.</p>

        <h2>Who processes data for us</h2>
        <ul>
          <li><b>Verda</b> (Finland, EU): hosting and database.</li>
          <li><b>Anthropic</b>: AI analysis. The idea you submit and public web content about it are sent to generate your report.</li>
          <li><b>Keenable</b>: web search. Search queries based on your idea are sent to find sources.</li>
          <li><b>CREEM</b>: payments, as merchant of record. CREEM handles checkout, invoices, taxes and subscriptions.</li>
          <li><b>GitHub</b>: sign-in.</li>
          <li><b>Google</b>: company logos in reports are loaded from Google&apos;s favicon service, which receives your IP address when your browser loads them.</li>
        </ul>

        <h2>Cookies</h2>
        <p>We only use strictly necessary cookies: one to keep you signed in and short-lived ones that protect sign-in. No analytics or advertising cookies, so there&apos;s nothing to consent to.</p>

        <h2>How long we keep it</h2>
        <p>Your account, reports and payment records are kept until you delete them or your account. Deleting your account removes them from our database immediately; backups roll over within 14 days. CREEM keeps its own payment records as the law requires.</p>

        <h2>Your rights</h2>
        <p>You can access and download your data (Settings → Download my data), correct it (Settings), and delete your account (Settings → Delete account). You can also object to processing or ask us anything about your data at {contact}. If you&apos;re in the EU or EEA, you can complain to your data protection authority.</p>

        <h2>Security</h2>
        <p>All traffic is encrypted with HTTPS. The database is not reachable from the internet, access is limited to the people who run the service, and backups are kept on the server.</p>

        <h2>Changes</h2>
        <p>If we change this policy, we&apos;ll update the date above, and tell signed-in users about material changes.</p>
      </article>
    </AppShell>
  );
}
