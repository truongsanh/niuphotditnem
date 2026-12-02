/* Niu Phớt Diệt Nôm – service worker: cài như ứng dụng + dùng được khi mất mạng.
   __BUILD__ được thay bằng mã commit lúc đăng web, nên mỗi lần đăng web bộ nhớ đệm tự làm mới. */
const V = "nd-__BUILD__";
const SHELL = ["/", "/index.html", "/app.css?v=__BUILD__", "/app.js?v=__BUILD__", "/data.json", "/favicon.svg",
  "/img/icon-192.png", "/img/icon-512.png", "/img/apple-touch-icon.png", "/manifest.webmanifest"];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(V).then(c => Promise.all(SHELL.map(u => c.add(u).catch(() => null)))).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith("nd-") && k !== V).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener("fetch", e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== "GET") return;
  if (u.origin === location.origin && /^\/(api|auth)\//.test(u.pathname)) return;      // đăng nhập, AI: luôn qua mạng
  const sameOrigin = u.origin === location.origin, fonts = /fonts\.(googleapis|gstatic)\.com$/.test(u.hostname);
  if (!sameOrigin && !fonts) return;                                                    // link ngoài: để trình duyệt tự xử lý
  if (r.mode === "navigate" || u.pathname === "/data.json") {
    // Trang và dữ liệu: lấy bản mới khi có mạng, mất mạng thì dùng bản đã lưu
    e.respondWith(fetch(r).then(res => { if (res.ok) { const cp = res.clone(); caches.open(V).then(c => c.put(r.mode === "navigate" ? "/" : r, cp)); } return res; })
      .catch(() => caches.match(r.mode === "navigate" ? "/" : r, { ignoreSearch: true }).then(m => m || caches.match("/index.html"))));
    return;
  }
  // Mã, giao diện, ảnh, phông chữ: dùng bản đã lưu cho nhanh, đồng thời cập nhật ngầm
  e.respondWith(caches.match(r).then(m => {
    const net = fetch(r).then(res => { if (res.ok || res.type === "opaque") { const cp = res.clone(); caches.open(V).then(c => c.put(r, cp)); } return res; }).catch(() => m);
    return m || net;
  }));
});
