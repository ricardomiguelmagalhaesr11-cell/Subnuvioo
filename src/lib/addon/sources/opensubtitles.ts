import { fetchText, type Candidate, type Extra, type Lang, type Meta } from "../util";

interface OsSub {
  id?: string;
  url?: string;
  lang?: string;
  subtitleFileName?: string;
  movieReleaseName?: string;
  releaseGroup?: string;
}

/** Official OpenSubtitles Stremio add-on (public). We only keep Portuguese results. */
export async function searchOpenSubtitles(meta: Meta, extra: Extra): Promise<Candidate[]> {
  const id =
    meta.type === "series" && meta.season != null && meta.episode != null
      ? `${meta.imdb}:${meta.season}:${meta.episode}`
      : meta.imdb;

  const params = new URLSearchParams();
  if (extra.filename) params.set("filename", extra.filename);
  if (extra.videoHash) params.set("videoHash", extra.videoHash);
  if (extra.videoSize) params.set("videoSize", extra.videoSize);
  const extraPath = params.toString() ? `/${params.toString()}` : "";

  const url = `https://opensubtitles-v3.strem.io/subtitles/${meta.type}/${id}${extraPath}.json`;
  const txt = await fetchText(url, { timeout: 8000 });
  const subs: OsSub[] = JSON.parse(txt)?.subtitles ?? [];

  const out: Candidate[] = [];
  for (const s of subs) {
    if (!s.url || (s.lang !== "por" && s.lang !== "pob")) continue;
    out.push({
      source: "OpenSubtitles",
      lang: s.lang as Lang,
      release: s.movieReleaseName || s.subtitleFileName || "OpenSubtitles",
      url: s.url,
      kind: "direct",
      bonus: 3,
    });
  }
  return out;
}
