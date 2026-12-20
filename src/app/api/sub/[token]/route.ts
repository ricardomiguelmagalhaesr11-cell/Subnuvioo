import { unzipSync } from "fflate";
import { decodeToken, isAllowedUrl, type ProxyToken } from "@/lib/addon/token";
import {
  CORS_HEADERS,
  cached,
  decodeSubtitle,
  epMatch,
  fetchBytes,
  fetchText,
  UA,
} from "@/lib/addon/util";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

const MAX_BYTES = 8 * 1024 * 1024;

function isZip(b: Uint8Array) {
  return b.length > 4 && b[0] === 0x50 && b[1] === 0x4b;
}

function pickFromZip(zip: Uint8Array, s?: number, e?: number): Uint8Array | null {
  const files = unzipSync(zip, { filter: (f) => /\.srt$/i.test(f.name) && f.originalSize < MAX_BYTES });
  const names = Object.keys(files);
  if (names.length === 0) return null;
  if (s != null && e != null) {
    const hit = names.filter((n) => epMatch(n.split("/").pop() ?? n, s, e));
    if (hit.length === 0) return null;
    // prefer the biggest file (usually the full, non-"forced" one)
    hit.sort((a, b) => files[b].length - files[a].length);
    return files[hit[0]];
  }
  names.sort((a, b) => files[b].length - files[a].length);
  return files[names[0]];
}

async function download(t: ProxyToken): Promise<Uint8Array> {
  if (t.k === "f2m") {
    const page = await fetchText(t.u, { timeout: 8000 });
    const dl = page.match(/href="([^"]+\/download)"/i)?.[1];
    if (!dl) throw new Error("download link not found");
    return fetchBytes(new URL(dl, "https://subf2m.co").toString(), {
      headers: { Referer: t.u, "User-Agent": UA },
    });
  }
  return fetchBytes(t.u, { headers: { Referer: new URL(t.u).origin + "/" } });
}

function fail(status: number, msg: string) {
  return new Response(msg, { status, headers: { ...CORS_HEADERS, "Content-Type": "text/plain" } });
}

export async function GET(_req: Request, ctx: { params: Promise<{ token: string }> }) {
  const { token } = await ctx.params;
  const t = decodeToken(token);
  if (!t || !isAllowedUrl(t.u)) return fail(400, "Invalid token");

  try {
    const text = await cached(`sub:${token}`, 3600_000, async () => {
      let bytes = await download(t);
      if (isZip(bytes)) {
        const picked = pickFromZip(bytes, t.s, t.e);
        if (!picked) throw new Error("no matching subtitle inside zip");
        bytes = picked;
      }
      if (bytes.length > MAX_BYTES) throw new Error("too large");
      return decodeSubtitle(bytes);
    });

    return new Response(text, {
      headers: {
        ...CORS_HEADERS,
        "Content-Type": "application/x-subrip; charset=utf-8",
        "Content-Disposition": 'inline; filename="subtitle.srt"',
        "Cache-Control": "public, max-age=86400",
      },
    });
  } catch (err) {
    console.warn("[sub proxy]", err instanceof Error ? err.message : err);
    return fail(404, "Subtitle not available");
  }
}

export function OPTIONS() {
  return new Response(null, { status: 204, headers: CORS_HEADERS });
}
