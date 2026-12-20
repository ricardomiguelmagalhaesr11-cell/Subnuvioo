import type { Config, SourceId } from "./config";
import { resolveMeta } from "./meta";
import { searchOpenSubtitles } from "./sources/opensubtitles";
import { searchSubdl } from "./sources/subdl";
import { searchSubf2m } from "./sources/subf2m";
import { searchSubtitleCat } from "./sources/subtitlecat";
import { encodeToken } from "./token";
import { cached, similarity, withTimeout, type Candidate, type Extra } from "./util";

export interface StremioSubtitle {
  id: string;
  url: string;
  lang: string;
}

const PER_LANG_LIMIT = 15;

function score(c: Candidate, filename?: string): number {
  return (
    similarity(filename, c.release) * 100 +
    (c.bonus ?? 0) +
    Math.log10(1 + (c.downloads ?? 0))
  );
}

export async function findSubtitles(
  origin: string,
  type: string,
  id: string,
  extra: Extra,
  config: Config,
): Promise<StremioSubtitle[]> {
  const key = [
    "agg", origin, type, id, extra.filename ?? "", config.langs.join(","),
    config.sources.join(","), config.subdlKey ? "k" : "",
  ].join("|");

  return cached(key, 20 * 60_000, async () => {
    const meta = await resolveMeta(type, id);
    if (!meta) return [];

    const jobs: Record<SourceId, () => Promise<Candidate[]>> = {
      cat: () => searchSubtitleCat(meta, extra),
      os: () => searchOpenSubtitles(meta, extra),
      f2m: () => searchSubf2m(meta, config.langs),
      dl: () => (config.subdlKey ? searchSubdl(meta, config.subdlKey) : Promise.resolve([])),
    };

    const results = await Promise.all(
      config.sources.map((s) =>
        withTimeout(
          jobs[s]().catch((err) => {
            console.warn(`[addon] source ${s} failed:`, err instanceof Error ? err.message : err);
            return [] as Candidate[];
          }),
          9500,
          [] as Candidate[],
        ),
      ),
    );

    const seen = new Set<string>();
    const all = results.flat().filter((c) => {
      if (!config.langs.includes(c.lang)) return false;
      if (seen.has(c.url)) return false;
      seen.add(c.url);
      return true;
    });

    const out: StremioSubtitle[] = [];
    for (const lang of config.langs) {
      const list = all
        .filter((c) => c.lang === lang)
        .sort((a, b) => score(b, extra.filename) - score(a, extra.filename))
        .slice(0, PER_LANG_LIMIT);

      list.forEach((c, i) => {
        const url =
          c.kind === "direct"
            ? c.url
            : `${origin}/api/sub/${encodeToken({
                k: c.kind === "f2m" ? "f2m" : "file",
                u: c.url,
                s: c.ep?.s,
                e: c.ep?.e,
              })}.srt`;
        out.push({
          id: `${c.source.toLowerCase()}-${lang}-${i}-${c.release}`.slice(0, 120),
          url,
          lang,
        });
      });
    }
    return out;
  });
}
