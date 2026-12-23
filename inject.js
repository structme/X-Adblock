// LAYER 1 — Network filter (runs in the page's own JS world, MAIN world).
// The x.com timeline arrives through requests such as /graphql/.../HomeTimeline.
// In the HAR sample, ad entries look like this:
//   entry_id: "promoted-tweet-2102422837193785483-2f4d1b4789339395"
//   content.client_event_info.component: "for_you_promoted"
//   content.content.promotedMetadata: { advertiser_results: ... }
// If we strip these entries from the JSON before the page sees it, the ad is never rendered.
(() => {
  if (window.__xabInstalled) return;
  window.__xabInstalled = true;

  const PROMO_KEYS = ["promotedMetadata", "promoted_metadata"];
  const SKIP_KEYS = new Set(["tweet_results", "tweetResult", "result", "legacy", "core"]);
  let blocked = 0;

  // Uses a shallow search to decide whether an array item is an ad.
  function hasPromoKey(obj, depth) {
    if (!obj || typeof obj !== "object" || depth > 4) return false;
    for (const k of PROMO_KEYS) if (obj[k]) return true;
    for (const [k, v] of Object.entries(obj)) {
      if (SKIP_KEYS.has(k)) continue;
      if (v && typeof v === "object" && !Array.isArray(v) && hasPromoKey(v, depth + 1)) return true;
    }
    return false;
  }

  function isPromoted(item) {
    if (!item || typeof item !== "object") return false;
    const id = item.entry_id || item.entryId || "";
    if (typeof id === "string" && /^promoted-|-promoted-/i.test(id)) return true;
    const cei = (item.content && (item.content.client_event_info || item.content.clientEventInfo)) ||
                item.client_event_info || item.clientEventInfo;
    if (cei) {
      if (/promoted/i.test(cei.component || "")) return true;
      const inj = cei.details && cei.details.timelines_details && cei.details.timelines_details.injection_type;
      if (/promoted/i.test(inj || "")) return true;
    }
    return hasPromoKey(item, 0);
  }

  // Walks every array in the JSON and removes ad items.
  function scrub(node) {
    if (Array.isArray(node)) {
      for (let i = node.length - 1; i >= 0; i--) {
        if (isPromoted(node[i])) { node.splice(i, 1); blocked++; }
        else scrub(node[i]);
      }
    } else if (node && typeof node === "object") {
      for (const v of Object.values(node)) if (v && typeof v === "object") scrub(v);
    }
    return node;
  }

  function report() {
    if (blocked) window.postMessage({ __xab: true, type: "blocked", count: blocked }, location.origin);
    blocked = 0;
  }

  function shouldFilter(url) {
    return /\/graphql\//.test(url) || /\/i\/api\/2\/timeline\//.test(url);
  }

  function filterText(text) {
    if (!text || (text.indexOf("promoted") === -1 && text.indexOf("Promoted") === -1)) return text;
    try {
      const out = JSON.stringify(scrub(JSON.parse(text)));
      report();
      return out;
    } catch { return text; }
  }

  // --- fetch patch ---
  const origFetch = window.fetch;
  window.fetch = async function (input, init) {
    const res = await origFetch.apply(this, arguments);
    try {
      const url = typeof input === "string" ? input : (input && input.url) || "";
      const ct = res.headers.get("content-type") || "";
      if (!shouldFilter(url) || !ct.includes("json")) return res;
      const text = await res.clone().text();
      const newText = filterText(text);
      if (newText === text) return res;
      const out = new Response(newText, { status: res.status, statusText: res.statusText, headers: res.headers });
      Object.defineProperty(out, "url", { value: res.url });
      return out;
    } catch { return res; }
  };

  // --- XMLHttpRequest patch (for the legacy client path) ---
  const XHR = XMLHttpRequest.prototype;
  const origOpen = XHR.open;
  XHR.open = function (method, url) { this.__xabUrl = String(url || ""); return origOpen.apply(this, arguments); };
  for (const prop of ["responseText", "response"]) {
    const desc = Object.getOwnPropertyDescriptor(XHR, prop);
    if (!desc || !desc.get) continue;
    Object.defineProperty(XHR, prop, {
      configurable: true,
      get() {
        const val = desc.get.call(this);
        if (this.readyState !== 4 || !shouldFilter(this.__xabUrl || "")) return val;
        if (this.__xabCache !== undefined) return prop === "response" && this.responseType === "json" ? JSON.parse(this.__xabCache) : this.__xabCache;
        if (prop === "response" && this.responseType === "json" && val) {
          const t = filterText(JSON.stringify(val)); this.__xabCache = t; return JSON.parse(t);
        }
        if (typeof val === "string") { this.__xabCache = filterText(val); return this.__xabCache; }
        return val;
      }
    });
  }
})();
