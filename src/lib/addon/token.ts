export interface ProxyToken {
  k: "file" | "f2m";
  u: string;
  s?: number;
  e?: number;
}

const ALLOWED_HOSTS = [
  "subtitlecat.com",
  "subf2m.co",
  "isubcdn.com",
  "subdl.com",
  "strem.io",
];

export function encodeToken(t: ProxyToken): string {
  return Buffer.from(JSON.stringify(t)).toString("base64url");
}

export function decodeToken(raw: string): ProxyToken | null {
  try {
    const t = JSON.parse(Buffer.from(raw.replace(/\.(srt|vtt)$/i, ""), "base64url").toString("utf8"));
    if (!t || typeof t.u !== "string" || (t.k !== "file" && t.k !== "f2m")) return null;
    return t as ProxyToken;
  } catch {
    return null;
  }
}

export function isAllowedUrl(u: string): boolean {
  try {
    const url = new URL(u);
    if (url.protocol !== "https:" && url.protocol !== "http:") return false;
    return ALLOWED_HOSTS.some((h) => url.hostname === h || url.hostname.endsWith("." + h));
  } catch {
    return false;
  }
}
