import axios from "axios";
import * as cheerio from "cheerio";
import https from "https";

const BASE = "https://samehadaku.li";
const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36";
const insecureAgent = new https.Agent({ rejectUnauthorized: false });

const client = axios.create({
  baseURL: BASE,
  timeout: 15000,
  httpsAgent: insecureAgent,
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
  $(".bsx").each((_, el) => {
    const $el = $(el);
    const a = $el.find("a").first();
    const href = a.attr("href") || "";
    const slug = href.split("/").filter(Boolean).pop();
    if (!slug) return;
    const title = ($el.find(".tt h2").first().text() || $el.find("h2").first().text() || $el.find(".tt").first().text()).replace(/\s+/g, " ").trim();
    const thumb = $el.find("img").first().attr("src") || null;
    const ep = $el.find(".epx").first().text().trim();
    ongoing.push({ slug, title, thumb, ep, source: "samehadaku" });
  });
  return { ongoing: dedupe(ongoing), source: "samehadaku" };
}

export async function getAnime(slug) {
  const { data } = await client.get(`/anime/${slug}/`);
  const $ = cheerio.load(data);
  const title = $(".entry-title, h1").first().text().trim() || slug;
  const thumb = $(".thumb img, .infoanime img, .ts-post-image").first().attr("src") || null;
  const synopsis = $(".entry-content-single, .desc, .entry-content").first().text().trim();
  const info = {};
  $(".infox .infodetail p, .infoanime p, .spe span").each((_, el) => {
    const txt = $(el).text();
    const [k, ...v] = txt.split(":");
    if (k && v.length) info[k.trim()] = v.join(":").trim();
  });
  const episodes = [];
  $(".lstepsiode ul li, .eps ul li, .episodelist li").each((_, el) => {
    const a = $(el).find("a");
    const href = a.attr("href") || "";
    const eps = a.text().trim();
    const m = href.match(/\/episode\/([^/]+)/) || href.match(/\/([^/]+)\/?$/);
    if (m) episodes.push({ slug: m[1], eps, date: $(el).find(".zeebr, span, .date").text().trim() });
  });
  return { slug, title, thumb, synopsis, info, episodes, source: "samehadaku" };
}

export async function getEpisode(slug) {
  const { data } = await client.get(`/episode/${slug}/`);
  const $ = cheerio.load(data);
  const title = $(".entry-title, h1").first().text().trim() || slug;
  const streams = [];
  $(".mirrorstream ul li a, .eplister a, iframe").each((_, el) => {
    const $el = $(el);
    const href = $el.attr("href") || $el.attr("src");
    if (!href) return;
    streams.push({ provider: $el.text().trim() || "mirror", url: abs(href) });
  });
  const downloads = [];
  $(".download ul li, .download-eps ul li").each((_, el) => {
    const $el = $(el);
    $el.find("a").each((_, a) => {
      downloads.push({
        label: $el.find("strong").text().trim(),
        quality: $el.contents().first().text().trim(),
        url: $(a).attr("href"),
      });
    });
  });
  return { slug, title, streams: dedupeStream(streams), downloads, source: "samehadaku" };
}

export async function search(q) {
  const { data } = await client.get(`/?s=${encodeURIComponent(q)}`);
  const $ = cheerio.load(data);
  const results = [];
  $(".bsx").each((_, el) => {
    const $el = $(el);
    const a = $el.find("a").first();
    const href = a.attr("href") || "";
    const slug = href.split("/").filter(Boolean).pop();
    if (!slug) return;
    const title = ($el.find(".tt h2").first().text() || $el.find("h2").first().text() || $el.find(".tt").first().text()).replace(/\s+/g, " ").trim();
    const thumb = $el.find("img").first().attr("src") || null;
    results.push({ title, slug, thumb, source: "samehadaku" });
  });
  return results;
}
