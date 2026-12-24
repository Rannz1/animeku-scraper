import * as sources from "./sources/index.js";

const BAD_SLUG = /pembatas|batch|movie|ova|special|ost|trailer/i;

export async function findEpisode(animeTitle, episodeNumber) {
  const candidates = Array.isArray(animeTitle) ? animeTitle : [animeTitle];
  const seen = new Set();
  for (const raw of candidates) {
    const title = (raw || "").trim();
    if (!title || seen.has(title.toLowerCase())) continue;
    seen.add(title.toLowerCase());
    try {
      const results = await sources.search(title);
      if (!results?.length) continue;
      // skip hasil yang jelas bukan seri episode
      const hits = results.filter(r => !BAD_SLUG.test(r.slug || "")).slice(0, 5);
      for (const hit of hits) {
        let detail;
        try { detail = await sources.anime(hit.slug); } catch { continue; }
        const eps = detail?.episodes || [];
        const ep = eps.find(e => {
          const m = (e.eps || "").match(/Episode\s+(\d+)/i);
          return m && Number(m[1]) === Number(episodeNumber);
        }) || eps.find(e => new RegExp(`Episode\\s*0*${episodeNumber}\\b`, "i").test(e.eps || ""));
        if (!ep) continue;
        try {
          const data = await sources.episode(ep.slug);
          if (data?.streams?.length) return data;
        } catch {}
      }
    } catch {}
  }
  return null;
}
