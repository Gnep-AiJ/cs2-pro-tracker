/** Cloudflare Worker entry point for the vinext-starter template. */
import "./faceit-fetch";
import { handleImageOptimization, DEFAULT_DEVICE_SIZES, DEFAULT_IMAGE_SIZES } from "vinext/server/image-optimization";
import handler from "vinext/server/app-router-entry";
import { translateNews, type AiBinding } from "./translate-news";
import { generateRankingInsights } from "./ranking-insights";
import { explainPlayerResponse } from "./player-analysis";
import type { LabFeed } from '../app/lib/pro-lab';
import { enrichPlayerResponse, enrichAnalysisResponse } from './profile-data';

interface Env {
  ASSETS: Fetcher;
  DB: D1Database;
  PRO_DATA?: R2Bucket;
  AI?: AiBinding;
  RELEASE_VERSION?: string;
  IMAGES: {
    input(stream: ReadableStream): {
      transform(options: Record<string, unknown>): {
        output(options: { format: string; quality: number }): Promise<{ response(): Response }>;
      };
    };
  };
}

interface ExecutionContext {
  waitUntil(promise: Promise<unknown>): void;
  passThroughOnException(): void;
}

// Image security config. SVG sources with .svg extension auto-skip the
// optimization endpoint on the client side (served directly, no proxy).
// To route SVGs through the optimizer (with security headers), set
// dangerouslyAllowSVG: true in next.config.js and uncomment below:
// const imageConfig: ImageConfig = { dangerouslyAllowSVG: true };

const worker = {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(request.url);
    if(url.pathname==='/api/faceit/lab' && request.method==='GET' && env.PRO_DATA) {
      try {
        const object=await env.PRO_DATA.get('public/v1.json');
        if(object) {
          const feed=await object.json<LabFeed>();
          if(feed.version===1&&Array.isArray(feed.players)&&Array.isArray(feed.pairs))return Response.json({...feed,storage:'persistent',stale:Date.now()-Date.parse(feed.observedAt)>12*3600000},{headers:{'Cache-Control':'public, max-age=60, s-maxage=300'}});
        }
      }catch{ /* Preserve the dated observation if storage is temporarily unavailable. */ }
    }

    if (url.pathname === "/_vinext/image") {
      const allowedWidths = [...DEFAULT_DEVICE_SIZES, ...DEFAULT_IMAGE_SIZES];
      return handleImageOptimization(request, {
        fetchAsset: (path) => env.ASSETS.fetch(new Request(new URL(path, request.url))),
        transformImage: async (body, { width, format, quality }) => {
          const result = await env.IMAGES.input(body).transform(width > 0 ? { width } : {}).output({ format, quality });
          return result.response();
        },
      }, allowedWidths);
    }

    if (request.method === "POST" && url.pathname === "/api/rankings/insights") {
      const sharedCache = typeof caches === "undefined" ? undefined : caches.default;
      return generateRankingInsights(request, env.AI, ctx, sharedCache);
    }
    if(request.method==='POST' && url.pathname==='/api/analysis') {
      return explainPlayerResponse(await enrichAnalysisResponse(await handler.fetch(request,env,ctx),env.PRO_DATA),env.AI);
    }

    if (request.method === 'GET' && /^\/api\/players\/[^/]+$/.test(url.pathname)) {
      return enrichPlayerResponse(await handler.fetch(request, env, ctx), env.PRO_DATA);
    }

    const shellRoutes = new Set(["/", "/faceit", "/rankings", "/news", "/community", "/matches"]);
    // Only released shells have a stable asset identity. Caching development
    // HTML can pair stale server markup with freshly hot-reloaded components.
    const cacheableShell = !!env.RELEASE_VERSION && env.RELEASE_VERSION !== "development"
      && request.method === "GET"
      && shellRoutes.has(url.pathname)
      && (request.headers.get("accept") || "").includes("text/html");
    const shellCache = typeof caches === "undefined" ? null : caches.default;
    if (cacheableShell && shellCache) {
      // Render in the visitor's language on the server: ?lang wins, otherwise Accept-Language.
      // Shells are cached per language so the first paint never flips from English to Chinese.
      const lang = pageLanguageFor(url, request);
      const renderUrl = new URL(url);
      renderUrl.searchParams.set("lang", lang);
      request = new Request(renderUrl, request);
      const cacheKey = new Request(`https://cs2pro.internal/page-shell-${env.RELEASE_VERSION || "development"}-${lang}${url.pathname}`, { method: "GET" });
      const cached = await shellCache.match(cacheKey);
      if (cached) {
        const headers = new Headers(cached.headers);
        headers.set("x-shell-cache", "hit");
        return new Response(cached.body, { status: cached.status, statusText: cached.statusText, headers });
      }

      const response = await handler.fetch(request, env, ctx);
      const contentType = response.headers.get("content-type") || "";
      if (response.ok && contentType.includes("text/html")) {
        const headers = new Headers(response.headers);
        headers.set("cache-control", "public, max-age=0, s-maxage=86400, stale-while-revalidate=604800");
        headers.set("x-shell-cache", "miss");
        const finalResponse = new Response(response.body, {
          status: response.status,
          statusText: response.statusText,
          headers,
        });
        ctx.waitUntil(shellCache.put(cacheKey, finalResponse.clone()));
        return finalResponse;
      }
      return response;
    }

    const cacheableApi = request.method === "GET" && (["/api/live", "/api/overview", "/api/rankings", "/api/news", "/api/events", "/api/events/standings", "/api/events/catalogue", "/api/search/players", "/api/faceit/matches", "/api/faceit/tracked-rankings"].includes(url.pathname) || /^\/api\/matches\/[a-zA-Z0-9-]{8,80}$/.test(url.pathname) || /^\/api\/players\/[^/]{1,60}$/.test(url.pathname));
    if (cacheableApi) {
      const cache = caches.default;
      const cacheUrl = new URL(request.url);
      cacheUrl.protocol = "https:";
      cacheUrl.hostname = "cs2pro.internal";
      const cacheVersion = url.pathname === '/api/faceit/matches' ? 'v21-matches' : url.pathname.startsWith('/api/matches/') ? 'v21-scoreboard' : url.pathname.startsWith("/api/events") || url.pathname === "/api/search/players" ? "v21-events" : url.pathname === "/api/overview" ? "v17a" : url.pathname === "/api/news" ? "v22b-news" : url.pathname === "/api/live" ? "v16d" : "v16b";
      cacheUrl.pathname = `/cache-${cacheVersion}${url.pathname}`;
      const cacheKey = new Request(cacheUrl, { method: "GET" });
      return staleWhileRevalidate({ request, url, env, ctx, cache, cacheKey });
    }

    return handler.fetch(request, env, ctx);
  },
};

