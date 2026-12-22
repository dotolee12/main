/**
 * GILOA Naver News API proxy
 * Deploy with Cloudflare Workers. Store NAVER_CLIENT_ID and NAVER_CLIENT_SECRET
 * as Worker secrets; never place them in frontend code or Git.
 */
const ALLOWED_ORIGINS = new Set([
  "https://giloa.kr",
  "https://www.giloa.kr",
  "https://dotolee12.github.io"
]);
const TOPICS = [
  { key: "사회", query: "사회" },
  { key: "경제", query: "경제" },
  { key: "문화", query: "문화" },
  { key: "스포츠", query: "스포츠" },
  { key: "세계", query: "세계" },
  { key: "IT", query: "IT" },
  { key: "연예", query: "연예" }
];
const CACHE_TTL = 20 * 60;

function corsHeaders(origin) {
  const allowed = ALLOWED_ORIGINS.has(origin) ? origin : "https://giloa.kr";
  return {
    "Access-Control-Allow-Origin": allowed,
    "Access-Control-Allow-Methods": "GET, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Vary": "Origin"
  };
}
function json(data, status, origin, extra = {}) {
  return new Response(JSON.stringify(data), {
    status: status || 200,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "public, max-age=60",
      ...corsHeaders(origin),
      ...extra
    }
  });
}
function clean(value) {
  return String(value || "").replace(/<[^>]*>/g, "").replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'").replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<").replace(/&gt;/g, ">").trim();
}
async function fetchTopic(topic, env) {
  const url = new URL("https://naverapihub.apigw.ntruss.com/search/v1/news");
  url.searchParams.set("query", topic.query);
  url.searchParams.set("display", "10");
  url.searchParams.set("sort", "date");
  url.searchParams.set("format", "json");
  const response = await fetch(url.toString(), {
    headers: {
      "X-NCP-APIGW-API-KEY-ID": env.NAVER_CLIENT_ID,
      "X-NCP-APIGW-API-KEY": env.NAVER_CLIENT_SECRET
    }
  });
  if (!response.ok) throw new Error("NAVER_API_" + response.status);
  const data = await response.json();
  return (data.items || []).map(item => ({
    title: clean(item.title),
    link: item.originallink || item.link,
    category: topic.key,
    pubDate: item.pubDate || ""
  })).filter(item => item.title && /^https?:\/\//i.test(item.link || ""));
}
export default {
  async fetch(request, env, ctx) {
    const origin = request.headers.get("Origin") || "";
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: corsHeaders(origin) });
    }
    const url = new URL(request.url);
    if (url.pathname !== "/api/news") return json({ error: "NOT_FOUND" }, 404, origin);
    if (request.method !== "GET") return json({ error: "METHOD_NOT_ALLOWED" }, 405, origin);
    if (!env.NAVER_CLIENT_ID || !env.NAVER_CLIENT_SECRET) {
      return json({ error: "NEWS_API_NOT_CONFIGURED" }, 503, origin);
    }
    const cacheKey = new Request(new URL("/api/news", url.origin).toString(), { method: "GET" });
    const cache = caches.default;
    const cached = await cache.match(cacheKey);
    if (cached) {
      const headers = new Headers(cached.headers);
      Object.entries(corsHeaders(origin)).forEach(([k, v]) => headers.set(k, v));
      headers.set("X-GILOA-CACHE", "HIT");
      return new Response(cached.body, { status: cached.status, headers });
    }
    try {
      const groups = await Promise.all(TOPICS.map(topic => fetchTopic(topic, env)));
      const seen = new Set();
      const items = groups.flat().filter(item => {
        const key = item.title.replace(/\s+/g, "").toLowerCase();
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      }).sort((a, b) => Date.parse(b.pubDate) - Date.parse(a.pubDate)).slice(0, 60);
      const body = JSON.stringify({ items, updatedAt: new Date().toISOString() });
      const headers = new Headers({
        "Content-Type": "application/json; charset=utf-8",
        "Cache-Control": "public, max-age=60",
        "Access-Control-Allow-Origin": ALLOWED_ORIGINS.has(origin) ? origin : "https://giloa.kr",
        "Vary": "Origin"
      });
      const response = new Response(body, { headers });
      const cacheResponse = new Response(body, { headers: new Headers(headers) });
      cacheResponse.headers.set("Cache-Control", "public, max-age=" + CACHE_TTL);
      ctx.waitUntil(cache.put(cacheKey, cacheResponse));
      return response;
    } catch (error) {
      return json({ error: "NEWS_FETCH_FAILED", message: String(error.message || error) }, 502, origin);
    }
  }
};
