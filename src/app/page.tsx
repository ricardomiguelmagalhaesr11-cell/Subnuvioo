import Installer from "./installer";

export default function Home() {
  return (
    <main className="mx-auto max-w-3xl px-4 py-10">
      <header className="mb-8">
        <p className="text-sm font-medium text-indigo-600">Addon para Stremio e Nuvio</p>
        <h1 className="mt-1 text-3xl font-bold tracking-tight">Legendas PT Multi-fontes</h1>
        <p className="mt-3 text-slate-600">
          Procura legendas em português (PT-PT e PT-BR) em várias fontes ao mesmo tempo — SubtitleCat,
          OpenSubtitles, Subf2m e Subdl — e ordena-as pela semelhança com o ficheiro que estás a ver.
          Os ZIPs são extraídos e o encoding é corrigido automaticamente (acentos sempre bem).
        </p>
      </header>

      <Installer />

      <footer className="mt-10 text-xs text-slate-500">
        <p>
          Endpoints: <code>/manifest.json</code> · <code>/subtitles/series/tt33043892:2:8.json</code>
        </p>
      </footer>
    </main>
  );
}
