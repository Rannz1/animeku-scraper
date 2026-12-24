import * as otakudesu from "./otakudesu.js";
import * as samehadaku from "./samehadaku.js";

const SOURCES = { otakudesu, samehadaku };
export const SOURCE_NAMES = Object.keys(SOURCES);

export async function home() {
  const errors = [];
  for (const name of ["otakudesu", "samehadaku"]) {
    try {
      const res = await SOURCES[name].getHome();
      if (res.ongoing?.length) return res;
    } catch (e) { errors.push(`${name}: ${e.message}`); }
  }
  throw new Error(`all sources failed: ${errors.join("; ")}`);
}
export async function anime(slug, sourceName) {
  const order = sourceName && SOURCES[sourceName] ? [sourceName, ...SOURCE_NAMES.filter(s => s !== sourceName)] : SOURCE_NAMES;
  const errors = [];
  for (const name of order) {
    try { return await SOURCES[name].getAnime(slug); } catch (e) { errors.push(`${name}: ${e.message}`); }
  }
  throw new Error(`all sources failed: ${errors.join("; ")}`);
}
export async function episode(slug, sourceName) {
  const order = sourceName && SOURCES[sourceName] ? [sourceName, ...SOURCE_NAMES.filter(s => s !== sourceName)] : SOURCE_NAMES;
  const errors = [];
  for (const name of order) {
    try { return await SOURCES[name].getEpisode(slug); } catch (e) { errors.push(`${name}: ${e.message}`); }
  }
  throw new Error(`all sources failed: ${errors.join("; ")}`);
}
export async function search(q) {
  const errors = [];
  for (const name of SOURCE_NAMES) {
    try { const res = await SOURCES[name].search(q); if (res?.length) return res; } catch (e) { errors.push(`${name}: ${e.message}`); }
  }
  return [];
}
