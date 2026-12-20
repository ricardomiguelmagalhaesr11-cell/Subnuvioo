"use client";

import { useEffect, useMemo, useState } from "react";

const SOURCES = [
  { id: "cat", name: "SubtitleCat", desc: "Muitas legendas (incl. traduções automáticas)" },
  { id: "os", name: "OpenSubtitles", desc: "Maior base de dados, legendas verificadas" },
  { id: "f2m", name: "Subf2m", desc: "Packs de temporada, boas legendas PT-BR" },
  { id: "dl", name: "Subdl", desc: "Precisa de chave API gratuita (opcional)" },
] as const;

type LangPref = "both" | "por" | "pob" | "bothbr";

export default function Installer() {
  const [origin, setOrigin] = useState("");
  const [lang, setLang] = useState<LangPref>("both");
  const [sources, setSources] = useState<string[]>(["cat", "os", "f2m", "dl"]);
  const [subdl, setSubdl] = useState("");
  const [copied, setCopied] = useState(false);

  useEffect(() => setOrigin(window.location.origin), []);

  const manifestUrl = useMemo(() => {
    if (!origin) return "";
    const langs = { both: "por,pob", bothbr: "pob,por", por: "por", pob: "pob" }[lang];
    const params = new URLSearchParams();
    params.set("langs", langs);
    params.set("sources", sources.join(","));
    if (subdl.trim()) params.set("subdl", subdl.trim());
    // keep "," and ":" readable inside the path
    const seg = encodeURIComponent(params.toString());
    return `${origin}/${seg}/manifest.json`;
  }, [origin, lang, sources, subdl]);

  const stremioUrl = manifestUrl.replace(/^https?:\/\//, "stremio://");

  const toggle = (id: string) =>
    setSources((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(manifestUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      window.prompt("Copia o URL:", manifestUrl);
    }
  };

  return (
    <div className="space-y-6">
      <section className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-200">
        <h2 className="text-lg font-semibold">1. Idioma</h2>
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          {(
            [
              ["both", "🇵🇹 PT-PT primeiro, depois 🇧🇷 PT-BR"],
              ["bothbr", "🇧🇷 PT-BR primeiro, depois 🇵🇹 PT-PT"],
              ["por", "🇵🇹 Só português de Portugal"],
              ["pob", "🇧🇷 Só português do Brasil"],
            ] as [LangPref, string][]
          ).map(([v, label]) => (
            <label
              key={v}
              className={`cursor-pointer rounded-xl border px-4 py-3 text-sm ${
                lang === v ? "border-indigo-500 bg-indigo-50" : "border-slate-200 hover:bg-slate-50"
              }`}
            >
              <input
                type="radio"
                name="lang"
                className="mr-2"
                checked={lang === v}
                onChange={() => setLang(v)}
              />
              {label}
            </label>
          ))}
        </div>
      </section>

      <section className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-200">
        <h2 className="text-lg font-semibold">2. Fontes</h2>
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          {SOURCES.map((s) => (
            <label
              key={s.id}
              className={`cursor-pointer rounded-xl border px-4 py-3 text-sm ${
                sources.includes(s.id) ? "border-indigo-500 bg-indigo-50" : "border-slate-200 hover:bg-slate-50"
              }`}
            >
              <input
                type="checkbox"
                className="mr-2"
                checked={sources.includes(s.id)}
                onChange={() => toggle(s.id)}
              />
              <span className="font-medium">{s.name}</span>
              <span className="block pl-6 text-xs text-slate-500">{s.desc}</span>
            </label>
          ))}
        </div>
        {sources.includes("dl") && (
          <div className="mt-4">
            <label className="text-sm font-medium" htmlFor="subdl">
              Chave API do Subdl (opcional)
            </label>
            <input
              id="subdl"
              value={subdl}
              onChange={(e) => setSubdl(e.target.value)}
              placeholder="Cola aqui a tua chave de subdl.com/panel/api"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
        )}
      </section>

      <section className="rounded-2xl bg-slate-900 p-6 text-white shadow-sm">
        <h2 className="text-lg font-semibold">3. Instalar</h2>
        <p className="mt-1 text-sm text-slate-300">
          No <b>Nuvio</b>: Definições → Addons → colar o URL abaixo. No <b>Stremio</b>: usa o botão.
        </p>
        <div className="mt-4 break-all rounded-lg bg-slate-800 p-3 font-mono text-xs text-emerald-300">
          {manifestUrl || "A gerar…"}
        </div>
        <div className="mt-4 flex flex-wrap gap-3">
          <button
            onClick={copy}
            disabled={!manifestUrl || sources.length === 0}
            className="rounded-lg bg-indigo-500 px-4 py-2 text-sm font-semibold hover:bg-indigo-400 disabled:opacity-40"
          >
            {copied ? "Copiado ✓" : "Copiar URL (Nuvio)"}
          </button>
          <a
            href={stremioUrl}
            className={`rounded-lg bg-violet-600 px-4 py-2 text-sm font-semibold hover:bg-violet-500 ${
              !manifestUrl || sources.length === 0 ? "pointer-events-none opacity-40" : ""
            }`}
          >
            Instalar no Stremio
          </a>
        </div>
      </section>
    </div>
  );
}
