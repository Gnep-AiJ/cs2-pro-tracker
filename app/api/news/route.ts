import { NextResponse } from "next/server";
import { topTeams } from "../../data/tracked-players";

/* eslint-disable @typescript-eslint/no-explicit-any -- news sources use different public payloads. */

export const runtime = "edge";

const HLTV_RSS = "https://www.hltv.org/rss/news";
// Official CS2 announcements (patch notes, operations) published by Valve on Steam.
const VALVE_NEWS = "https://api.steampowered.com/ISteamNews/GetNewsForApp/v2/?appid=730&count=20&maxlength=0&feeds=steam_community_announcements";
const STEAM_CLAN_IMAGE = "https://clan.akamai.steamstatic.com/images";
const FRESH_MS = 12 * 60 * 60_000;
const STALE_MS = 3 * 24 * 60 * 60_000;
const CACHE_CONTROL = "public, max-age=43200, s-maxage=43200, stale-while-revalidate=86400";

type ContentType = "esports" | "roster" | "interview" | "official";
type NewsCache = { value: any; expiresAt: number; staleUntil: number };
type NewsResult = { body: any; status: number };
const newsGlobal = globalThis as typeof globalThis & {
  __cs2NewsCacheV17?: NewsCache;
  __cs2NewsInflightV2?: Promise<NewsResult>;
};

function newsResponse(result: NewsResult) {
  return NextResponse.json(result.body, {
    status: result.status,
    headers: result.status === 200 ? { "Cache-Control": CACHE_CONTROL } : undefined,
  });
}

const CS_ENTITY_TOKENS = [
  ...topTeams.flatMap(team => [team.name, ...team.members.flatMap(player => [player.display, player.lookup])]),
  "navi", "s1mple", "device", "cadiaN", "Jame", "chopper", "Magisk", "degster", "broky", "FaZe",
  "Heroic", "PARIVISION", "FL1T", "dastan", "BanKs", "xiELO", "BC.Game", "Gentle Mates",
].map(value => value.toLowerCase()).filter(value => value.length >= 3);

const CONTENT_TYPE_LABELS: Record<ContentType, string> = {
  esports: "职业资讯",
  roster: "阵容变动",
  interview: "采访与直播",
  official: "游戏更新",
};

const PROMOTIONAL_PATTERN = /(广告|推广|赞助商|合作伙伴|限时|优惠|折扣|促销|抽奖|竞猜|博彩|投注|赔率|返现|注册送|开户|饰品交易|皮肤交易|代练|陪玩|sponsored|sponsor|partnership|partner(?:ed)? with|giveaway|promo code|discount|betting|odds|casino|skin marketplace)/i;

function decode(value = "") {
  return value
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/<[^>]+>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;|&#x27;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function excerpt(value = "", maxLength = 180) {
  const text = decode(value);
  return text.length <= maxLength ? text : `${text.slice(0, maxLength).trim()}…`;
}

