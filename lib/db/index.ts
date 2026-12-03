import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

// One connection pool per process (dev hot reload would otherwise open a new pool on every edit).
const g = globalThis as unknown as { pg?: ReturnType<typeof postgres> };
const client = (g.pg ??= postgres(process.env.DATABASE_URL ?? "", { max: 10 }));

export const db = drizzle(client, { schema });
export * from "./schema";
