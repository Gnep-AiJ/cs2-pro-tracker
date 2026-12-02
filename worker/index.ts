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
      const cacheKey = new Request(`https://cs2pro.internal/page-shell-${env.RELEASE_VERSION || "development"}${url.pathname}`, { method: "GET" });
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

    const cacheableApi = request.method === "GET" && (["/api/live", "/api/overview", "/api/rankings", "/api/news", "/api/events", "/api/events/standings", "/api/events/catalogue", "/api/search/players", "/api/faceit/matches"].includes(url.pathname) || /^\/api\/matches\/[a-zA-Z0-9-]{8,80}$/.test(url.pathname));
    if (cacheableApi) {
      const cache = caches.default;
      const cacheUrl = new URL(request.url);
      cacheUrl.protocol = "https:";
      cacheUrl.hostname = "cs2pro.internal";
      const cacheVersion = url.pathname === '/api/faceit/matches' ? 'v21-matches' : url.pathname.startsWith('/api/matches/') ? 'v21-scoreboard' : url.pathname.startsWith("/api/events") || url.pathname === "/api/search/players" ? "v21-events" : url.pathname === "/api/overview" ? "v17a" : url.pathname === "/api/news" ? "v22b-news" : url.pathname === "/api/live" ? "v16d" : "v16b";
      cacheUrl.pathname = `/cache-${cacheVersion}${url.pathname}`;
      const cacheKey = new Request(cacheUrl, { method: "GET" });
      const cached = await cache.match(cacheKey);
      if (cached) return cached;
      const response = await handler.fetch(request, env, ctx);
      const finalResponse = url.pathname === "/api/news" ? await translateNews(response, env.AI, ctx) : response;
      const cacheControl = finalResponse.headers.get("cache-control") || "";
      const healthy = finalResponse.ok && !/\bno-store\b/i.test(cacheControl);
      if (healthy) {
        ctx.waitUntil(cache.put(cacheKey, finalResponse.clone()));
        if (lastGoodKey(url)) ctx.waitUntil(saveLastGood(env, lastGoodKey(url)!, finalResponse.clone()));
      } else if (lastGoodKey(url)) {
        const fallback = await readLastGood(env, lastGoodKey(url)!, url.pathname);
        if (fallback) return fallback;
      }
      return finalResponse;
    }

    return handler.fetch(request, env, ctx);
  },
};

/*
 * Last known good responses, shared across every Cloudflare location through R2.
 * Some locations cannot reach an upstream (FACEIT answers some with a bot check;
 * PandaScore can time out). When a live read degrades, serve the newest real
 * response another location stored, marked as saved, instead of the bundled
 * October snapshot.
 */
function lastGoodKey(url: URL): string | null {
  if (url.pathname === "/api/faceit/matches") return "last-good/v1/faceit-matches.json";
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

async function readLastGood(env: Env, key: string, pathname: string): Promise<Response | null> {
  if (!env.PRO_DATA) return null;
  try {
    const object = await env.PRO_DATA.get(key);
    if (!object) return null;
    const body = await object.json() as Record<string, unknown>;
    if (pathname === "/api/faceit/matches") {
      body.status = "saved";
    } else if (body.details && typeof body.details === "object") {
      (body.details as Record<string, unknown>).saved = true;
    }
    return new Response(JSON.stringify(body), { headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", "x-cs2-fallback": "last-good" } });
  } catch {
    return null;
  }
}

export default worker;
