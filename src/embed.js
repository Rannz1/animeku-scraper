import axios from "axios";
import https from "https";

const insecureAgent = new https.Agent({ rejectUnauthorized: false });
const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36";

function decodeEntities(s) {
  return s.replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;/g, "'");
}

async function fetchHtml(url, referer = "https://otakudesu.show/") {
  const r = await axios.get(url, {
    httpsAgent: insecureAgent,
    timeout: 15000,
    headers: { "User-Agent": UA, Referer: referer },
    responseType: "text",
  });
  return r.data || "";
}

function extractDirect(html) {
  const cleaned = html
    .replace(/\\u003d/g, "=")
    .replace(/\\u0026/g, "&")
    .replace(/\\\//g, "/");
  const urls = new Set();
  for (const m of cleaned.matchAll(/<source[^>]+src=["']([^"']+)["']/gi)) urls.add(decodeEntities(m[1]));
  for (const m of cleaned.matchAll(/https?:\/\/[^"\'\s<>\[\],]+?\.(?:mp4|m3u8)[^"\'\s<>\[\],]*/gi)) urls.add(decodeEntities(m[0]));
  for (const m of cleaned.matchAll(/"file"\s*:\s*"([^"]+)"/gi)) urls.add(decodeEntities(m[1]));
  for (const m of cleaned.matchAll(/https?:\/\/rr\d+---sn-[^"\'\s<>\[\],]+googlevideo\.com\/videoplayback\?[^"\'\s<>\[\],]+/gi)) urls.add(decodeEntities(m[0]));
  return Array.from(urls).filter(u => /^https?:\/\//.test(u) && /\.(mp4|m3u8)|googlevideo\.com\/videoplayback|mime=video/i.test(u));
}

/** Fetch embed page. Kalau ada iframe blogger.com/video.g di dalamnya, ikuti dan ekstrak lagi. */
export async function resolveEmbed(url) {
  try {
    const html = await fetchHtml(url);
    let urls = extractDirect(html);
    if (urls.length) return urls;

    // cari iframe blogger/video.g atau player lain di halaman embed
    const iframes = [];
    for (const m of html.matchAll(/<iframe[^>]+src=["']([^"']+)["']/gi)) {
      iframes.push(decodeEntities(m[1]));
    }
    for (const ifr of iframes) {
      try {
        const inner = await fetchHtml(ifr, url);
        const innerUrls = extractDirect(inner);
        if (innerUrls.length) return innerUrls;
      } catch {}
    }
    return [];
  } catch (e) {
    console.error("[embed] resolve failed", url, e.message);
    return [];
  }
}
