/** Tiny typed fetch wrapper with in-memory + sessionStorage caching and rate-limit reporting. */

export class HttpError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = "HttpError";
    this.status = status;
  }
}

const memory = new Map<string, { at: number; value: unknown }>();
const STORAGE_PREFIX = "openvault:cache:";

function readSession<T>(key: string, ttl: number): T | undefined {
  try {
    const raw = sessionStorage.getItem(STORAGE_PREFIX + key);
    if (!raw) return undefined;
    const parsed = JSON.parse(raw) as { at: number; value: T };
    return Date.now() - parsed.at < ttl ? parsed.value : undefined;
  } catch {
    return undefined;
  }
}

function writeSession(key: string, value: unknown) {
  try {
    sessionStorage.setItem(STORAGE_PREFIX + key, JSON.stringify({ at: Date.now(), value }));
  } catch {
    // Quota or private mode: the in-memory cache still works for this page view.
  }
}

export interface FetchOptions {
  signal?: AbortSignal;
  /** Milliseconds. Defaults to 10 minutes. */
  ttl?: number;
}

export async function getJSON<T>(url: string, options: FetchOptions = {}): Promise<T> {
  const ttl = options.ttl ?? 10 * 60 * 1000;
  const hit = memory.get(url);
  if (hit && Date.now() - hit.at < ttl) return hit.value as T;
  const stored = readSession<T>(url, ttl);
  if (stored !== undefined) return stored;

  let response: Response;
  try {
    response = await fetch(url, {
      signal: options.signal,
      headers: { Accept: "application/json" },
    });
  } catch (error) {
    if ((error as Error).name === "AbortError") throw error;
    throw new HttpError("Network request failed. Check your connection and try again.", 0);
  }

  if (!response.ok) {
    const remaining = response.headers.get("x-ratelimit-remaining");
    const retry = response.headers.get("retry-after");
    if (response.status === 403 || response.status === 429) {
      throw new HttpError(
        `The upstream API rate limit was reached${remaining === "0" ? " (0 requests left)" : ""}. Try again in a few minutes${
          retry ? ` (retry after ${retry}s)` : ""
        }, or use the cached snapshot below.`,
        429,
      );
    }
    if (response.status === 404) throw new HttpError("Not found upstream.", 404);
    throw new HttpError(`Upstream API error (HTTP ${response.status}).`, response.status);
  }

  const value = (await response.json()) as T;
  memory.set(url, { at: Date.now(), value });
  writeSession(url, value);
  return value;
}
