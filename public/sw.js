const CACHE = "finanstrack-v1";

self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((claves) =>
      Promise.all(claves.filter((clave) => clave !== CACHE).map((clave) => caches.delete(clave))),
    ).then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  if (event.request.method !== "GET" || url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/api")) return;

  if (event.request.mode === "navigate") {
    event.respondWith(fetch(event.request).catch(() => caches.match("/")));
    return;
  }

  event.respondWith(
    caches.open(CACHE).then(async (cache) => {
      const guardado = await cache.match(event.request);
      const fresco = fetch(event.request)
        .then((respuesta) => {
          if (respuesta.ok) cache.put(event.request, respuesta.clone());
          return respuesta;
        })
        .catch(() => guardado);
      return guardado || fresco;
    }),
  );
});
