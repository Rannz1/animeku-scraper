import https from "https";
import axios from "axios";
import * as cheerio from "cheerio";

const BASE = "https://otakudesu.show";
const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36";

const insecureAgent = new https.Agent({ rejectUnauthorized: false });
const client = axios.create({
  httpsAgent: insecureAgent,
  baseURL: BASE,
  timeout: 15000,
  headers: { "User-Agent": UA, "Accept-Language": "id-ID,id;q=0.9,en;q=0.8" },
});

function abs(url) {
  if (!url) return null;
  if (url.startsWith("http")) return url;
  return BASE + (url.startsWith("/") ? url : "/" + url);
}

function dedupe(arr) {
  const seen = new Set();
  return arr.filter(x => { if (seen.has(x.slug)) return false; seen.add(x.slug); return true; });
}
function dedupeStream(arr) {
  const seen = new Set();
  return arr.filter(x => { if (seen.has(x.url)) return false; seen.add(x.url); return true; });
}

export async function getHome() {
  const { data } = await client.get("/");
  const $ = cheerio.load(data);
  const ongoing = [];
  $(".detpost").each((_, el) => {
    const $el = $(el);
    const a = $el.find("a").first();
    const href = a.attr("href") || "";
    const slug = href.split("/").filter(Boolean).pop();
    if (!slug) return;
    const img = $el.find("img").first();
    const title = (img.attr("alt") || a.attr("title") || $el.find(".newnime").text() || "").trim();
    ongoing.push({
      slug,
      title,
      thumb: img.attr("src") || null,
      ep: ($el.find(".epz").text() || "").replace(/\s+/g, " ").trim(),
      date: ($el.find(".newnime").text() || "").trim(),
      source: "otakudesu",
    });
  });
  return { ongoing: dedupe(ongoing), source: "otakudesu" };
}

export async function getAnime(slug) {
  const { data } = await client.get(`/anime/${slug}/`);
  const $ = cheerio.load(data);
  const title = $(".jdlrx h1, h1.posttl, .entry-title").first().text().trim() || slug;
  const thumb = $(".fotoanime img, .thumb img").attr("src") || null;
  const synopsis = $(".sinopc").text().trim();
  const info = {};
  $(".infozingle p").each((_, el) => {
    const txt = $(el).text();
    const [k, ...v] = txt.split(":");
    if (k) info[k.trim()] = v.join(":").trim();
  });
  const episodes = [];
  $(".episodelist ul li, .episodelist li").each((_, el) => {
    const a = $(el).find("a");
    const href = a.attr("href") || "";
    const eps = a.text().trim();
    const m = href.match(/\/episode\/([^/]+)/);
    if (m) episodes.push({ slug: m[1], eps, date: $(el).find(".zeebr").text().trim() });
  });
  return { slug, title, thumb, synopsis, info, episodes, source: "otakudesu" };
}

export async function getEpisode(slug) {
  const { data } = await client.get(`/episode/${slug}/`);
  const $ = cheerio.load(data);
  const title = $(".posttl, .entry-title").first().text().trim() || slug;
  const streams = [];
  $(".mirrorstream ul li a, .embed a, .player-embed iframe, iframe#pembed, iframe.embed-stream, iframe[src*=\"desustream\"], iframe[src*=\"blogger.com/video.g\"]").each((_, el) => {
    const $el = $(el);
    const href = $el.attr("href") || $el.attr("src");
    if (!href) return;
    streams.push({ provider: $el.text().trim() || "mirror", url: abs(href) });
  });
  const downloads = [];
  $(".download ul li").each((_, el) => {
    const $el = $(el);
    $el.find("a").each((_, a) => {
      downloads.push({
        label: $el.find("strong").text().trim(),
        quality: $el.contents().first().text().trim(),
        url: $(a).attr("href"),
      });
    });
  });
  return { slug, title, streams: dedupeStream(streams), downloads, source: "otakudesu" };
}

export async function search(q) {
  const { data } = await client.get(`/?s=${encodeURIComponent(q)}&post_type=anime`);
  const $ = cheerio.load(data);
  const results = [];
  $(".chivsrc li").each((_, el) => {
    const a = $(el).find("h2 a");
    const href = a.attr("href") || "";
    const slug = href.split("/").filter(Boolean).pop();
    if (slug) results.push({ title: a.text().trim(), slug, thumb: $(el).find("img").attr("src"), source: "otakudesu" });
  });
  return results;
}
