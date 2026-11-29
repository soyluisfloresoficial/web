// Service worker: abre la app sin cobertura (archivos guardados) y muestra los avisos push.
const CACHE = "carreras-v1";
const SHELL = ["/", "/app.js", "/styles.css", "/manifest.json", "/icon.svg", "/vendor/leaflet.js", "/vendor/leaflet.css"];
self.addEventListener("install", (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener("activate", (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
// Archivos de la app: primero la red (para tener siempre la última versión); sin red, la copia guardada.
self.addEventListener("fetch", (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin || u.pathname.startsWith("/api/")) return;
  e.respondWith(fetch(e.request).then((r) => {
    if (r.ok && (SHELL.includes(u.pathname) || e.request.mode === "navigate")) { const cp = r.clone(); caches.open(CACHE).then((c) => c.put(e.request.mode === "navigate" ? "/" : e.request, cp)); }
    return r;
  }).catch(() => caches.match(e.request.mode === "navigate" ? "/" : e.request)));
});
// Push sin contenido: se lee el último aviso con la sesión del usuario.
self.addEventListener("push", (e) => {
  e.waitUntil((async () => {
    let title = "Carreras", body = "Tienes un aviso nuevo";
    try { const r = await fetch("/api/push/latest", { credentials: "same-origin" }); const j = await r.json(); if (j.item) { title = j.item.title; body = j.item.body; } } catch { /* aviso genérico */ }
    await self.registration.showNotification(title, { body, icon: "/icon.svg", badge: "/icon.svg", tag: "carreras", renotify: true, vibrate: [120, 60, 120] });
  })());
});
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: "window" }).then((ws) => { const w = ws.find((x) => "focus" in x); return w ? w.focus() : self.clients.openWindow("/"); }));
});
