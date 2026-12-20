import type { Config } from "./config";

export function buildManifest(config: Config, configured: boolean) {
  const label =
    config.langs.length === 2 ? "PT + PT-BR" : config.langs[0] === "pob" ? "PT-BR" : "PT-PT";
  return {
    id: configured ? "community.legendas.pt.multi.custom" : "community.legendas.pt.multi",
    version: "1.0.0",
    name: `Legendas PT (${label})`,
    description:
      "Legendas em português (PT-PT e PT-BR) de várias fontes: SubtitleCat, OpenSubtitles, Subf2m e Subdl. Ordenadas pela semelhança com o ficheiro que estás a ver.",
    logo: undefined,
    resources: ["subtitles"],
    types: ["movie", "series"],
    idPrefixes: ["tt"],
    catalogs: [],
    behaviorHints: { configurable: true, configurationRequired: false },
  };
}
