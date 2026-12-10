
const CACHE_NAME = "risen-paper-v6";

const FONT_URL =
  "https://cdn.jsdelivr.net/gh/tariq-abdullah/urdu-web-font-CDN/JameelNooriNastaleeq.woff";

const APP_FILES = [
  "./",
  "./index.html",
  "./manifest.json",
  "./file_000000007574821088b2eb83486c4b24.png"
];

self.addEventListener("install", event => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE_NAME);

      // App ki zaroori files
      for (const file of APP_FILES) {
        try {
          await cache.add(file);
        } catch (error) {
          console.log("File not cached:", file);
        }
      }

      // Jameel Noori Nastaleeq font
      try {
        const response = await fetch(FONT_URL);

        if (response.ok) {
          await cache.put(FONT_URL, response.clone());
          console.log("Jameel font saved offline");
        }
      } catch (error) {
        console.log("Font download failed:", error);
      }

      await self.skipWaiting();
    })()
  );
});

self.addEventListener("activate", event => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();

      await Promise.all(
        keys
          .filter(key =>
            key.startsWith("risen-paper-") &&
            key !== CACHE_NAME
          )
          .map(key => caches.delete(key))
      );

      await self.clients.claim();
    })()
  );
});

self.addEventListener("fetch", event => {
  const request = event.request;

  if (request.method !== "GET") return;

  const url = new URL(request.url);

  // Jameel font: cache first
  if (url.href === FONT_URL) {
    event.respondWith(
      (async () => {
        const cache = await caches.open(CACHE_NAME);
        const savedFont = await cache.match(FONT_URL);

        if (savedFont) return savedFont;

        try {
          const response = await fetch(request);

          if (response.ok) {
            await cache.put(FONT_URL, response.clone());
          }

          return response;
        } catch (error) {
          return new Response("", { status: 503 });
        }
      })()
    );
    return;
  }

  // Website page
  if (request.mode === "navigate") {
    event.respondWith(
      (async () => {
        try {
          const response = await fetch(request);

          if (response.ok) {
            const cache = await caches.open(CACHE_NAME);
            await cache.put("./index.html", response.clone());
          }

          return response;
        } catch (error) {
          return (
            await caches.match("./index.html") ||
            await caches.match("./") ||
            new Response("Offline page not available", {
              status: 503
            })
          );
        }
      })()
    );
    return;
  }

  // Other files
  event.respondWith(
    (async () => {
      const saved = await caches.match(request);

      if (saved) return saved;

      try {
        const response = await fetch(request);

        if (response.ok || response.type === "opaque") {
          const cache = await caches.open(CACHE_NAME);
          await cache.put(request, response.clone());
        }

        return response;
      } catch (error) {
        return Response.error();
      }
    })()
  );
});
