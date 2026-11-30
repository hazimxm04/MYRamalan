// Where the data comes from. If VITE_API_URL is set, the app asks the FastAPI backend first and falls back to the
// static JSON files in public/data when the API is down, slow, or sends data that does not pass the checks.
// So the site keeps working even when a free API host is asleep.

export type Source = "api" | "static";

export interface SourceConfig {
  apiUrl?: string;        // e.g. "https://myramalan-api.onrender.com" (no trailing slash needed)
  baseUrl: string;        // import.meta.env.BASE_URL
  apiTimeoutMs?: number;  // give up on the API after this long (default 6 s)
  fetchFn?: typeof fetch; // replaceable in tests
}

/** "index.json" -> "forecasts", "melaka.json" -> "forecasts/melaka" */
export function apiPath(file: string): string {
  return file === "index.json" ? "forecasts" : `forecasts/${encodeURIComponent(file.replace(/\.json$/, ""))}`;
}

async function readJson(res: Response, what: string): Promise<unknown> {
  if (!res.ok) throw new Error(`Could not load ${what} (HTTP ${res.status}).`);
  try {
    return await res.json();
  } catch {
    throw new Error(`${what} is not valid JSON.`);
  }
}

async function fromApi<T>(file: string, parse: (json: unknown) => T, signal: AbortSignal, cfg: SourceConfig): Promise<T> {
  const f = cfg.fetchFn ?? fetch;
  const url = `${(cfg.apiUrl ?? "").replace(/\/+$/, "")}/${apiPath(file)}`;
  const timeout = new AbortController();
  const timer = setTimeout(() => timeout.abort(), cfg.apiTimeoutMs ?? 6000);
  const onAbort = () => timeout.abort();
  signal.addEventListener("abort", onAbort);
  try {
    return parse(await readJson(await f(url, { signal: timeout.signal }), "the API response"));
  } finally {
    clearTimeout(timer);
    signal.removeEventListener("abort", onAbort);
  }
}

async function fromStatic<T>(file: string, parse: (json: unknown) => T, signal: AbortSignal, cfg: SourceConfig): Promise<T> {
  const f = cfg.fetchFn ?? fetch;
  let res: Response;
  try {
    res = await f(`${cfg.baseUrl}data/${file}`, { signal });
  } catch (err) {
    if (signal.aborted) throw err;
    throw new Error("Could not reach the data files. Check your connection and try again.");
  }
  const json = await readJson(res, file);
  try {
    return parse(json);
  } catch (err) {
    const why = err instanceof Error ? err.message : "unknown problem";
    throw new Error(`${file} looks damaged (${why}).`);
  }
}

/** Loads one data file and says which source it came from. Rethrows only if the user cancelled or both sources fail. */
export async function loadData<T>(
  file: string, parse: (json: unknown) => T, signal: AbortSignal, cfg: SourceConfig,
): Promise<{ data: T; source: Source }> {
  if (cfg.apiUrl) {
    try {
      return { data: await fromApi(file, parse, signal, cfg), source: "api" };
    } catch (err) {
      if (signal.aborted) throw err; // the user switched state; do not start another request
      // otherwise fall through to the static file
    }
  }
  return { data: await fromStatic(file, parse, signal, cfg), source: "static" };
}
