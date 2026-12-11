
const CACHE_NAME = "risen-paper-v9";

const FONT_URL =
"https://cdn.jsdelivr.net/gh/tariq-abdullah/urdu-web-font-CDN/JameelNooriNastaleeq.woff";

const MATHJAX_URL =
"https://cdn.jsdelivr.net/npm/mathjax@3/es5/tex-svg.js";

const HTML2CANVAS_URL =
"https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js";

const APP_FILES = [
"./",
"./index.html",
"./manifest.json",
"./file_000000007574821088b2eb83486c4b24.png"
];

const FONT_LOCAL_URL =
new URL("./JameelNooriNastaleeq.woff", self.location.href).href;

async function cacheExternalFile(cache, url, localKey = null) {
try {
const response = await fetch(url, {
mode: "cors",
cache: "reload"
});

if (!response.ok) {
throw new Error("Download failed: " + url);
}

await cache.put(
localKey || url,
response.clone()
);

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

/* بنیادی ایپ فائلیں */
for (const file of APP_FILES) {
try {
await cache.add(file);
} catch (error) {
console.warn("App file not cached:", file, error);
}
}

/* Jameel فونٹ کو مقامی راستے پر محفوظ کریں */
await cacheExternalFile(
cache,
FONT_URL,
FONT_LOCAL_URL
);

/* MathJax */
await cacheExternalFile(
cache,
MATHJAX_URL
);

/* PNG لائبریری */
await cacheExternalFile(
cache,
HTML2CANVAS_URL
);

/* نئی سروس ورکر فائل فعال کریں */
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

/* مقامی فونٹ */
if (url.href === FONT_LOCAL_URL) {
event.respondWith((async () => {
const cache = await caches.open(CACHE_NAME);

const cached = await cache.match(FONT_LOCAL_URL);

if (cached) {
return cached;
}

const downloaded = await cacheExternalFile(
cache,
FONT_URL,
FONT_LOCAL_URL
);

if (downloaded) {
return await cache.match(FONT_LOCAL_URL);
}

return new Response(
"Jameel font is not available offline.",
{
status: 503,
headers: {
"Content-Type": "text/plain"
}
}
);
})());

return;
}

/* ایپ کا مرکزی صفحہ */
if (
request.mode === "navigate" ||
url.pathname.endsWith("/index.html")
) {
event.respondWith((async () => {
const cache = await caches.open(CACHE_NAME);

try {
const fresh = await fetch(request);

if (fresh && fresh.ok) {
cache.put("./index.html", fresh.clone());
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

/* دوسری فائلیں اور لائبریریاں */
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
url.origin === self.location.origin
) {
cache.put(request, response.clone());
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
