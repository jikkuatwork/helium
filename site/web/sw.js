/* Network first, cache as fallback. Static files come with
   Cache-Control: no-cache and an ETag, so the network check is a cheap
   revalidation; the cache only answers when offline or slow. */
const VERSION = "helium-v2";
const SHELL = [
  "/",
  "/styles.css",
  "/app.js",
  "/fonts/bricolage-grotesque.woff2",
  "/fonts/geist.woff2",
  "/fonts/geist-mono.woff2",
  "/data/hero-bands.json",
  "/icon-192.png",
];
const TIMEOUT_MS = 3500;

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(VERSION)
      .then((c) => c.addAll(SHELL))
      .catch(() => {})
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  // Range requests (audio seeking) go straight to the network.
  if (req.headers.has("range")) return;
  event.respondWith(networkFirst(req));
});

async function networkFirst(req) {
  const cache = await caches.open(VERSION);
  try {
    const res = await withTimeout(fetch(req), TIMEOUT_MS);
    if (res.ok && res.type === "basic") cache.put(req, res.clone()).catch(() => {});
    return res;
  } catch {
    const hit = (await cache.match(req)) || (req.mode === "navigate" ? await cache.match("/") : null);
    return hit || Response.error();
  }
}

function withTimeout(promise, ms) {
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error("timeout")), ms);
    promise.then(
      (v) => (clearTimeout(t), resolve(v)),
      (e) => (clearTimeout(t), reject(e))
    );
  });
}
