import { mkdir, readFile, writeFile } from "node:fs/promises";
import type { Report, Snapshot } from "./report";

// NOTE: one JSON file per report, fine for a demo; move to a database if this outlives the hackathon.
const DIR = process.env.DATA_DIR ?? "data";

export type Rec = { id: string; idea: string; createdAt: string; paid: boolean; report: Report; snapshots: Snapshot[] };

export async function save(rec: Rec) {
  await mkdir(DIR, { recursive: true });
  await writeFile(`${DIR}/${rec.id}.json`, JSON.stringify(rec, null, 2));
}

export async function load(id: string): Promise<Rec | null> {
  if (!/^[\w-]{1,64}$/.test(id)) return null;
  try {
    return JSON.parse(await readFile(`${DIR}/${id}.json`, "utf8"));
  } catch {
    return null;
  }
}
