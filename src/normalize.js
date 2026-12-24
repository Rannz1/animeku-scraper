export function normalizeAnime(a) {
  return {
    slug: a.slug,
    title: (a.title || "").trim(),
    thumb: a.thumb || null,
    synopsis: a.synopsis || null,
    episodes: Array.isArray(a.episodes) ? a.episodes : [],
    info: a.info || {},
    source: a.source || "unknown",
  };
}
export function normalizeEpisode(e) {
  return {
    slug: e.slug,
    title: (e.title || "").trim(),
    streams: (e.streams || []).map(s => ({ provider: s.provider || "mirror", url: s.url })),
    downloads: e.downloads || [],
    source: e.source || "unknown",
  };
}
