import express from "express";
import cors from "cors";
import { cache } from "./cache.js";
import { limit } from "./rate-limit.js";
import { normalizeAnime, normalizeEpisode } from "./normalize.js";

async function inlineEmbedStreams(data) {
  if (!data || !Array.isArray(data.streams)) return data;
  const resolved = [];
  for (const s of data.streams) {
    if (/\.(mp4|m3u8)(\?|$)/i.test(s.url)) {
      resolved.push(s);
    } else if (/^https?:/i.test(s.url)) {
      const direct = await resolveEmbed(s.url);
      if (direct.length) {
        for (const u of direct) resolved.push({ provider: (s.provider || "mirror") + "-direct", url: u });
      }
    }
  }
  return { ...data, streams: resolved };
}
import * as sources from "./sources/index.js";
import { findEpisode } from "./lookup.js";
import { resolveEmbed } from "./embed.js";

const app = express();
app.use(cors());
app.use(express.json());
const API_KEY = process.env.SCRAPER_API_KEY || "";

function auth(req, res, next) {
  if (!API_KEY) return next();
  const key = req.headers["x-api-key"] || req.query.key;
  if (key !== API_KEY) return res.status(401).json({ error: "unauthorized" });
  next();
}

async function cached(key, fn) {
  const hit = cache.get(key);
  if (hit) return hit;
  const val = await limit(fn);
  cache.set(key, val);
  return val;
}

app.get("/health", (_, res) => res.json({ ok: true, sources: sources.SOURCE_NAMES }));

app.get("/api/home", auth, async (_, res) => {
  try { res.json(await cached("home", () => sources.home())); }
  catch (e) { res.status(502).json({ error: "upstream", detail: e.message }); }
});

app.get("/api/anime/:slug", auth, async (req, res) => {
  const { slug } = req.params;
  const { source } = req.query;
  try {
    const data = await cached(`anime:${source || "any"}:${slug}`, () => sources.anime(slug, source));
    res.json(normalizeAnime(data));
  } catch (e) {
    res.status(502).json({ error: "upstream", detail: e.message });
  }
});

app.get("/api/episode/:slug", auth, async (req, res) => {
  const { slug } = req.params;
  const { source } = req.query;
  try {
    const data = await cached(`ep:${source || "any"}:${slug}`, () => sources.episode(slug, source));
    res.json(await inlineEmbedStreams(normalizeEpisode(data)));
  } catch (e) {
    res.status(502).json({ error: "upstream", detail: e.message });
  }
});

app.get("/api/search", auth, async (req, res) => {
  const q = (req.query.q || "").toString().trim();
  if (!q) return res.status(400).json({ error: "q required" });
  try { res.json(await cached(`search:${q}`, () => sources.search(q))); }
  catch (e) { res.status(502).json({ error: "upstream", detail: e.message }); }
});

app.get("/api/resolve", auth, async (req, res) => {
  const raw = (req.query.titles || req.query.title || "").toString().trim();
  const titles = raw.split("|").map(s => s.trim()).filter(Boolean);
  const ep = Number(req.query.episode || 0);
  if (!titles.length || !ep) return res.status(400).json({ error: "titles+episode required" });
  try {
    const key = `resolve:${titles.join("|").toLowerCase()}:${ep}`;
    const data = await cached(key, () => findEpisode(titles, ep));
    if (!data) return res.status(404).json({ error: "not found" });
    res.json(await inlineEmbedStreams(normalizeEpisode(data)));
  } catch (e) {
    res.status(502).json({ error: "upstream", detail: e.message });
  }
});

import https from "https";

const streamingAgent = new https.Agent({ rejectUnauthorized: false });

app.get("/api/proxy", async (req, res) => {
  const target = (req.query.url || "").toString();
  if (!target) return res.status(400).json({ error: "url required" });
  try {
    const u = new URL(target);
    const headers = {
      "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36",
      "Referer": "https://otakudesu.show/",
      "Origin": "https://otakudesu.show",
    };
    if (req.headers.range) headers["Range"] = req.headers.range;
    const upstream = await fetch(u.toString(), { headers, redirect: "follow" });
    res.status(upstream.status);
    const ct = upstream.headers.get("content-type");
    if (ct) res.setHeader("Content-Type", ct);
    const cr = upstream.headers.get("content-range");
    if (cr) res.setHeader("Content-Range", cr);
    const cl = upstream.headers.get("content-length");
    if (cl) res.setHeader("Content-Length", cl);
    res.setHeader("Accept-Ranges", "bytes");
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader("Cache-Control", "no-store");
    const buf = Buffer.from(await upstream.arrayBuffer());
    res.end(buf);
  } catch (e) {
    res.status(502).json({ error: "proxy_failed", detail: e.message });
  }
});

const PORT = process.env.PORT || 4000;
app.listen(PORT, "0.0.0.0", () => console.log(`animeku-scraper on :${PORT}`));
