import { Document, Link, Page, renderToBuffer, StyleSheet, Text, View } from "@react-pdf/renderer";
import type { Report } from "@/lib/report";
import { isPro, load } from "@/lib/store";

type Claim = Report["dead"][number]["cause_of_death"][number];

// The built-in PDF fonts only cover Western European characters; swap or drop the rest.
const clean = (s = "") =>
  s
    .replace(/₹/g, "Rs ")
    .replace(/→/g, "->")
    .replace(/≈/g, "~")
    .replace(/≥/g, ">=")
    .replace(/≤/g, "<=")
    .replace(/[^\x20-\x7E\xA0-\xFF€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ\n]/g, "");

const ink = "#141824";
const muted = "#5b6475";
const teal = "#0f8f73";
const rose = "#c2405a";

const s = StyleSheet.create({
  page: { padding: "44 48 56 48", fontFamily: "Helvetica", fontSize: 10, color: ink, lineHeight: 1.45 },
  brand: { fontSize: 9, letterSpacing: 2, color: teal, fontFamily: "Helvetica-Bold" },
  kicker: { fontSize: 8, letterSpacing: 1.5, color: muted, marginTop: 18 },
  title: { fontFamily: "Times-Roman", fontSize: 28, lineHeight: 1.15, marginTop: 4 },
  summary: { marginTop: 14, padding: 14, backgroundColor: "#f2f5f7", borderRadius: 6, fontSize: 10.5 },
  h2: { fontFamily: "Times-Roman", fontSize: 19, marginTop: 2, marginBottom: 2 },
  h2kicker: { fontSize: 8, letterSpacing: 1.5, color: teal, marginTop: 22 },
  card: { marginTop: 10, padding: "10 12", borderLeftWidth: 2, borderLeftStyle: "solid" },
  row: { flexDirection: "row", justifyContent: "space-between", alignItems: "baseline" },
  name: { fontFamily: "Times-Bold", fontSize: 14 },
  meta: { fontSize: 8.5, color: muted },
  chip: { fontSize: 8.5, marginTop: 3 },
  claim: { flexDirection: "row", marginTop: 5 },
  bullet: { width: 10, color: muted },
  tag: { fontSize: 7, color: muted },
  link: { fontSize: 8, color: teal, textDecoration: "none" },
  archive: { marginTop: 6, padding: 8, backgroundColor: "#faf6ee", fontSize: 8.5, color: "#5a5140" },
  step: { flexDirection: "row", marginTop: 6 },
  stepNo: { width: 18, fontFamily: "Helvetica-Bold", color: teal },
  price: { marginTop: 10, padding: 14, borderRadius: 6, borderWidth: 1, borderColor: "#cfe9e1", borderStyle: "solid" },
  footer: { position: "absolute", bottom: 26, left: 48, right: 48, fontSize: 7.5, color: muted, flexDirection: "row", justifyContent: "space-between" },
});

function Claims({ items }: { items: Claim[] }) {
  return items.map((c, i) => (
    <View key={i} style={s.claim} wrap={false}>
      <Text style={s.bullet}>•</Text>
      <Text style={{ flex: 1 }}>
        {clean(c.text)} <Text style={s.tag}>[{c.confidence}] </Text>
        <Link src={c.source_url} style={s.link}>
          source
        </Link>
      </Text>
    </View>
  ));
}