function pageLanguageFor(url: URL, request: Request): "zh" | "en" {
  const requested = url.searchParams.get("lang");
  if (requested === "zh" || requested === "en") return requested;
  const accepted = (request.headers.get("accept-language") || "").split(",").map(part => part.trim().toLowerCase());
  const first = accepted.find(part => /^(zh|en)\b/.test(part));
  return first?.startsWith("zh") || !first ? "zh" : "en";
}

/*
 * Stale-while-revalidate for API reads. Visitors never wait on an upstream when
 * any copy exists: a fresh copy is returned as is; an expired one is returned
 * immediately while a background refresh (ctx.waitUntil) replaces it. With no
 * local copy, the newest copy any location stored in R2 is served the same way.
 */
const FRESH_SECONDS: Array<[RegExp, number]> = [
  [/^\/api\/faceit\/matches$/, 120],
  [/^\/api\/events(\/catalogue)?$/, 120],
  [/^\/api\/events\/standings$/, 3600],
  [/^\/api\/news$/, 900],
  [/^\/api\/matches\//, 3600],
  [/^\/api\/players\//, 600],
];
const freshFor = (pathname: string) => FRESH_SECONDS.find(([pattern]) => pattern.test(pathname))?.[1] ?? 300;
const STORE_SECONDS = 7 * 86400;
const refreshing = new Map<string, Promise<void>>();

function storedCopy(response: Response, body: string) {
  const headers = new Headers(response.headers);
  headers.set("x-cs2-client-cache", response.headers.get("cache-control") || "no-store");
  headers.set("x-cs2-stored-at", String(Date.now()));
  headers.set("cache-control", `public, max-age=${STORE_SECONDS}`);
  return new Response(body, { status: response.status, headers });
}

function clientCopy(stored: Response, stale: boolean) {
  const headers = new Headers(stored.headers);
  headers.set("cache-control", stale ? "no-store" : headers.get("x-cs2-client-cache") || "no-store");
  if (stale) headers.set("x-cs2-stale", "1");
  headers.delete("x-cs2-client-cache");
  return new Response(stored.body, { status: stored.status, headers });
}

async function liveRead(request: Request, url: URL, env: Env, ctx: ExecutionContext) {
  const response = await handler.fetch(request, env, ctx);
  return url.pathname === "/api/news" ? await translateNews(response, env.AI, ctx) : response;
}

async function refreshInto(request: Request, url: URL, env: Env, ctx: ExecutionContext, cache: Cache, cacheKey: Request) {
  const response = await liveRead(request, url, env, ctx);
  if (!response.ok || /\bno-store\b/i.test(response.headers.get("cache-control") || "")) return { response, healthy: false };
  const body = await response.text();
  await cache.put(cacheKey, storedCopy(response, body));
  const key = lastGoodKey(url);
  if (key) await saveLastGood(env, key, new Response(body));
  return { response: new Response(body, { status: response.status, headers: response.headers }), healthy: true };
}

async function staleWhileRevalidate({ request, url, env, ctx, cache, cacheKey }: { request: Request; url: URL; env: Env; ctx: ExecutionContext; cache: Cache; cacheKey: Request }) {
  const cached = await cache.match(cacheKey);
  const background = () => {
    const id = cacheKey.url;
    if (refreshing.has(id)) return;
    const job = refreshInto(new Request(request.url, { headers: request.headers }), url, env, ctx, cache, cacheKey).then(() => undefined, () => undefined).finally(() => refreshing.delete(id));
    refreshing.set(id, job);
    ctx.waitUntil(job);
  };
  if (cached) {
    const storedAt = Number(cached.headers.get("x-cs2-stored-at") || 0);
    const fresh = !storedAt || Date.now() - storedAt < freshFor(url.pathname) * 1000;
    if (!fresh) background();
    return clientCopy(cached, !fresh);
  }
  const key = lastGoodKey(url);
  const shared = key ? await readLastGood(env, key, url.pathname) : null;
  if (shared) {
    background();
    return shared;
  }
  try {
    const { response, healthy } = await refreshInto(request, url, env, ctx, cache, cacheKey);
    if (!healthy && key) {
      const fallback = await readLastGood(env, key, url.pathname, true);
      if (fallback) return fallback;
    }
    return response;
  } catch {
    return Response.json({ error: "unavailable" }, { status: 503, headers: { "cache-control": "no-store" } });
  }
}

/*
 * Last known good responses, shared across every Cloudflare location through R2.
 * Some locations cannot reach an upstream (FACEIT answers some with a bot check;
 * PandaScore can time out). When a live read degrades, serve the newest real
 * response another location stored, marked as saved, instead of the bundled
 * October snapshot.
 */
function lastGoodKey(url: URL): string | null {
  if (url.pathname === "/api/faceit/matches") return "last-good/v1/faceit-matches.json";
  if (url.pathname === "/api/news") return "last-good/v1/news.json";
  if (url.pathname === "/api/events/standings") return "last-good/v1/standings.json";
  const player = url.pathname.match(/^\/api\/players\/([^/]{1,60})$/)?.[1];
  if (player) return `last-good/v1/player-${decodeURIComponent(player).toLowerCase().replace(/[^a-z0-9_-]/g, "_")}.json`;
  if (url.pathname === "/api/events" || url.pathname === "/api/events/catalogue") {
    const event = url.searchParams.get("event") || "default";
    return /^(?:ps-)?\d{1,8}$|^default$/.test(event) ? `last-good/v1/events-${event}.json` : null;
  }
  return null;
}

async function saveLastGood(env: Env, key: string, response: Response) {
  if (!env.PRO_DATA) return;
  try {
    await env.PRO_DATA.put(key, await response.text(), { httpMetadata: { contentType: "application/json" } });
  } catch {
    // Storage is best-effort; the live response is already on its way.
  }
}

async function readLastGood(env: Env, key: string, pathname: string, degraded = false): Promise<Response | null> {
  if (!env.PRO_DATA) return null;
  try {
    const object = await env.PRO_DATA.get(key);
    if (!object) return null;
    const body = await object.json() as Record<string, unknown>;
    // Recent copies are served as live data; older ones (or after a failed live read) are marked saved.
    const old = degraded || Date.now() - object.uploaded.getTime() > 30 * 60000;
    if (old && pathname === "/api/faceit/matches") body.status = "saved";
    if (old && body.details && typeof body.details === "object") (body.details as Record<string, unknown>).saved = true;
    return new Response(JSON.stringify(body), { headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", "x-cs2-fallback": "last-good" } });
  } catch {
    return null;
  }
}

export default worker;
