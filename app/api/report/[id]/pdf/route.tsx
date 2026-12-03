import path from "node:path";
import QRCode from "qrcode";
import {
  Document,
  Font,
  Image,
  Link,
  Page,
  renderToBuffer,
  StyleSheet,
  Text,
  View,
} from "@react-pdf/renderer";
import { normalize, titleOf, type Report } from "@/lib/report";
import { auth } from "@/lib/auth";
import { canView, getReport, reportUnlocked } from "@/lib/store";

type Claim = Report["dead"][number]["cause_of_death"][number];
type Point = Report["playbook"][number];

const font = (f: string) => path.join(process.cwd(), "assets/fonts", f);
Font.register({
  family: "Inter",
  fonts: [
    { src: font("Inter-Regular.ttf") },
    { src: font("Inter-SemiBold.ttf"), fontWeight: 600 },
    { src: font("Inter-Bold.ttf"), fontWeight: 700 },
  ],
});
Font.register({ family: "Serif", src: font("InstrumentSerif-Regular.ttf") });
Font.registerHyphenationCallback((word) => [word]);

// Instrument Serif only covers Latin; anything else (₹, non-Latin names) falls back to Inter.
const serif = (text: string) =>
  /^[\u0000-ɏ‐-‧€]*$/.test(text) ? "Serif" : "Inter";

const ink = "#13182a";
const muted = "#5b6475";
const line = "#e4e8ee";
const teal = "#0f8f73";
const rose = "#c2405a";
const amber = "#b7791f";

const s = StyleSheet.create({
  page: {
    padding: "40 44 60 44",
    fontFamily: "Inter",
    fontSize: 9.5,
    color: ink,
    lineHeight: 1.45,
  },
  brandRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  brand: { fontSize: 8.5, letterSpacing: 2.5, color: teal, fontWeight: 700 },
  brandNote: { fontSize: 8, color: muted },
  title: { fontSize: 30, lineHeight: 1.25, marginTop: 18 },
  meta: { fontSize: 8.5, color: muted, marginTop: 6 },
  verdict: {
    marginTop: 18,
    padding: "16 18",
    backgroundColor: "#0f1626",
    borderRadius: 8,
    borderLeftWidth: 4,
    borderLeftColor: teal,
  },
  verdictKicker: {
    fontSize: 7.5,
    letterSpacing: 1.5,
    color: "#7ef9d6",
    fontWeight: 600,
  },
  verdictText: {
    fontSize: 15,
    lineHeight: 1.35,
    color: "#ffffff",
    fontWeight: 600,
    marginTop: 6,
  },
  tiles: { flexDirection: "row", marginTop: 12, gap: 10 },
  tile: {
    flex: 1,
    padding: "12 14",
    borderRadius: 8,
    borderWidth: 1,
    borderColor: line,
  },
  tileLabel: {
    fontSize: 7.5,
    letterSpacing: 1.2,
    color: muted,
    fontWeight: 600,
  },
  tileValue: { fontSize: 24, fontWeight: 700, lineHeight: 1.2 },
  valueRow: {
    flexDirection: "row",
    alignItems: "flex-end",
    marginTop: 4,
    gap: 4,
  },
  tileSub: { fontSize: 8, color: muted, marginTop: 2 },
  barsBox: {
    marginTop: 12,
    padding: "12 14",
    borderRadius: 8,
    backgroundColor: "#f6f8fa",
  },
  barRow: { flexDirection: "row", alignItems: "center", marginTop: 7 },
  barLabel: { width: 130, fontSize: 9, fontWeight: 600 },
  barTrack: { flex: 1, height: 7, borderRadius: 4, backgroundColor: "#e6eaf0" },
  barFill: { height: 7, borderRadius: 4, backgroundColor: rose },
  barCount: { width: 50, textAlign: "right", fontSize: 8.5, color: muted },
  summary: { marginTop: 12, fontSize: 10.5, lineHeight: 1.55 },
  kicker: {
    fontSize: 7.5,
    letterSpacing: 1.8,
    color: teal,
    fontWeight: 600,
    marginTop: 26,
  },
  h2: { fontSize: 22, lineHeight: 1.25, marginTop: 2, marginBottom: 8 },
  card: {
    marginTop: 9,
    padding: "11 13 11 15",
    borderRadius: 7,
    borderWidth: 1,
    borderColor: line,
    borderLeftWidth: 3,
  },
  cardHead: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  nameRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    flexShrink: 1,
  },
  name: { fontSize: 15, lineHeight: 1.25 },
  pill: {
    fontSize: 7.5,
    fontWeight: 600,
    lineHeight: 1,
    padding: "3 6",
    borderRadius: 8,
  },
  years: { fontSize: 8, color: muted },
  oneLiner: { fontSize: 10.5, fontWeight: 600, marginTop: 5, lineHeight: 1.35 },
  small: { fontSize: 8.5, color: muted, marginTop: 3 },
  bullet: { flexDirection: "row", marginTop: 4 },
  dot: { width: 10, color: muted },
  ref: { fontSize: 7, color: teal, textDecoration: "none" },
  step: { flexDirection: "row", marginTop: 9, gap: 10 },
  stepNo: {
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: teal,
    color: "#fff",
    fontSize: 8.5,
    fontWeight: 700,
    textAlign: "center",
    paddingTop: 3.5,
  },
  stepTitle: { fontSize: 10.5, fontWeight: 600 },
  stepDetail: { fontSize: 9.5, color: muted, marginTop: 1 },
  price: {
    marginTop: 12,
    padding: "14 16",
    borderRadius: 8,
    backgroundColor: "#eaf7f3",
    borderWidth: 1,
    borderColor: "#bfe5d9",
  },
  source: { flexDirection: "row", marginTop: 3, fontSize: 7.5 },
  footer: {
    position: "absolute",
    bottom: 26,
    left: 44,
    right: 44,
    fontSize: 7.5,
    color: muted,
    flexDirection: "row",
    justifyContent: "space-between",
    borderTopWidth: 1,
    borderTopColor: line,
    paddingTop: 6,
  },
});

