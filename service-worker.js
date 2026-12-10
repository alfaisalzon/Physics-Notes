
const CACHE_NAME = "risen-paper-v4";

const REQUIRED_FILES = [
  "./",
  "./index.html"
];

const OPTIONAL_FILES = [
  "./manifest.json",
  "./logo.png",
  "./file_000000007574821088b2eb83486c4b24.png"
];

const APP_URL = new URL("./index.html", self.registration.scope).href;

self.addEventListener("install", event => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE_NAME);

      // ضروری فائلیں محفوظ کریں
      for (const file of REQUIRED_FILES) {
        const url = new URL(file, self.registration.scope).href;
        await cache.add(url);
      }

      // اضافی فائلیں موجود ہوں تو محفوظ کریں
      for (const file of OPTIONAL_FILES) {
        try {
          const url = new URL(file, self.registration.scope).href;
          await cache.add(url);
        } catch (error) {
          console.log("Optional file skipped:", file);
        }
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

  // صفحہ کھولنے کے لیے
  if (request.mode === "navigate") {
    event.respondWith(
      (async () => {
        try {
          const response = await fetch(request);

          if (response.ok) {
            const cache = await caches.open(CACHE_NAME);
            await cache.put(APP_URL, response.clone());
          }

          return response;
        } catch (error) {
          const cached =
            await caches.match(APP_URL) ||
            await caches.match(new URL("./", self.registration.scope).href);

          return cached || new Response(
            "Offline page available nahi hai. Pehle internet ke sath app open karein.",
            {
              status: 503,
              headers: { "Content-Type": "text/plain; charset=utf-8" }
            }
          );
        }
      })()
    );
    return;
  }

  // باقی فائلوں کے لیے
  event.respondWith(
    (async () => {
      const cached = await caches.match(request);

      if (cached) return cached;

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
