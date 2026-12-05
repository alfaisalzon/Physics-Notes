
const CACHE_NAME = "risen-paper-v3";

const APP_FILES = [
  "./",
  "./index.html",
  "./manifest.json",
  "./file_000000007574821088b2eb83486c4b24.png"
];

self.addEventListener("install", event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => cache.addAll(APP_FILES))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(
        keys
          .filter(key =>
            key.startsWith("risen-paper-") &&
            key !== CACHE_NAME
          )
          .map(key => caches.delete(key))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", event => {
  const request = event.request;

  if (request.method !== "GET") return;

  const url = new URL(request.url);

  if (url.origin !== self.location.origin) {
    event.respondWith(
      caches.open(CACHE_NAME).then(async cache => {
        const cached = await cache.match(request);
        if (cached) return cached;

        try {
          const response = await fetch(request);

          if (response.ok || response.type === "opaque") {
            cache.put(request, response.clone()).catch(() => {});
          }

          return response;
        } catch (error) {
          return Response.error();
        }
      })
    );
    return;
  }

  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then(response => {
          if (response.ok) {
            caches.open(CACHE_NAME).then(cache =>
              cache.put("./index.html", response.clone())
            );
          }
          return response;
        })
        .catch(async () => {
          return await caches.match("./index.html") ||
                 await caches.match("./") ||
                 Response.error();
        })
    );
    return;
  }

  event.respondWith(
    caches.match(request).then(cached => {
      if (cached) return cached;

      return fetch(request).then(response => {
        if (response.ok) {
          caches.open(CACHE_NAME).then(cache =>
            cache.put(request, response.clone())
          );
        }
        return response;
      });
    })
  );
});
