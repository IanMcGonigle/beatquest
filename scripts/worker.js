// Build substitutes the exact production files and content revision.
const base = self.registration.scope;
const prefix = "beat-quest:" + base + ":";
const cacheName = prefix + "__REVISION__";
const files = new Set(__FILES__.map((file) => new URL(file, base).href));
const shell = new URL("index.html", base).href;
const routes = new Set(
  [
    "",
    "index.html",
    ...[
      "play",
      "sequencer",
      "learn",
      "continue",
      "practice",
      "parents",
    ].flatMap((p) => [p, p + "/"]),
    "free-play",
    "free-play/",
    "settings",
    "settings/",
  ].map((path) => new URL(path, base).pathname),
);
self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(cacheName)
      .then((cache) =>
        cache.addAll(
          [...files].map((url) => new Request(url, { cache: "reload" })),
        ),
      ),
  );
});
self.addEventListener("message", (event) => {
  if (event.data === "activate") event.waitUntil(self.skipWaiting());
});
self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys())
        if (key.startsWith(prefix) && key !== cacheName)
          await caches.delete(key);
      await self.clients.claim();
    })(),
  );
});
self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  const target =
    request.mode === "navigate" && routes.has(url.pathname) ? shell : url.href;
  if (!files.has(target)) return;
  event.respondWith(
    caches
      .open(cacheName)
      .then(async (cache) => (await cache.match(target)) ?? fetch(request)),
  );
});
