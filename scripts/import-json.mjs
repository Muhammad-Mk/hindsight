// One-time import of reports saved as JSON files before the database existed.
// Usage: node scripts/import-json.mjs <folder>   (safe to re-run: existing ids are skipped)
import { readdir, readFile } from "node:fs/promises";
import postgres from "postgres";

const dir = process.argv[2];
if (!dir) throw new Error("usage: node scripts/import-json.mjs <folder>");
const sql = postgres(process.env.DATABASE_URL, { max: 1 });
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

let imported = 0;
for (const file of await readdir(dir)) {
  if (!file.endsWith(".json") || file.startsWith("sub-")) continue;
  const rec = JSON.parse(await readFile(`${dir}/${file}`, "utf8"));
  if (!uuid.test(rec.id ?? "") || !rec.report) continue;
  const res = await sql`
    insert into report (id, "userId", idea, region, report, snapshots, "legacyUnlocked", "createdAt")
    values (${rec.id}, null, ${rec.idea}, ${rec.region ?? "Worldwide"}, ${sql.json(rec.report)}, ${sql.json(rec.snapshots ?? [])},
            ${!!rec.paid}, ${rec.createdAt ?? new Date().toISOString()})
    on conflict (id) do nothing`;
  imported += res.count;
}
console.log(`imported ${imported} report(s)`);
await sql.end();
