/* Polariton service worker: network first, so the site is always fresh online, and the
   last good copy (page, styles, openings, research, fonts) is shown when there is no signal. */
const CACHE = "polariton-v3";
const CORE = ["./", "index.html", "style.css", "app.js", "score.js", "scene.js", "lab.js", "research.js", "avirup.svg", "icon.svg", "manifest.webmanifest"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(CORE)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k.startsWith("polariton-") && k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  const font = /^fonts\.(googleapis|gstatic)\.com$/.test(url.hostname);
  if (url.origin !== self.location.origin && !font) return;
  // the data files are fetched with a cache-busting ?v=; keep one copy of each under its plain path
  const key = /\/(jobs|news)\.json$/.test(url.pathname) ? url.origin + url.pathname : req;
  e.respondWith(
    fetch(req).then((res) => {
      if (res.ok || res.type === "opaque") {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put(key, copy));
      }
      return res;
    }).catch(() => caches.match(key).then((hit) => hit || (req.mode === "navigate" ? caches.match("index.html") : Response.error())))
  );
});
