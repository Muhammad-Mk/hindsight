import { mkdir, readFile, writeFile } from "node:fs/promises";
import { cookies } from "next/headers";
import type { Report, Snapshot } from "./report";

// NOTE: one JSON file per record, fine for a demo; move to a database if this outlives the hackathon.
const DIR = process.env.DATA_DIR ?? "data";
const validId = (id: string) => /^[\w-]{1,64}$/.test(id);

async function read<T>(name: string): Promise<T | null> {
  try {
    return JSON.parse(await readFile(`${DIR}/${name}.json`, "utf8"));
  } catch {
    return null;
  }
}

async function write(name: string, data: unknown) {
  await mkdir(DIR, { recursive: true });
  await writeFile(`${DIR}/${name}.json`, JSON.stringify(data, null, 2));
}

export type Rec = { id: string; idea: string; region?: string; createdAt: string; paid: boolean; report: Report; snapshots: Snapshot[] };

export const save = (rec: Rec) => write(rec.id, rec);
export const load = async (id: string) => (validId(id) ? read<Rec>(id) : null);

// A Pro subscription. The token is a random secret kept in the buyer's browser as a cookie.
export type Sub = { token: string; status: "pending" | "active" | "inactive"; subscriptionId?: string; createdAt: string };

export const saveSub = (sub: Sub) => write(`sub-${sub.token}`, sub);
export const loadSub = async (token: string) => (validId(token) ? read<Sub>(`sub-${token}`) : null);

export const PRO_COOKIE = "hs_pro";

export async function isPro(): Promise<boolean> {
  const token = (await cookies()).get(PRO_COOKIE)?.value;
  return !!token && (await loadSub(token))?.status === "active";
}
