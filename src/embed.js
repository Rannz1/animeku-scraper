import axios from "axios";
import https from "https";

const insecureAgent = new https.Agent({ rejectUnauthorized: false });
const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36";

function decodeEntities(s) {
  return s.replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;/g, "'");
}

/** Fetch halaman embed, ekstrak URL mp4/m3u8 dari tag <source> atau json player. */
export async function resolveEmbed(url) {
  try {
    const r = await axios.get(url, {
      httpsAgent: insecureAgent,
      timeout: 15000,
      headers: { "User-Agent": UA, Referer: "https://otakudesu.show/" },
      responseType: "text",
    });
    const html = r.data || "";
    const urls = new Set();

    for (const m of html.matchAll(/<source[^>]+src=["']([^"']+)["']/gi)) {
      urls.add(decodeEntities(m[1]));
    }
    for (const m of html.matchAll(/https?:\/\/[^"'\s<>]+?\.(?:mp4|m3u8)[^"'\s<>]*/gi)) {
      urls.add(decodeEntities(m[0]));
    }
    for (const m of html.matchAll(/"file"\s*:\s*"([^"]+)"/gi)) {
      urls.add(decodeEntities(m[1]));
    }
    if (html.includes("googlevideo.com")) {
      for (const m of html.matchAll(/https?:\/\/[^"'\s<>]*googlevideo\.com[^"'\s<>]*/gi)) {
        urls.add(decodeEntities(m[0]));
      }
    }

    return Array.from(urls).filter(u => /\.(mp4|m3u8)|googlevideo\.com/i.test(u));
  } catch (e) {
    console.error("[embed] resolve failed", url, e.message);
    return [];
  }
}