function classifyContentType(title: string): ContentType {
  if (/(更新|补丁|版本|热修|武库|游戏公告|\bupdate\b|patch|release notes)/i.test(title)) return "official";
  if (/(加盟|离队|下放|替补|签约|阵容|转会|租借|官宣|重组|\bsign(?:s|ed)?\b|bench|transfer|roster|part ways|leave cs)/i.test(title)) return "roster";
  if (/(专访|采访|直播|回应|表示|谈到|谈及|锐评|播客|透露|直言|\b谈\b|interview|podcast|\bsays\b|\btalks\b|:\s*["“])/i.test(title)) return "interview";
  return "esports";
}

function isCounterStrikeArticle(title: string) {
  if (/(无畏契约|VALORANT|\bVCT\b|\bSEN\b|\bJohnqt\b|\bEwok\b|\bcortezia\b|\bf4ngeer\b)/i.test(title)) return false;
  const lowered = title.toLowerCase();
  if (/(cs2|csgo|counter-strike|faceit|hltv|blast|\biem\b|\bmajor\b|5epl)/i.test(title)) return true;
  return CS_ENTITY_TOKENS.some(token => lowered.includes(token));
}

async function fetchSource(url: string, accept: string) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 6_000);
  try {
    const response = await fetch(url, {
      signal: controller.signal,
      headers: {
        accept,
        "accept-language": "zh-CN,zh;q=0.9",
        "user-agent": "Mozilla/5.0 (compatible; CS2ProTracker/1.0)",
      },
    });
    if (!response.ok) throw new Error(`${response.status} ${response.statusText}`);
    return response;
  } finally {
    clearTimeout(timeout);
  }
}

function xmlValue(block: string, tag: string) {
  const escaped = tag.replace(":", "\\:");
  return decode(block.match(new RegExp(`<${escaped}[^>]*>([\\s\\S]*?)<\\/${escaped}>`, "i"))?.[1] || "");
}

async function getHltv() {
  const xml = await (await fetchSource(HLTV_RSS, "application/rss+xml,application/xml,text/xml,*/*")).text();
  const entries = xml.match(/<item>[\s\S]*?<\/item>/gi) || [];
  return entries.flatMap((entry, index) => {
    const title = xmlValue(entry, "title");
    const description = excerpt(xmlValue(entry, "description"), 170);
    const sourceUrl = xmlValue(entry, "link");
    const publishedAt = xmlValue(entry, "pubDate");
    if (!title || !sourceUrl || !publishedAt || !isCounterStrikeArticle(`${title} ${description}`)) return [];
    const image = entry.match(/<media:content[^>]+url=["']([^"']+)["']/i)?.[1]?.replace(/&amp;/g, "&") || null;
    return [{
      id: `hltv-${xmlValue(entry, "guid") || index}`,
      title,
      originalTitle: title,
      description: description ? `原文摘要：${description}` : "HLTV 发布的 Counter-Strike 职业赛事资讯。",
      publishedAt: new Date(publishedAt).toISOString(),
      source: "HLTV",
      sourceUrl,
      image,
      contentType: classifyContentType(title),
      category: CONTENT_TYPE_LABELS[classifyContentType(title)],
    }];
  });
}

function steamText(value = "") {
  return value
    .replace(/\{STEAM_CLAN_IMAGE\}[^\s\]]*/g, " ")
    .replace(/\[(img|video|previewyoutube)\b[^\]]*\][\s\S]*?\[\/\1\]/gi, " ")
    .replace(/\[url=[^\]]*\]([\s\S]*?)\[\/url\]/gi, "$1")
    .replace(/\[\/?[a-z0-9*]+(?:[\s=][^\]]*)?\]/gi, " ")
    .replace(/https?:\/\/\S+/g, " ");
}

