
const CACHE_NAME = "risen-paper-v13";

const FONT_CSS_URL =
"https://fonts.googleapis.com/css2?family=Noto+Nastaliq+Urdu:wght@400;500;600;700&display=swap";

const HTML2CANVAS_URL =
"https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js";

const APP_FILES = [
  "./",
  "./index.html",
  "./manifest.json",
  "./file_000000007574821088b2eb83486c4b24.png"
];

async function cacheExternalFile(cache, url) {
  try {
    const response = await fetch(url, {
      mode: "cors",
      cache: "reload"
    });

    if (!response.ok) {
      throw new Error("Download failed: " + url);
    }

    await cache.put(url, response.clone());
    console.log("Cached:", url);
    return true;

  } catch (error) {
    console.warn("Could not cache:", url, error);
    return false;
  }
}

self.addEventListener("install", event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);

    for (const file of APP_FILES) {
      try {
        await cache.add(file);
      } catch (error) {
        console.warn("App file not cached:", file, error);
      }
    }

    // Noto Nastaliq Urdu font CSS
    await cacheExternalFile(cache, FONT_CSS_URL);

    // PNG download library
    await cacheExternalFile(cache, HTML2CANVAS_URL);

    await self.skipWaiting();
  })());
});

self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();

    await Promise.all(
      keys.map(key => {
        if (
          key.startsWith("risen-paper-") &&
          key !== CACHE_NAME
        ) {
          return caches.delete(key);
        }
      })
    );

    await self.clients.claim();
  })());
});

self.addEventListener("fetch", event => {
  const request = event.request;

  if (request.method !== "GET") {
    return;
  }

  const url = new URL(request.url);

  // Google Fonts CSS: cache first, then network
  if (url.href === FONT_CSS_URL) {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE_NAME);
      const cached = await cache.match(FONT_CSS_URL);

      if (cached) {
        return cached;
      }

      try {
        const response = await fetch(request);

        if (response && response.ok) {
          await cache.put(FONT_CSS_URL, response.clone());
        }

        return response;

      } catch (error) {
        return new Response(
          "Noto Nastaliq Urdu font CSS is not available offline.",
          {
            status: 503,
            headers: {
              "Content-Type": "text/plain"
            }
          }
        );
      }
    })());

    return;
  }

  // Google Fonts actual font files
  if (
    url.hostname === "fonts.gstatic.com" &&
    url.pathname.match(/\.(woff2?|ttf)$/i)
  ) {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE_NAME);
      const cached = await cache.match(request);

      if (cached) {
        return cached;
      }

      try {
        const response = await fetch(request);

        if (response && response.ok) {
          await cache.put(request, response.clone());
        }

        return response;

      } catch (error) {
        return new Response(
          "Noto Nastaliq Urdu font is not available offline yet.",
          {
            status: 503,
            headers: {
              "Content-Type": "text/plain"
            }
          }
        );
      }
    })());

    return;
  }

  // Main app page: network first, offline cache fallback
  if (
    request.mode === "navigate" ||
    url.pathname.endsWith("/index.html")
  ) {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE_NAME);

      try {
        const fresh = await fetch(request);

        if (fresh && fresh.ok) {
          await cache.put("./index.html", fresh.clone());
        }

        return fresh;

      } catch (error) {
        const cached =
          await cache.match(request) ||
          await cache.match("./index.html") ||
          await cache.match("./");

        if (cached) {
          return cached;
        }

        return new Response(
          "App is not available offline yet. Open it once with internet.",
          {
            status: 503,
            headers: {
              "Content-Type": "text/plain"
            }
          }
        );
      }
    })());

    return;
  }

  // Other files and libraries
  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    const cached = await cache.match(request);

    if (cached) {
      return cached;
    }

    try {
      const response = await fetch(request);

      if (
        response &&
        response.ok &&
        (
          url.origin === self.location.origin ||
          url.href === HTML2CANVAS_URL
        )
      ) {
        await cache.put(request, response.clone());
      }

      return response;

    } catch (error) {
      return new Response(
        "Resource unavailable offline.",
        {
          status: 503,
          headers: {
            "Content-Type": "text/plain"
          }
        }
      );
    }
  })());
});