const risk = (n: number) =>
  n >= 7
    ? { label: "High risk", color: rose }
    : n >= 4
      ? { label: "Medium risk", color: amber }
      : { label: "Low risk", color: teal };
const known = (v?: string) => !!v && !/^(unknown|n\/a|\?)/i.test(v.trim());
const years = (v: string) => (/^[?\s–-]*$/.test(v) ? "" : v);

function Heading({ kicker, title }: { kicker: string; title: string }) {
  return (
    <View minPresenceAhead={90}>
      <Text style={s.kicker}>{kicker}</Text>
      <Text style={[s.h2, { fontFamily: serif(title) }]}>{title}</Text>
    </View>
  );
}

function Claims({
  items,
  refs,
}: {
  items: Claim[];
  refs: Map<string, number>;
}) {
  return items.map((c, i) => (
    <View key={i} style={s.bullet}>
      <Text style={s.dot}>•</Text>
      <Text
        style={{ flex: 1, color: c.confidence === "inferred" ? muted : ink }}
      >
        {c.text}
        {c.confidence === "inferred" && (
          <Text style={{ fontSize: 7.5 }}> (inferred)</Text>
        )}{" "}
        <Link src={c.source_url} style={s.ref}>
          [{refs.get(c.source_url)}]
        </Link>
      </Text>
    </View>
  ));
}

function Points({ items, numbered }: { items: Point[]; numbered: boolean }) {
  return items.map((p, i) => (
    <View key={i} style={s.step} wrap={false}>
      <Text
        style={
          numbered
            ? s.stepNo
            : [s.stepNo, { backgroundColor: "#dff2ec", color: teal }]
        }
      >
        {numbered ? i + 1 : "→"}
      </Text>
      <View style={{ flex: 1 }}>
        <Text style={s.stepTitle}>{p.title}</Text>
        {!!p.detail && <Text style={s.stepDetail}>{p.detail}</Text>}
      </View>
    </View>
  ));
}

