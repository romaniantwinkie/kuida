/* Cercana caregiver app service worker.
 * - Static build files and icons: cache first (they never change under the same name).
 * - Pages: always from the network. If the phone is offline, show /offline instead.
 *   Pages are never cached, because they hold the caregiver's own profile and documents.
 * - API routes, server actions and the agency console are never touched.
 * - Push: shows a notification the server sends ({ title, body, url }) and opens it on tap.
 */
const VERSION = "cercana-v1";
const PRECACHE = ["/offline", "/pwa/icon-192.png", "/pwa/icon-512.png", "/pwa/maskable-512.png"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(PRECACHE)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/api/") || url.pathname.startsWith("/app") || url.pathname.startsWith("/admin")) return;

  if (url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/pwa/") || url.pathname.startsWith("/brand/")) {
    e.respondWith(
      caches.match(req).then(
        (hit) =>
          hit ||
          fetch(req).then((res) => {
            if (res.ok) {
              const copy = res.clone();
              caches.open(VERSION).then((c) => c.put(req, copy));
            }
            return res;
          }),
      ),
    );
    return;
  }

  if (req.mode === "navigate") {
    e.respondWith(fetch(req).catch(() => caches.match("/offline")));
  }
});

self.addEventListener("push", (e) => {
  let data = {};
  try {
    data = e.data ? e.data.json() : {};
  } catch {
    data = { body: e.data ? e.data.text() : "" };
  }
  const title = data.title || "Cercana";
  e.waitUntil(
    self.registration.showNotification(title, {
      body: data.body || "",
      icon: "/pwa/icon-192.png",
      badge: "/pwa/icon-192.png",
      tag: data.tag || "cercana",
      data: { url: data.url || "/c" },
    }),
  );
});

self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  let target = "/c";
  try {
    const u = new URL(e.notification.data && e.notification.data.url ? e.notification.data.url : "/c", self.location.origin);
    if (u.origin === self.location.origin) target = u.pathname + u.search;
  } catch {}
  e.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((list) => {
      for (const c of list) {
        if (new URL(c.url).pathname === target && "focus" in c) return c.focus();
      }
      return self.clients.openWindow(target);
    }),
  );
});
