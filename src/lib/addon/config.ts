import type { Lang } from "./util";

export const SOURCE_IDS = ["cat", "os", "f2m", "dl"] as const;
export type SourceId = (typeof SOURCE_IDS)[number];

export interface Config {
  langs: Lang[];
  sources: SourceId[];
  subdlKey?: string;
}

export const SOURCE_LABELS: Record<SourceId, string> = {
  cat: "SubtitleCat",
  os: "OpenSubtitles",
  f2m: "Subf2m",
  dl: "Subdl",
};

/**
 * Config lives in the URL path, e.g.
 *   /langs=por,pob&sources=cat,os,f2m/manifest.json
 */
export function parseConfig(raw?: string): Config {
  let decoded = raw ?? "";
  try {
    decoded = decodeURIComponent(decoded);
  } catch {
    /* keep raw */
  }
  const p = new URLSearchParams(decoded);

  const langsRaw = (p.get("langs") ?? "por,pob").split(",").map((s) => s.trim().toLowerCase());
  // keep the order chosen by the user (first = preferred)
  const langs = [...new Set(langsRaw)].filter((l): l is Lang => l === "por" || l === "pob");

  const srcRaw = p.get("sources");
  const srcList = srcRaw ? srcRaw.split(",").map((s) => s.trim().toLowerCase()) : [...SOURCE_IDS];
  const sources = SOURCE_IDS.filter((s) => srcList.includes(s));

  const subdlKey = p.get("subdl") || process.env.SUBDL_API_KEY || undefined;

  return {
    langs: langs.length ? langs : ["por", "pob"],
    sources: sources.length ? sources : [...SOURCE_IDS],
    subdlKey,
  };
}

export function isConfigSegment(seg: string): boolean {
  return /langs=|sources=|subdl=/.test(seg) || /langs%3D|sources%3D|subdl%3D/i.test(seg);
}
