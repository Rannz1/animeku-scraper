import * as sources from "./sources/index.js";

export async function findEpisode(animeTitle, episodeNumber) {
  const results = await sources.search(animeTitle);
  if (!results?.length) return null;
  const hit = results[0];
  const detail = await sources.anime(hit.slug);
  const eps = detail?.episodes || [];
  const ep = eps.find(e => {
    const m = (e.eps || "").match(/Episode\s+(\d+)/i);
    return m && Number(m[1]) === Number(episodeNumber);
  }) || eps.find(e => new RegExp(`\\b${episodeNumber}\\b`).test(e.eps || ""));
  if (!ep) return null;
  return await sources.episode(ep.slug);
}
