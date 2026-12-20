export const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36";

export type Lang = "por" | "pob";

export interface Candidate {
  source: string;
  lang: Lang;
  release: string;
  /** URL of the file (or page, for kind "f2m") */
  url: string;
  /** "direct" = give URL straight to the player. Others go through our /api/sub proxy. */
  kind: "direct" | "file" | "f2m";
  downloads?: number;
  /** Episode to extract if the file is a season-pack ZIP */
  ep?: { s: number; e: number };
  /** Source quality bonus used while ranking */
  bonus?: number;
}

export interface Meta {
  imdb: string;
  type: "movie" | "series";
  title: string;
  year?: number;
  season?: number;
  episode?: number;
}

export interface Extra {
  filename?: string;
  videoHash?: string;
  videoSize?: string;
}

export async function fetchText(
  url: string,
  opts: { timeout?: number; headers?: Record<string, string> } = {},
): Promise<string> {
  const res = await fetch(url, {
    headers: {
      "User-Agent": UA,
      "Accept-Language": "en-US,en;q=0.9",
      ...opts.headers,
    },
    signal: AbortSignal.timeout(opts.timeout ?? 8000),
    redirect: "follow",
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  return res.text();
}

export async function fetchBytes(
  url: string,
  opts: { timeout?: number; headers?: Record<string, string> } = {},
): Promise<Uint8Array> {
  const res = await fetch(url, {
    headers: { "User-Agent": UA, ...opts.headers },
    signal: AbortSignal.timeout(opts.timeout ?? 15000),
    redirect: "follow",
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  return new Uint8Array(await res.arrayBuffer());
}

// ---------- tiny in-memory cache with in-flight de-duplication ----------
const store = new Map<string, { exp: number; p: Promise<unknown> }>();

export function cached<T>(key: string, ttlMs: number, fn: () => Promise<T>): Promise<T> {
  const now = Date.now();
  const hit = store.get(key);
  if (hit && hit.exp > now) return hit.p as Promise<T>;
  const p = fn();
  store.set(key, { exp: now + ttlMs, p });
  p.catch(() => {
    if (store.get(key)?.p === p) store.delete(key);
  });
  if (store.size > 600) {
    for (const [k, v] of store) if (v.exp <= now) store.delete(k);
    while (store.size > 500) {
      const first = store.keys().next().value;
      if (first === undefined) break;
      store.delete(first);
    }
  }
  return p;
}

export function withTimeout<T>(p: Promise<T>, ms: number, fallback: T): Promise<T> {
  return new Promise<T>((resolve) => {
    const t = setTimeout(() => resolve(fallback), ms);
    p.then(
      (v) => {
        clearTimeout(t);
        resolve(v);
      },
      () => {
        clearTimeout(t);
        resolve(fallback);
      },
    );
  });
}

// ---------- text helpers ----------
export function decodeEntities(s: string): string {
  return s
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#0*39;/g, "'")
    .replace(/&#x27;/g, "'")
    .replace(/&nbsp;/g, " ");
}

export function stripDiacritics(s: string): string {
  return s.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

export function tokens(s: string): string[] {
  return stripDiacritics(s)
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(Boolean);
}

const STOP = new Set(["the", "a", "an", "of", "and", "e", "o", "os", "as", "de", "do", "da"]);

export function titleTokens(title: string): string[] {
  return tokens(title).filter((t) => !STOP.has(t));
}

export function slugify(s: string): string {
  return stripDiacritics(s)
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/['’`]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function cleanQuery(s: string): string {
  return stripDiacritics(s)
    .replace(/['’`]/g, "")
    .replace(/[^A-Za-z0-9]+/g, " ")
    .trim();
}

/** All title tokens must be present in the release name. */
export function nameMatchesTitle(name: string, title: string): boolean {
  const need = titleTokens(title);
  if (need.length === 0) return true;
  const have = new Set(tokens(name));
  return need.every((t) => have.has(t));
}

export function epMatch(name: string, s: number, e: number): boolean {
  const n = name.toLowerCase();
  const res = [
    new RegExp(`s0*${s}[\\s._-]*e0*${e}(?!\\d)`),
    new RegExp(`(?<![\\d])0*${s}x0*${e}(?!\\d)`),
    new RegExp(`season[\\s._-]*0*${s}[\\s._-]*episode[\\s._-]*0*${e}(?!\\d)`),
  ];
  return res.some((r) => r.test(n));
}

export function hasAnyEp(name: string): boolean {
  return /s\d{1,2}[\s._-]*e\d{1,3}|(?<!\d)\d{1,2}x\d{2,3}(?!\d)/i.test(name);
}

/** Movie year sanity check: if the name has years and none is within ±1, reject. */
export function yearOk(name: string, year?: number): boolean {
  if (!year) return true;
  const years = (name.match(/(?<!\d)(19|20)\d{2}(?!\d)/g) ?? []).map(Number);
  if (years.length === 0) return true;
  return years.some((y) => Math.abs(y - year) <= 1);
}

const NOISE = new Set([
  "srt", "sub", "subs", "eng", "en", "pt", "por", "pob", "br", "ptbr", "portuguese", "brazilian",
  "x264", "x265", "h264", "h265", "hevc", "avc", "10bit", "web", "webdl", "webrip", "bluray",
  "brrip", "hdtv", "dl", "rip", "hd", "1080p", "720p", "2160p", "480p", "4k", "aac", "ddp5", "dd5",
  "ddp", "atmos", "hdr", "dv", "1", "5", "2", "0", "amzn", "nf", "dsnp", "hmax", "atvp",
]);

/** 0..1 similarity between the user's video file name and a subtitle release name. */
export function similarity(a?: string, b?: string): number {
  if (!a || !b) return 0;
  const ta = new Set(tokens(a).filter((t) => !NOISE.has(t)));
  const tb = new Set(tokens(b).filter((t) => !NOISE.has(t)));
  if (ta.size === 0 || tb.size === 0) return 0;
  let inter = 0;
  for (const t of ta) if (tb.has(t)) inter++;
  // release group is usually the last token: reward it
  const lastA = tokens(a).filter((t) => !NOISE.has(t)).pop();
  const groupBonus = lastA && tb.has(lastA) ? 0.15 : 0;
  return Math.min(1, inter / Math.max(ta.size, tb.size) + groupBonus);
}

/** Decode a subtitle file: UTF-8 if valid, otherwise Windows-1252 (Latin-1 superset). */
export function decodeSubtitle(buf: Uint8Array): string {
  // UTF-16 BOMs
  if (buf.length >= 2 && buf[0] === 0xff && buf[1] === 0xfe) return new TextDecoder("utf-16le").decode(buf);
  if (buf.length >= 2 && buf[0] === 0xfe && buf[1] === 0xff) return new TextDecoder("utf-16be").decode(buf);
  let text: string;
  try {
    text = new TextDecoder("utf-8", { fatal: true }).decode(buf);
  } catch {
    text = new TextDecoder("windows-1252").decode(buf);
  }
  return text.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n");
}

export function originOf(req: Request): string {
  if (process.env.PUBLIC_URL) return process.env.PUBLIC_URL.replace(/\/$/, "");
  const h = req.headers;
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const local = /^(localhost|127\.|0\.0\.0\.0)/.test(host);
  const proto = h.get("x-forwarded-proto")?.split(",")[0] ?? (local ? "http" : "https");
  return `${proto}://${host}`;
}

export const CORS_HEADERS: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Access-Control-Allow-Headers": "*",
};
