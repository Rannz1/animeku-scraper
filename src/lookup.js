import * as sources from "./sources/index.js";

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
      for (const hit of results.slice(0, 2)) {
        const detail = await sources.anime(hit.slug);
        const eps = detail?.episodes || [];
        const ep = eps.find(e => {
          const m = (e.eps || "").match(/Episode\s+(\d+)/i);
          return m && Number(m[1]) === Number(episodeNumber);
        }) || eps.find(e => new RegExp(`\\b${episodeNumber}\\b`).test(e.eps || ""));
        if (ep) return await sources.episode(ep.slug);
      }
    } catch {}
  }
  return null;
}
