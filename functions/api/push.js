import { sessionUid, botCall, json } from "../lib/auth.js";
// Thông báo đẩy (Web Push, miễn phí): GET trả khóa công khai VAPID; POST đăng ký / hủy / xem / gửi thử.
// Chủ đề: vb (văn bản mới), ev (sự kiện mới + nhắc trước giờ), fr (tin nhắn mới trong chủ đề diễn đàn mình tham gia – cần đăng nhập).
export async function onRequestGet({ env }) {
  const r = await botCall(env, "/c/p/key");
  return json({ ok: !!r.key, key: r.key || "" });
}
export async function onRequestPost({ request, env }) {
  const origin = request.headers.get("origin") || "";
  if (origin && new URL(origin).host !== new URL(request.url).host) return json({ ok: false }, 403);
  const b = await request.json().catch(() => ({}));
  const s = b.sub || {}, endpoint = String(s.endpoint || b.endpoint || "");
  if (!/^https:\/\//.test(endpoint) || endpoint.length > 1000) return json({ ok: false, error: "endpoint" }, 400);
  const uid = await sessionUid(request, env);
  switch (b.action) {
    case "sub": {
      const k = s.keys || {};
      const topics = Array.isArray(b.topics) ? b.topics.map(String) : ["vb", "ev", "fr"];
      return json(await botCall(env, "/c/p/sub", { endpoint, p256dh: k.p256dh, auth: k.auth, uid: uid || null, topics }));
    }
    case "unsub": return json(await botCall(env, "/c/p/unsub", { endpoint }));
    case "get": return json({ ...(await botCall(env, "/c/p/get", { endpoint })), login: !!uid });
    case "test": return json(await botCall(env, "/c/p/test", { endpoint }));
  }
  return json({ ok: false }, 400);
}
