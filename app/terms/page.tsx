import { LEGAL } from "@/lib/legal";
import { AppShell } from "../ui";

export const metadata = { title: "Terms of Service · Hindsight" };

const contact = LEGAL.email ? <a href={`mailto:${LEGAL.email}`} className="text-teal hover:underline">{LEGAL.email}</a> : "the contact address on our website";

export default function Terms() {
  return (
    <AppShell>
      <article className="legal pt-6">
        <p className="text-xs uppercase tracking-[.25em] text-muted">Legal</p>
        <h1 className="mt-1 font-serif text-5xl tracking-tight">Terms of Service</h1>
        <p className="text-sm text-muted">Last updated {LEGAL.updated}</p>

        <h2>The service</h2>
        <p>Hindsight, operated by {LEGAL.name}, researches startup ideas: it finds companies that tried an idea and failed, companies that succeeded, and suggests how to do better. By creating an account you agree to these terms.</p>

        <h2>AI-generated research, not advice</h2>
        <p>Reports are generated automatically by AI from public web sources. They can be incomplete or wrong, and claims marked &ldquo;inferred&rdquo; are not directly stated by a source. Check the linked sources before relying on anything. Reports are information, not financial, legal or investment advice.</p>

        <h2>Your account</h2>
        <p>Keep your sign-in secure; you&apos;re responsible for activity on your account. You can delete it at any time in Settings.</p>

        <h2>Fair use</h2>
        <p>Don&apos;t abuse the service: no attempts to break or overload it, no automated scraping, no getting around usage limits, and no unlawful or harmful use. We apply daily limits per plan and may suspend accounts that break these rules.</p>

        <h2>Plans and payments</h2>
        <ul>
          <li><b>Free:</b> a limited number of report previews per day.</li>
          <li><b>Single report:</b> €9, one-time, unlocks the full report, including the playbook, opportunities, pricing and PDF.</li>
          <li><b>Pro:</b> €49 per month, renews automatically every month until cancelled. You can cancel anytime under Plan &amp; billing; you keep Pro until the end of the paid period.</li>
        </ul>
        <p>Payments are processed by CREEM, our merchant of record, which also issues invoices and handles applicable taxes.</p>

        <h2>Refunds</h2>
        <p>Reports are digital content delivered immediately. If a report you paid for failed to generate or is clearly broken, contact {contact} within 14 days and we&apos;ll refund it. Pro can be cancelled at any time to stop future renewals; we don&apos;t refund partial months unless the law requires it.</p>

        <h2>Our liability</h2>
        <p>The service is provided as is. To the extent the law allows, we aren&apos;t liable for decisions made on the basis of a report, or for indirect losses. Nothing here limits rights you have as a consumer under mandatory law.</p>

        <h2>Changes and law</h2>
        <p>We may update these terms; the date above shows the latest version, and we&apos;ll tell signed-in users about material changes. These terms are governed by the laws of {LEGAL.jurisdiction}. Questions: {contact}.</p>
      </article>
    </AppShell>
  );
}
