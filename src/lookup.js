import * as sources from "./sources/index.js";

const BAD_SLUG = /pembatas|batch|movie|ova|special|ost|trailer/i;

function episodeMatches(epTitle, targetNumber) {
  const t = (epTitle || "").toLowerCase();
  const m = t.match(/episode\s*0*(\d+)/i);
  if (m) return Number(m[1]) === Number(targetNumber);
  return new RegExp(`\\b0*${targetNumber}\\b`).test(t);
}

function detectSeason(title) {
  const t = (title || "").toLowerCase();
  const m1 = t.match(/season\s+(\d+)/);
  if (m1) return Number(m1[1]);
  const m2 = t.match(/\b(\d+)(?:st|nd|rd|th)\s+season\b/);
  if (m2) return Number(m2[1]);
  const m3 = t.match(/\bs(\d+)\b/);
  if (m3) return Number(m3[1]);
  return 1;
}

function seasonFromOtakuTitle(title) {
  const t = (title || "").toLowerCase();
  const m1 = t.match(/season\s+(\d+)/);
  if (m1) return Number(m1[1]);
  const m2 = t.match(/\b(\d+)(?:st|nd|rd|th)\s+season\b/);
  if (m2) return Number(m2[1]);
  return 1;
}

function deriveCandidates(raw) {
  const out = new Set();
  const t = (raw || "").trim();
  if (!t) return out;
  out.add(t);
  out.add(t.replace(/\s*:\s*.*$/, ""));
  out.add(t.replace(/\s+Season\s+\d+.*$/i, ""));
  const words = t.split(/\s+/).filter(Boolean);
  if (words.length >= 2) out.add(words.slice(0, 2).join(" "));
  if (words.length >= 3) out.add(words.slice(0, 3).join(" "));
  return out;
}

export async function findEpisode(animeTitle, episodeNumber) {
  const raw = Array.isArray(animeTitle) ? animeTitle : [animeTitle];
  const wantedSeason = detectSeason(raw[0] || "");

  const candidates = [];
  const seen = new Set();
  for (const r of raw) {
    for (const c of deriveCandidates(r)) {
      const k = c.toLowerCase();
      if (!seen.has(k)) { seen.add(k); candidates.push(c); }
    }
  }

  for (const title of candidates) {
    try {
      const results = await sources.search(title);
      if (!results?.length) continue;
      const hits = results.filter(r => !BAD_SLUG.test(r.slug || "")).slice(0, 10);
      const ranked = hits
        .map(h => ({ h, s: seasonFromOtakuTitle(h.title) }))
        .sort((a, b) => (a.s === wantedSeason ? 0 : 1) - (b.s === wantedSeason ? 0 : 1))
        .map(x => x.h);

      for (const hit of ranked) {
        let detail;
        try { detail = await sources.anime(hit.slug); } catch { continue; }
        const detailSeason = seasonFromOtakuTitle(detail.title);
        if (wantedSeason > 1 && detailSeason !== wantedSeason && seasonFromOtakuTitle(hit.title) !== wantedSeason) continue;
        const eps = detail?.episodes || [];
        const ep = eps.find(e => episodeMatches(e.eps, episodeNumber));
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
