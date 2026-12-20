import { parseConfig } from "./config";
import { findSubtitles } from "./index";
import { buildManifest } from "./manifest";
import { CORS_HEADERS, originOf, type Extra } from "./util";

export function json(data: unknown, cacheSeconds = 0): Response {
  return new Response(JSON.stringify(data), {
    headers: {
      ...CORS_HEADERS,
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": cacheSeconds ? `public, max-age=${cacheSeconds}` : "no-store",
    },
  });
}

export function optionsResponse(): Response {
  return new Response(null, { status: 204, headers: CORS_HEADERS });
}

export function manifestResponse(rawConfig?: string): Response {
  return json(buildManifest(parseConfig(rawConfig), !!rawConfig), 300);
}

function safeDecode(s: string): string {
  try {
    return decodeURIComponent(s);
  } catch {
    return s;
  }
}

export async function subtitlesResponse(
  req: Request,
  type: string,
  rest: string[],
  rawConfig?: string,
): Promise<Response> {
  // rest: ["tt123:2:8.json"]  or  ["tt123:2:8", "filename=x&videoHash=y.json"]
  const segs = rest.map((s) => s.replace(/\.json$/i, ""));
  const id = safeDecode(segs[0] ?? "");
  const extraRaw = segs[1] ?? "";
  const p = new URLSearchParams(extraRaw);
  const extra: Extra = {
    filename: p.get("filename") ?? undefined,
    videoHash: p.get("videoHash") ?? undefined,
    videoSize: p.get("videoSize") ?? undefined,
  };

  try {
    const subtitles = await findSubtitles(originOf(req), type, id, extra, parseConfig(rawConfig));
    return json(
      {
        subtitles,
        cacheMaxAge: subtitles.length ? 1800 : 120,
        staleRevalidate: 3600,
        staleError: 86400,
      },
      subtitles.length ? 600 : 60,
    );
  } catch (err) {
    console.error("[addon] subtitles error", err);
    return json({ subtitles: [] });
  }
}
