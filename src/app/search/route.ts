type Title = { id: string; name: string; poster?: string; releaseInfo?: string };

export async function GET(request: Request) {
  const q = new URL(request.url).searchParams.get('q')?.trim();
  if (!q || q.length > 150) return Response.json([], {status: 400});
  const imdb = /^tt\d{7,10}$/i.test(q);
  const results = await Promise.allSettled(['movie', 'series'].map(async type => {
    const path = imdb ? `meta/${type}/${q.toLowerCase()}` : `catalog/${type}/top/search=${encodeURIComponent(q)}`;
    const response = await fetch(`https://v3-cinemeta.strem.io/${path}.json`, {signal: AbortSignal.timeout(7500)});
    if (response.status === 404) return [];
    if (!response.ok) throw new Error('Catalog unavailable');
    const data = await response.json();
    const titles: Title[] = imdb ? [data.meta] : data.metas;
    return titles.filter(t => t?.name && /^tt\d+$/.test(t.id)).map(({id, name, poster, releaseInfo}) => ({
      id, name, type, releaseInfo: String(releaseInfo ?? ''), poster: poster || `https://images.metahub.space/poster/medium/${id}/img`
    }));
  }));
  const titles = results.flatMap(r => r.status === 'fulfilled' ? r.value : []);
  titles.sort((a,b) => Number(b.name.toLowerCase() === q.toLowerCase()) - Number(a.name.toLowerCase() === q.toLowerCase()));
  return Response.json(titles, {status: !titles.length && results.some(r => r.status === 'rejected') ? 502 : 200});
}
