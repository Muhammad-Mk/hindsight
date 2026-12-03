import { z } from "zod";

export const PAGE_SIZE = 50;

// ?q=…&page=… for admin lists.
export function listParams(req: Request) {
  const url = new URL(req.url);
  const p = z
    .object({ q: z.string().trim().max(100).default(""), page: z.coerce.number().int().min(0).max(10_000).default(0) })
    .safeParse({ q: url.searchParams.get("q") ?? undefined, page: url.searchParams.get("page") ?? undefined });
  const { q, page } = p.success ? p.data : { q: "", page: 0 };
  // Escape LIKE wildcards so a search for "50%" means the text, not a pattern.
  return { q, like: `%${q.replace(/[\\%_]/g, "\\$&")}%`, page, offset: page * PAGE_SIZE };
}