export async function GET(_req: Request, { params }: RouteContext<"/api/report/[id]/pdf">) {
  const rec = await load((await params).id);
  if (!rec) return Response.json({ error: "Report not found" }, { status: 404 });
  if (!rec.paid && !(await isPro())) return Response.json({ error: "Unlock the report to download it" }, { status: 402 });

  const r = rec.report;
  const date = new Date(rec.createdAt).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
  const doc = (
    <Document title={`Hindsight: ${clean(rec.idea)}`} author="Hindsight">
      <Page size="A4" style={s.page}>
        <Text style={s.brand}>HINDSIGHT</Text>
        <Text style={s.kicker}>PRE-MORTEM FOR</Text>
        <Text style={s.title}>{clean(rec.idea)}</Text>
        <Text style={s.meta}>Generated {date}</Text>
        <Text style={s.summary}>{clean(r.summary)}</Text>

        <Text style={s.h2kicker}>THE GRAVEYARD</Text>
        <Text style={s.h2}>Why they died</Text>
        {r.dead.map((d) => {
          const snap = rec.snapshots.find((x) => x.company === d.name);
          return (
            <View key={d.name} style={[s.card, { borderLeftColor: rose }]} wrap={false}>
              <View style={s.row}>
                <Text style={s.name}>{clean(d.name)}</Text>
                <Text style={s.meta}>{clean([d.domain, /^[?\s–-]*$/.test(d.years) ? "" : d.years].filter(Boolean).join("  ·  "))}</Text>
              </View>
              {!/^unknown/i.test(d.old_pricing) && <Text style={[s.chip, { color: rose }]}>Old pricing: {clean(d.old_pricing)}</Text>}
              {snap && (
                <Text style={s.archive}>
                  Archived homepage ({snap.as_of.slice(0, 10)}): {clean(snap.excerpt.slice(0, 400))}…
                </Text>
              )}
              <Claims items={d.cause_of_death} />
            </View>
          );
        })}

        <Text style={s.h2kicker} break>
          THE SURVIVORS
        </Text>
        <Text style={s.h2}>Why they won</Text>
        {r.winners.map((w) => (
          <View key={w.name} style={[s.card, { borderLeftColor: teal }]} wrap={false}>
            <View style={s.row}>
              <Text style={s.name}>{clean(w.name)}</Text>
              <Text style={s.meta}>{clean(w.domain)}</Text>
            </View>
            <Text style={[s.chip, { color: teal }]}>Pricing today: {clean(w.pricing_today)}</Text>
            <Claims items={w.what_they_did_differently} />
          </View>
        ))}

        <Text style={s.h2kicker} break>
          YOUR MOVE
        </Text>
        <Text style={s.h2}>Your playbook</Text>
        {r.playbook.map((p, i) => (
          <View key={i} style={s.step} wrap={false}>
            <Text style={s.stepNo}>{i + 1}.</Text>
            <Text style={{ flex: 1 }}>{clean(p)}</Text>
          </View>
        ))}

        <Text style={s.h2kicker}>OPEN GROUND</Text>
        <Text style={s.h2}>Where to beat the winners</Text>
        {r.beat_the_winners.map((p, i) => (
          <View key={i} style={s.claim} wrap={false}>
            <Text style={s.bullet}>•</Text>
            <Text style={{ flex: 1 }}>{clean(p)}</Text>
          </View>
        ))}

        <Text style={s.h2kicker}>SUGGESTED PRICING</Text>
        <View style={s.price} wrap={false}>
          <Text style={s.name}>{clean(r.suggested_pricing.product_name)}</Text>
          <Text style={{ fontSize: 22, fontFamily: "Helvetica-Bold", marginTop: 4 }}>
            €{r.suggested_pricing.price_eur}{" "}
            <Text style={{ fontSize: 10, fontFamily: "Helvetica", color: muted }}>
              {r.suggested_pricing.billing === "monthly" ? "per month" : "one-time"}
            </Text>
          </Text>
          <Text style={{ marginTop: 6, color: muted }}>{clean(r.suggested_pricing.why)}</Text>
        </View>

        <View style={s.footer} fixed>
          <Text>Hindsight · research by Keenable · analysis by Claude</Text>
          <Text render={({ pageNumber, totalPages }) => `${pageNumber} / ${totalPages}`} />
        </View>
      </Page>
    </Document>
  );

  const pdf = await renderToBuffer(doc);
  const slug = rec.idea.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 50) || "report";
  return new Response(new Uint8Array(pdf), {
    headers: { "Content-Type": "application/pdf", "Content-Disposition": `attachment; filename="hindsight-${slug}.pdf"` },
  });
}
