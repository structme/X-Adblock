// LAYER 2 — DOM fallback (runs in the isolated world).
// 1) Counts the "blocked" messages coming from inject.js (shown in the popup).
// 2) If an ad slips past the network filter (e.g. X changes its data structure),
//    finds a standalone "Ad"/"Promoted" label in the post and hides the post.
(() => {
  const AD_LABELS = new Set(["Reklam", "Ad", "Promoted", "Öne çıkarılan", "Sponsorlu", "Sponsored"]);
  const CONTAINERS = '[data-testid="cellInnerDiv"], article, [role="article"], li, [data-index], [data-item-index]';

  // Counter
  window.addEventListener("message", (e) => {
    if (e.source !== window || !e.data || !e.data.__xab) return;
    if (e.data.type === "blocked") addCount(e.data.count);
  });
  let pending = 0, timer = null;
  function addCount(n) {
    pending += n;
    clearTimeout(timer);
    timer = setTimeout(() => {
      const add = pending; pending = 0;
      chrome.storage.local.get({ total: 0 }, ({ total }) => chrome.storage.local.set({ total: total + add }));
    }, 500);
  }

  // DOM scan
  function scan(root) {
    if (!root || !root.querySelectorAll) return;
    root.querySelectorAll("span, div, a").forEach((el) => {
      if (el.childElementCount > 1) return;
      const txt = (el.textContent || "").trim();
      if (!AD_LABELS.has(txt)) return;
      // Only target labels inside posts (not menu/sidebar text).
      const box = el.closest(CONTAINERS);
      if (!box || box.dataset.xabHidden) return;
      if (!box.querySelector('a[href*="/status/"], time')) return;
      box.style.setProperty("display", "none", "important");
      box.dataset.xabHidden = "1";
      addCount(1);
    });
  }

  const obs = new MutationObserver((muts) => {
    for (const m of muts) for (const n of m.addedNodes) if (n.nodeType === 1) scan(n);
  });
  const start = () => { scan(document.body); obs.observe(document.body, { childList: true, subtree: true }); };
  if (document.body) start(); else document.addEventListener("DOMContentLoaded", start);
})();
