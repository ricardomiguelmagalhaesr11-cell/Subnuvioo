const headers = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, HEAD, OPTIONS',
  'Access-Control-Allow-Headers': '*',
};

export function preflight() {
  return new Response(null, { status: 204, headers });
}

export function manifest(both: boolean) {
  return Response.json({
    id: both ? 'pt.subora.both' : 'pt.subora.pt',
    version: '1.0.0',
    name: both ? 'Subora PT + BR' : 'Subora PT-PT',
    description: `Legendas do OpenSubtitles em português de Portugal${both ? ' e do Brasil' : ''}.`,
    resources: ['subtitles'],
    types: ['movie', 'series'],
    idPrefixes: ['tt'],
    catalogs: [],
  }, { headers });
}

type Track = {
  id: string; lang: string; url: string;
  subtitleFileName?: string; movieReleaseName?: string;
};

type Context = { params: Promise<{ parts: string[] }> };

export function subtitles(both: boolean) {
  return async function GET(_: Request, context: Context) {
    const { parts } = await context.params;
    const [type, segment] = parts;
    const id = segment?.replace(/\.json$/, '');
    const valid = type === 'movie' ? /^tt\d{7,10}$/.test(id) :
      type === 'series' && /^tt\d{7,10}:\d{1,3}:\d{1,4}$/.test(id);
    if (!valid || parts.length > 3 || !parts.at(-1)?.endsWith('.json')) {
      return Response.json({ subtitles: [] }, { headers });
    }
    try {
      const response = await fetch(`https://opensubtitles-v3.strem.io/subtitles/${type}/${id}.json`, {
        signal: AbortSignal.timeout(8000), next: { revalidate: 300 },
      });
      if (response.status === 404) return Response.json({ subtitles: [] }, { headers });
      if (!response.ok) throw new Error('OpenSubtitles unavailable');
      const data: { subtitles: Track[] } = await response.json();
      const tracks = data.subtitles
        .filter(t => (t.lang === 'por' || (both && t.lang === 'pob')) && /^https:\/\//i.test(t.url))
        .map(t => ({
          id: `subora-${t.lang}-${t.id}`, lang: t.lang, url: t.url,
          source: 'OpenSubtitles',
          label: `${t.lang === 'por' ? 'PT-PT' : 'PT-BR'} · ${t.subtitleFileName || t.movieReleaseName || t.id}`,
        }))
        .sort((a,b) => Number(b.lang === 'por') - Number(a.lang === 'por'));
      return Response.json({ subtitles: tracks }, { headers });
    } catch {
      return Response.json({ subtitles: [], unavailable: ['OpenSubtitles'] }, {
        headers: { ...headers, 'Cache-Control': 'no-store' },
      });
    }
  };
}
