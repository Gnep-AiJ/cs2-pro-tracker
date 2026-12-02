/**
 * FACEIT's Data API sits behind a bot check that answers requests without a
 * User-Agent with a browser challenge page (seen as {"state":"challenged"} on
 * /api/faceit/health). Every route calls fetch() directly, so the header is
 * added here once, only for open.faceit.com, before any route module runs.
 */
const FACEIT_HOST = "open.faceit.com";
const USER_AGENT = "CS2ProTracker/1.0 (+https://cs2pro.pages.dev)";
const marker = Symbol.for("cs2pro.faceitFetch");
const scope = globalThis as typeof globalThis & { [marker]?: boolean };

if (!scope[marker]) {
  scope[marker] = true;
  const original = globalThis.fetch.bind(globalThis);
  globalThis.fetch = ((input: RequestInfo | URL, init?: RequestInit) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    if (!url.includes(`//${FACEIT_HOST}/`)) return original(input, init);
    const headers = new Headers(init?.headers ?? (input instanceof Request ? input.headers : undefined));
    if (!headers.has("user-agent")) headers.set("User-Agent", USER_AGENT);
    if (!headers.has("accept")) headers.set("Accept", "application/json");
    return original(input, { ...init, headers });
  }) as typeof fetch;
}

export {};
