
const CACHE_NAME = "risen-paper-v7";

const FONT_URL =
  "https://cdn.jsdelivr.net/gh/tariq-abdullah/urdu-web-font-CDN/JameelNooriNastaleeq.woff";

const APP_FILES = [
  "./",
  "./index.html",
  "./manifest.json",
  "./file_000000007574821088b2eb83486c4b24.png"
];

self.addEventListener("install", event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);

    for (const file of APP_FILES) {
      try {
        const response = await fetch(file);
        if (response.ok) {
          await cache.put(file, response);
        }
      } catch (error) {
        console.log("App file not cached:", file);
      }
    }

    try {
      const response = await fetch(FONT_URL, { mode: "cors" });

      if (response.ok) {
        await cache.put(FONT_URL, response.clone());
        console.log("Jameel font saved offline");
      }
    } catch (error) {
      console.log("Font download failed:", error);
    }

    await self.skipWaiting();
  })());
});

self.addEventListener("activate", event => {
  event.waitUntil((async () => {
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
  })());
});

self.addEventListener("fetch", event => {
  const request = event.request;

  if (request.method !== "GET") return;

  const url = new URL(request.url);

  // Jameel Noori Nastaleeq font
  if (url.href === FONT_URL) {
    event.respondWith((async () => {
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
    })());

    return;
  }

  // Website navigation
  if (request.mode === "navigate") {
    event.respondWith((async () => {
      try {
        const response = await fetch(request);

        if (response.ok) {
          const cache = await caches.open(CACHE_NAME);
          await cache.put("./index.html", response.clone());
        }

        return response;
      } catch (error) {
        const cache = await caches.open(CACHE_NAME);

        return (
          await cache.match("./index.html") ||
          await cache.match("./") ||
          new Response("Offline page not available", {
            status: 503
          })
        );
      }
    })());

    return;
  }

  // Other files and libraries
  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    const saved = await cache.match(request);

    if (saved) return saved;

    try {
      const response = await fetch(request);

      if (response.ok || response.type === "opaque") {
        await cache.put(request, response.clone());
      }

      return response;
    } catch (error) {
      return Response.error();
    }
  })());
});
