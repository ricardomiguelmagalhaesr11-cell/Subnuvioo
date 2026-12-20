import {
  cached,
  cleanQuery,
  decodeEntities,
  epMatch,
  fetchText,
  nameMatchesTitle,
  similarity,
  yearOk,
  type Candidate,
  type Extra,
  type Lang,
  type Meta,
} from "../util";

const BASE = "https://www.subtitlecat.com";

interface Row {
  href: string;
  name: string;
  downloads: number;
}

function parseSearch(html: string): Row[] {
  const rows: Row[] = [];
  for (const chunk of html.split(/<tr>/i).slice(1)) {
    const a = chunk.match(/<a href="(subs\/[^"]+)">([^<]*)<\/a>/i);
    if (!a) continue;
    const dl = chunk.match(/Downloads<\/span><span class="sub-table__metric-value">(\d+)/i);
    rows.push({
      href: a[1],
      name: decodeEntities(a[2]).trim(),
      downloads: dl ? parseInt(dl[1], 10) : 0,
    });
  }
  return rows;
}

function mapLang(code: string): Lang {
  return code.toLowerCase() === "pt-br" ? "pob" : "por";
}

async function parsePage(row: Row): Promise<Candidate[]> {
  const html = await cached(`cat:page:${row.href}`, 3600_000, () =>
    fetchText(`${BASE}/${row.href}`, { timeout: 8000 }),
  );
  const out: Candidate[] = [];
  const re = /id="download_(pt(?:-[A-Za-z]+)?)"[^>]*?href="([^"]+)"/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(html))) {
    const code = m[1];
    if (!/^pt(-br|-pt)?$/i.test(code)) continue;
    const path = decodeEntities(m[2]);
    const url = path.startsWith("http") ? path : `${BASE}${path.startsWith("/") ? "" : "/"}${path}`;
    out.push({
      source: "SubtitleCat",
      lang: mapLang(code),
      release: row.name,
      url: encodeURI(decodeURI(url)),
      kind: "file",
      downloads: row.downloads,
    });
  }
  return out;
}

export async function searchSubtitleCat(meta: Meta, extra: Extra): Promise<Candidate[]> {
  const epTag =
    meta.type === "series" && meta.season != null && meta.episode != null
      ? `s${String(meta.season).padStart(2, "0")}e${String(meta.episode).padStart(2, "0")}`
      : "";
  const query = [cleanQuery(meta.title), epTag || meta.year || ""].filter(Boolean).join(" ");

  const html = await cached(`cat:search:${query}`, 1800_000, () =>
    fetchText(`${BASE}/index.php?search=${encodeURIComponent(query)}`, { timeout: 8000 }),
  );

  let rows = parseSearch(html).filter((r) => nameMatchesTitle(r.name, meta.title));
  if (meta.type === "series" && meta.season != null && meta.episode != null) {
    rows = rows.filter((r) => epMatch(r.name, meta.season!, meta.episode!));
  } else {
    rows = rows.filter((r) => yearOk(r.name, meta.year));
  }

  rows = rows
    .map((r) => ({ r, score: similarity(extra.filename, r.name) * 100 + Math.log10(1 + r.downloads) }))
    .sort((a, b) => b.score - a.score)
    .slice(0, 8)
    .map((x) => x.r);

  const pages = await Promise.allSettled(rows.map(parsePage));
  const seen = new Set<string>();
  const out: Candidate[] = [];
  for (const p of pages) {
    if (p.status !== "fulfilled") continue;
    for (const c of p.value) {
      if (seen.has(c.url)) continue;
      seen.add(c.url);
      out.push(c);
    }
  }
  return out;
}
