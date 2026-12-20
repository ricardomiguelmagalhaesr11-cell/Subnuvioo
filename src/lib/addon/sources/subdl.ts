import { fetchText, type Candidate, type Lang, type Meta } from "../util";

interface SubdlSub {
  release_name?: string;
  name?: string;
  lang?: string;
  language?: string;
  url?: string;
  season?: number;
  episode?: number;
  full_season?: boolean;
}

/** Subdl needs a (free) API key: https://subdl.com/panel/api */
export async function searchSubdl(meta: Meta, apiKey: string): Promise<Candidate[]> {
  const p = new URLSearchParams({
    api_key: apiKey,
    imdb_id: meta.imdb,
    type: meta.type === "series" ? "tv" : "movie",
    languages: "PT,BR_PT",
    subs_per_page: "30",
  });
  if (meta.type === "series" && meta.season != null && meta.episode != null) {
    p.set("season_number", String(meta.season));
    p.set("episode_number", String(meta.episode));
    p.set("full_season", "1");
  }
  const txt = await fetchText(`https://api.subdl.com/api/v1/subtitles?${p}`, { timeout: 8000 });
  const subs: SubdlSub[] = JSON.parse(txt)?.subtitles ?? [];

  const out: Candidate[] = [];
  for (const s of subs) {
    if (!s.url) continue;
    const l = `${s.language ?? ""} ${s.lang ?? ""}`.toLowerCase();
    const lang: Lang | null = l.includes("br") ? "pob" : l.includes("pt") || l.includes("portug") ? "por" : null;
    if (!lang) continue;
    out.push({
      source: "Subdl",
      lang,
      release: s.release_name || s.name || "Subdl",
      url: s.url.startsWith("http") ? s.url : `https://dl.subdl.com${s.url}`,
      kind: "file",
      ep:
        meta.type === "series" && meta.season != null && meta.episode != null
          ? { s: meta.season, e: meta.episode }
          : undefined,
      bonus: 2,
    });
  }
  return out;
}
