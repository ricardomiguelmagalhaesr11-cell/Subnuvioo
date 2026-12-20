import { cached, fetchText, type Meta } from "./util";

/** Parses a Stremio video id (tt123 or tt123:2:8) and resolves title/year via Cinemeta. */
export async function resolveMeta(type: string, id: string): Promise<Meta | null> {
  const [imdb, s, e] = id.split(":");
  if (!imdb || !/^tt\d+$/.test(imdb)) return null;

  const isSeries = type === "series" || type === "anime" || (s !== undefined && e !== undefined);
  const metaType = isSeries ? "series" : "movie";

  const info = await cached(`meta:${metaType}:${imdb}`, 6 * 3600_000, async () => {
    const tryType = async (t: string) => {
      const txt = await fetchText(`https://v3-cinemeta.strem.io/meta/${t}/${imdb}.json`, { timeout: 6000 });
      return JSON.parse(txt)?.meta as { name?: string; year?: string; releaseInfo?: string } | undefined;
    };
    let m: Awaited<ReturnType<typeof tryType>>;
    try {
      m = await tryType(metaType);
    } catch {
      m = undefined;
    }
    if (!m?.name) {
      try {
        m = await tryType(metaType === "series" ? "movie" : "series");
      } catch {
        m = undefined;
      }
    }
    return m ?? null;
  });

  if (!info?.name) return null;
  const yearStr = info.year ?? info.releaseInfo ?? "";
  const year = parseInt(yearStr.match(/\d{4}/)?.[0] ?? "", 10) || undefined;

  return {
    imdb,
    type: isSeries ? "series" : "movie",
    title: info.name,
    year,
    season: isSeries && s ? parseInt(s, 10) : undefined,
    episode: isSeries && e ? parseInt(e, 10) : undefined,
  };
}
