import {
  cached,
  cleanQuery,
  decodeEntities,
  epMatch,
  fetchText,
  slugify,
  type Candidate,
  type Lang,
  type Meta,
} from "../util";

const BASE = "https://subf2m.co";

const ORDINALS: Record<string, number> = {
  first: 1, second: 2, third: 3, fourth: 4, fifth: 5, sixth: 6, seventh: 7, eighth: 8, ninth: 9,
  tenth: 10, eleventh: 11, twelfth: 12, thirteenth: 13, fourteenth: 14, fifteenth: 15,
  sixteenth: 16, seventeenth: 17, eighteenth: 18, nineteenth: 19, twentieth: 20,
};

function slugSeason(slug: string): number | null {
  const m = slug.match(/-season-(\d+)(?:-|$)/);
  if (m) return parseInt(m[1], 10);
  const o = slug.match(/-(\w+)-season(?:-|$)/);
  if (o && ORDINALS[o[1]]) return ORDINALS[o[1]];
  return null;
}

async function findSlugs(meta: Meta): Promise<string[]> {
  const html = await cached(`f2m:search:${meta.title}`, 6 * 3600_000, () =>
    fetchText(`${BASE}/subtitles/searchbytitle?query=${encodeURIComponent(cleanQuery(meta.title))}`, {
      timeout: 8000,
    }),
  );
  const slugs = new Set<string>();
  const re = /href="\/subtitles\/([a-z0-9-]+)"/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(html))) if (m[1] !== "searchbytitle") slugs.add(m[1]);

  const base = slugify(meta.title);

  // Remove season marker / trailing year so only the pure title remains.
  const core = (s: string) =>
    s
      .replace(/-(\d{4})$/, "")
      .replace(/-season-\d+$/, "")
      .replace(new RegExp(`-(${Object.keys(ORDINALS).join("|")})-season$`), "");
  const slugYear = (s: string) => parseInt(s.match(/-(\d{4})$/)?.[1] ?? "", 10) || undefined;

  if (meta.type === "series") {
    return [...slugs].filter((s) => core(s) === base && slugSeason(s) === meta.season).slice(0, 2);
  }
  // movies: slug is "title" or "title-year"
  return [...slugs]
    .filter((s) => slugSeason(s) == null && core(s) === base)
    .filter((s) => {
      const y = slugYear(s);
      return !meta.year || !y || Math.abs(y - meta.year) <= 1;
    })
    .slice(0, 2);
}

async function listLang(slug: string, pageLang: string, lang: Lang, meta: Meta): Promise<Candidate[]> {
  const html = await cached(`f2m:list:${slug}:${pageLang}`, 1800_000, () =>
    fetchText(`${BASE}/subtitles/${slug}/${pageLang}`, { timeout: 8000 }),
  );
  const out: Candidate[] = [];
  for (const chunk of html.split(/<li class='item/i).slice(1)) {
    const href = chunk.match(/class='download icon-download'\s+href='([^']+)'/i)?.[1];
    if (!href) continue;
    const names = [...chunk.matchAll(/<li>\s*([^<]+?)\s*<\/li>/gi)].map((x) => decodeEntities(x[1]));
    if (names.length === 0) continue;

    let release = names[0];
    if (meta.type === "series" && meta.season != null && meta.episode != null) {
      const hit = names.find((n) => epMatch(n, meta.season!, meta.episode!));
      // Entries without a file matching the episode are skipped (can't verify).
      if (!hit) continue;
      release = hit;
    }
    out.push({
      source: "Subf2m",
      lang,
      release,
      url: `${BASE}${href}`,
      kind: "f2m",
      ep:
        meta.type === "series" && meta.season != null && meta.episode != null
          ? { s: meta.season, e: meta.episode }
          : undefined,
      bonus: 1,
    });
  }
  return out;
}

export async function searchSubf2m(meta: Meta, langs: Lang[]): Promise<Candidate[]> {
  const slugs = await findSlugs(meta);
  const jobs: Promise<Candidate[]>[] = [];
  for (const slug of slugs) {
    if (langs.includes("por")) jobs.push(listLang(slug, "portuguese", "por", meta));
    if (langs.includes("pob")) jobs.push(listLang(slug, "brazillian-portuguese", "pob", meta));
  }
  const res = await Promise.allSettled(jobs);
  return res.flatMap((r) => (r.status === "fulfilled" ? r.value : [])).slice(0, 12);
}
