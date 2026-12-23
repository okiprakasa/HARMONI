// Data permohonan tidak pernah disimpan di perangkat. Yang disimpan hanya halaman luring.
const SIMPANAN = "harmoni-1";
self.addEventListener("install", (e) => { e.waitUntil(caches.open(SIMPANAN).then((c) => c.add("/luring.html")).then(() => self.skipWaiting())); });
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((n) => n !== SIMPANAN).map((n) => caches.delete(n)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", (e) => {
  if (e.request.mode === "navigate") e.respondWith(fetch(e.request).catch(() => caches.match("/luring.html")));
});
self.addEventListener("push", (e) => {
  let d = {};
  try { d = e.data.json(); } catch { /* isi kosong tetap ditampilkan sebagai pesan umum */ }
  e.waitUntil(self.registration.showNotification(d.judul || "HARMONI", { body: d.isi || "Ada pembaruan. Buka HARMONI untuk melihatnya.", icon: "/ikon/192.png", lang: "id", data: { tautan: d.tautan || "/" } }));
});
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const tujuan = new URL(e.notification.data?.tautan || "/", self.location.origin);
  if (tujuan.origin !== self.location.origin) return;
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(async (jendela) => {
    const j = jendela[0];
    if (j) { await j.focus(); try { await j.navigate(tujuan.href); return; } catch { /* jendela belum dikendalikan */ } }
    await self.clients.openWindow(tujuan.href);
  }));
});