export async function GET(
  req: Request,
  { params }: RouteContext<"/api/report/[id]/pdf">,
) {
  const session = await auth();
  const userId = session?.user?.id ?? null;
  const admin = !!session?.user?.isAdmin;
  const rec = await getReport((await params).id);
  if (!rec || !(admin || canView(rec, userId)))
    return Response.json({ error: "Report not found" }, { status: 404 });
  if (!admin && !(await reportUnlocked(rec, userId)))
    return Response.json(
      { error: "Unlock the report to download it" },
      { status: 402 },
    );

  const r = normalize(rec.report);
  const market = rec.region || "Worldwide";
  const title = titleOf(r, rec.idea);
  const date = new Date(rec.createdAt).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
  const level = risk(r.risk_score);
  // QR code to the live report, so a printed or shared PDF opens the full interactive version.
  const reportUrl = `${process.env.AUTH_URL ?? new URL(req.url).origin}/report/${rec.id}`;
  const qr = await QRCode.toDataURL(reportUrl, { margin: 0, width: 240, errorCorrectionLevel: "M" });
  const maxKiller = Math.max(1, r.dead.length, ...r.top_killers.map((k) => k.count));

  // Number every unique source once; claims point to them as [n].
  const refs = new Map<string, number>();
  for (const c of [
    ...r.dead.flatMap((d) => d.cause_of_death),
    ...r.winners.flatMap((w) => w.what_they_did_differently),
  ])
    if (!refs.has(c.source_url)) refs.set(c.source_url, refs.size + 1);

  const doc = (
    <Document title={`Hindsight: ${title}`} author="Hindsight">
      <Page size="A4" style={s.page}>
        <View style={s.brandRow}>
          <Text style={s.brand}>HINDSIGHT</Text>
          <Text style={s.brandNote}>Pre-mortem report</Text>
        </View>
        <View style={{ flexDirection: "row", alignItems: "flex-end", gap: 18 }}>
          <View style={{ flex: 1 }}>
            <Text style={[s.title, { fontFamily: serif(title) }]}>
              {title}
            </Text>
            <Text style={s.meta}>
              Market: {market} · Generated {date}
            </Text>
            {title !== rec.idea && <Text style={[s.meta, { marginTop: 3 }]}>Idea: {rec.idea}</Text>}
          </View>
          <Link src={reportUrl} style={{ alignItems: "center", textDecoration: "none" }}>
            {/* eslint-disable-next-line jsx-a11y/alt-text -- react-pdf Image has no alt */}
            <Image src={qr} style={{ width: 58, height: 58 }} />
            <Text style={{ fontSize: 6.5, color: muted, marginTop: 4 }}>Scan for the live report</Text>
          </Link>
        </View>

        {!!r.verdict && (
          <View style={s.verdict} wrap={false}>
            <Text style={s.verdictKicker}>THE VERDICT</Text>
            <Text style={s.verdictText}>{r.verdict}</Text>
          </View>
        )}

        <View style={s.tiles} wrap={false}>
          {r.risk_score > 0 && (
            <View style={s.tile}>
              <Text style={s.tileLabel}>RISK SCORE</Text>
              <View style={s.valueRow}>
                <Text style={[s.tileValue, { color: level.color }]}>
                  {r.risk_score}
                </Text>
                <Text style={{ fontSize: 12, color: muted, marginBottom: 4 }}>
                  /10
                </Text>
              </View>
              <Text style={[s.tileSub, { color: level.color }]}>
                {level.label}
              </Text>
            </View>
          )}
          <View style={s.tile}>
            <Text style={s.tileLabel}>DIED TRYING</Text>
            <Text style={[s.tileValue, { color: rose, marginTop: 4 }]}>
              {r.dead.length}
            </Text>
            <Text style={s.tileSub}>companies shut down</Text>
          </View>
          <View style={s.tile}>
            <Text style={s.tileLabel}>STILL WINNING</Text>
            <Text style={[s.tileValue, { color: teal, marginTop: 4 }]}>
              {r.winners.length}
            </Text>
            <Text style={s.tileSub}>companies thriving</Text>
          </View>
        </View>

        {r.top_killers.length > 0 && (
          <View style={s.barsBox} wrap={false}>
            <Text style={s.tileLabel}>WHAT KILLS COMPANIES HERE</Text>
            {r.top_killers.map((k) => (
              <View key={k.cause} style={s.barRow}>
                <Text style={s.barLabel}>{k.cause}</Text>
                <View style={s.barTrack}>
                  <View
                    style={[
                      s.barFill,
                      { width: `${(k.count / maxKiller) * 100}%` },
                    ]}
                  />
                </View>
                <Text style={s.barCount}>
                  {k.count} of {r.dead.length}
                </Text>
              </View>
            ))}
          </View>
        )}

        <Text style={s.summary}>{r.summary}</Text>

        <Heading kicker="THE GRAVEYARD" title="Why they died" />
        {r.dead.map((d) => {
          const snap = rec.snapshots.find((x) => x.company === d.name);
          return (
            <View
              key={d.name}
              style={[s.card, { borderLeftColor: rose }]}
              wrap={false}
            >
              <View style={s.cardHead}>
                <View style={s.nameRow}>
                  <Text style={[s.name, { fontFamily: serif(d.name) }]}>
                    {d.name}
                  </Text>
                  {!!d.killer && (
                    <Text
                      style={[
                        s.pill,
                        { backgroundColor: "#fdecef", color: rose },
                      ]}
                    >
                      {d.killer}
                    </Text>
                  )}
                  {known(d.raised) && (
                    <Text
                      style={[
                        s.pill,
                        { backgroundColor: "#eef1f5", color: muted },
                      ]}
                    >
                      raised {d.raised}
                    </Text>
                  )}
                </View>
                <Text style={s.years}>{years(d.years)}</Text>
              </View>
              {!!d.one_liner && <Text style={s.oneLiner}>{d.one_liner}</Text>}
              {known(d.old_pricing) && (
                <Text style={s.small}>Old pricing: {d.old_pricing}</Text>
              )}
              {snap && (
                <Text style={s.small}>
                  Archived homepage ({snap.as_of.slice(0, 10)}): “
                  {snap.excerpt.slice(0, 220).replace(/\s+/g, " ")}…”
                </Text>
              )}
              <Claims items={d.cause_of_death} refs={refs} />
            </View>
          );
        })}

        <Heading kicker="THE SURVIVORS" title="Why they won" />
        {r.winners.map((w) => (
          <View
            key={w.name}
            style={[s.card, { borderLeftColor: teal }]}
            wrap={false}
          >
            <View style={s.cardHead}>
              <View style={s.nameRow}>
                <Text style={[s.name, { fontFamily: serif(w.name) }]}>
                  {w.name}
                </Text>
                {!!w.edge && (
                  <Text
                    style={[
                      s.pill,
                      { backgroundColor: "#dff2ec", color: teal },
                    ]}
                  >
                    {w.edge}
                  </Text>
                )}
              </View>
              <Text style={s.years}>{w.domain}</Text>
            </View>
            {!!w.one_liner && <Text style={s.oneLiner}>{w.one_liner}</Text>}
            {known(w.pricing_today) && (
              <Text style={s.small}>Pricing today: {w.pricing_today}</Text>
            )}
            <Claims items={w.what_they_did_differently} refs={refs} />
          </View>
        ))}

        <Heading kicker="YOUR MOVE" title="Your playbook" />
        <Points items={r.playbook} numbered />

        <Heading kicker="OPEN GROUND" title="Where to beat the winners" />
        <Points items={r.beat_the_winners} numbered={false} />

        <View wrap={false}>
          <Heading kicker="WHAT TO CHARGE" title="Suggested pricing" />
          <View style={s.price}>
            <Text style={{ fontSize: 11, fontWeight: 600 }}>
              {r.suggested_pricing.product_name}
            </Text>
            <View style={s.valueRow}>
              <Text
                style={{
                  fontSize: 26,
                  fontWeight: 700,
                  color: teal,
                  lineHeight: 1.2,
                }}
              >
                €{r.suggested_pricing.price_eur}
              </Text>
              <Text style={{ fontSize: 10, color: muted, marginBottom: 6 }}>
                {r.suggested_pricing.billing === "monthly"
                  ? "per month"
                  : "one-time"}
              </Text>
            </View>
            <Text style={{ marginTop: 6, color: muted }}>
              {r.suggested_pricing.why}
            </Text>
          </View>
        </View>

        <Heading kicker="EVIDENCE" title="Sources" />
        {[...refs].map(([url, n]) => (
          <View key={url} style={s.source}>
            <Text style={{ width: 22, color: muted }}>[{n}]</Text>
            <Link
              src={url}
              style={{ flex: 1, color: teal, textDecoration: "none" }}
            >
              {url}
            </Link>
          </View>
        ))}

        <View style={s.footer} fixed>
          <Text>Hindsight · {title.length > 70 ? `${title.slice(0, 70)}…` : title}</Text>
          <Text
            render={({ pageNumber, totalPages }) =>
              `page ${pageNumber} / ${totalPages}`
            }
          />
        </View>
      </Page>
    </Document>
  );

  const pdf = await renderToBuffer(doc);
  const slug =
    title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 50) || "report";
  return new Response(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="hindsight-${slug}.pdf"`,
    },
  });
}
