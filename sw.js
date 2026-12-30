/* BOAMEC service worker: habilita a instalacao do sistema como aplicativo (PWA).
   Regras de seguranca:
   - so guarda arquivos estaticos do proprio dominio (css, js, imagens);
   - nunca guarda requisicoes ao Supabase, a APIs externas ou com metodo diferente de GET;
   - navegacao usa rede primeiro e so usa o cache quando nao ha internet. */
const BOAMEC_CACHE = "boamec-v10";
const BOAMEC_CORE = [
  "/",
  "/index.html",
  "/styles.css",
  "/produtos.css",
  "/app.js",
  "/pdv.js",
  "/produtos-cadastro.js",
  "/supabase-production.js",
  "/config.js",
  "/precos.js",
  "/vendas.html",
  "/vendas.css",
  "/icons/icone-boamec.svg",
  "/icons/icone-boamec-maskable.svg"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(BOAMEC_CACHE).then((cache) => cache.addAll(BOAMEC_CORE)).catch(() => {})
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== BOAMEC_CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  if (req.mode === "navigate") {
    event.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone();
          caches.open(BOAMEC_CACHE).then((cache) => cache.put("/index.html", copy)).catch(() => {});
          return res;
        })
        .catch(() => caches.match("/index.html"))
    );
    return;
  }

  if (/\.(css|js|png|jpg|jpeg|svg|webp|woff2?)$/i.test(url.pathname)) {
    event.respondWith(
      caches.match(req).then((cached) => {
        const network = fetch(req)
          .then((res) => {
            if (res && res.ok) {
              const copy = res.clone();
              caches.open(BOAMEC_CACHE).then((cache) => cache.put(req, copy)).catch(() => {});
            }
            return res;
          })
          .catch(() => cached);
        return cached || network;
      })
    );
  }
});