function steamImage(contents = "") {
  const clan = contents.match(/\{STEAM_CLAN_IMAGE\}(\/[^\s\]"']+\.(?:png|jpe?g|gif|webp))/i)?.[1];
  if (clan) return `${STEAM_CLAN_IMAGE}${clan}`;
  const direct = contents.match(/https:\/\/[^\s\]"']+\.(?:png|jpe?g|webp)/i)?.[0];
  return direct || null;
}

async function getValve() {
  const payload = await (await fetchSource(VALVE_NEWS, "application/json")).json() as any;
  const rows = Array.isArray(payload?.appnews?.newsitems) ? payload.appnews.newsitems : [];
  return rows.flatMap((row: any) => {
    const title = decode(row?.title || "");
    const sourceUrl = typeof row?.url === "string" ? row.url : "";
    const published = Number(row?.date);
    if (!title || !sourceUrl || !published) return [];
    const contents = typeof row?.contents === "string" ? row.contents : "";
    const description = excerpt(steamText(contents), 170);
    return [{
      id: `valve-${row?.gid || published}`,
      title,
      originalTitle: title,
      description: description ? `原文摘要：${description}` : "Valve 发布的 CS2 官方公告。",
      publishedAt: new Date(published * 1000).toISOString(),
      source: "Valve",
      sourceUrl,
      image: steamImage(contents),
      contentType: "official" as ContentType,
      category: CONTENT_TYPE_LABELS.official,
    }];
  });
}

function seededJitter(seed: string) {
  let hash = 2166136261;
  for (let index = 0; index < seed.length; index += 1) {
    hash ^= seed.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0) / 4294967295;
}

function qualityScore(item: any, now: number, daySeed: string) {
  const sourceWeight: Record<string, number> = {
    HLTV: 34,
    Valve: 36,
  };
  const ageDays = Math.max(0, (now - new Date(item.publishedAt).getTime()) / 86_400_000);
  const text = `${item.title} ${item.description}`;
  let score = sourceWeight[item.source] || 15;
  score += Math.max(0, 14 - ageDays * 1.2);
  if (item.image) score += 4;
  if ((item.description || "").length >= 45) score += 3;
  if (/(专访|采访|阵容|转会|签约|离队|更新|补丁|record|interview|sign|bench|transfer|roster|analysis)/i.test(text)) score += 10;
  if (CS_ENTITY_TOKENS.some(token => text.toLowerCase().includes(token))) score += 5;
  return score + seededJitter(`${daySeed}:${item.id}`) * 7;
}

function balanceTopSources(ranked: any[]) {
  const lead = ranked[0];
  const officialPicks = ["Valve"]
    .map(source => ranked.find(item => item.source === source))
    .filter(Boolean);
  const priority = [lead, ...officialPicks].filter((item, index, list) => item && list.findIndex(candidate => candidate.id === item.id) === index);
  const priorityIds = new Set(priority.map(item => item.id));
  const top: any[] = [...priority];
  const rest: any[] = [];
  const counts = new Map<string, number>();
  priority.forEach(item => counts.set(item.source, (counts.get(item.source) || 0) + 1));
  for (const item of ranked) {
    if (priorityIds.has(item.id)) continue;
    const count = counts.get(item.source) || 0;
    if (top.length < 12 && count < 3) {
      top.push(item);
      counts.set(item.source, count + 1);
    } else {
      rest.push(item);
    }
  }
  return [...top, ...rest];
}

function responseBody(items: any[], sourceStatus: Array<{ source: string; ok: boolean }>, warning: string | null) {
  return {
    items,
    sources: [...new Set(items.map(item => item.source))],
    sourceStatus,
    warning,
    error: items.length ? null : "资讯源暂时无法访问",
    updatedAt: new Date().toISOString(),
  };
}

export async function GET() {
  const now = Date.now();
  const cached = newsGlobal.__cs2NewsCacheV17;
  if (cached && cached.expiresAt > now) {
    return NextResponse.json(cached.value, { headers: { "Cache-Control": CACHE_CONTROL } });
  }

  if (newsGlobal.__cs2NewsInflightV2) return newsResponse(await newsGlobal.__cs2NewsInflightV2);
  const pending = (async () => {
    const results = await Promise.allSettled([getHltv(), getValve()]);
    const names = ["HLTV", "Valve"];
    const sourceStatus = results.map((result, index) => ({ source: names[index], ok: result.status === "fulfilled" && result.value.length > 0 }));
    const cutoff = now - 30 * 24 * 60 * 60_000;
    const daySeed = new Date(now).toISOString().slice(0, 10);
    const seen = new Set<string>();
    const ranked = results.flatMap(result => result.status === "fulfilled" ? result.value : [])
      .filter(item => {
        const time = new Date(item.publishedAt).getTime();
        if (!Number.isFinite(time) || time < cutoff || time > now + 24 * 60 * 60_000) return false;
        if (PROMOTIONAL_PATTERN.test(`${item.title} ${item.description}`)) return false;
        const key = item.title.toLowerCase();
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      })
      .sort((a, b) => qualityScore(b, now, daySeed) - qualityScore(a, now, daySeed));
    const items = balanceTopSources(ranked).slice(0, 42);

    if (items.length) {
      const failed = sourceStatus.filter(source => !source.ok).map(source => source.source);
      const value = responseBody(items, sourceStatus, failed.length ? `${failed.join("、")} 暂未更新` : null);
      newsGlobal.__cs2NewsCacheV17 = { value, expiresAt: now + FRESH_MS, staleUntil: now + STALE_MS };
      return { body: value, status: 200 };
    }

    if (cached && cached.staleUntil > now) {
      return { body: { ...cached.value, warning: "当前显示最近一次成功更新的资讯" }, status: 200 };
    }
    return { body: responseBody([], sourceStatus, null), status: 502 };
  })();
  newsGlobal.__cs2NewsInflightV2 = pending;
  try {
    return newsResponse(await pending);
  } finally {
    if (newsGlobal.__cs2NewsInflightV2 === pending) newsGlobal.__cs2NewsInflightV2 = undefined;
  }
}
