// Keenable REST API: https://docs.keenable.ai (Time Machine has no SDK method, so everything is plain HTTP).
const BASE = process.env.KEENABLE_API_URL ?? "https://api.keenable.ai";

async function keen<T>(path: string, body: unknown): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-API-Key": process.env.KEENABLE_API_KEY ?? "" },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`Keenable ${path} ${res.status}: ${await res.text()}`);
  return res.json() as Promise<T>;
}

export type SearchResult = { title: string; url: string; snippet?: string; published_at?: string };
export type Page = { url: string; title?: string; content?: string; status?: string; acquired_at?: string };

export const search = (query: string, max_results = 8) =>
  keen<{ results: SearchResult[] }>("/v1/search", { query, max_results }).then((r) => r.results);

export const fetchLive = (urls: string[]) =>
  keen<{ results: Page[] }>("/v1/fetch", { urls }).then((r) => r.results);

// Time Machine is Early Access: returns 403 until Keenable enables it for the org.
export const snapshotDates = (url: string) =>
  keen<{ versions: { acquired_at: string }[] }>("/v1/time-machine/versions", { url, collapse: "month", limit: 500 }).then(
    (r) => r.versions.map((v) => v.acquired_at),
  );

export const fetchSnapshot = (url: string, as_of: string) =>
  keen<{ results: Page[] }>("/v1/time-machine/fetch", { urls: [url], as_of, content: { max_chars: 6000 } }).then(
    (r) => r.results[0],
  );
