// Tiện ích dùng chung cho đăng nhập (không có hàm onRequest nên không tạo đường dẫn riêng).
export const BOT = "https://niuphotdietnom-bot.truongsanh1610.workers.dev";
const enc = new TextEncoder();
const hex = (buf) => [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, "0")).join("");

export async function sign(secret, text) {
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return hex(await crypto.subtle.sign("HMAC", key, enc.encode(text))).slice(0, 48);
}
export function randHex(n = 16) {
  return hex(crypto.getRandomValues(new Uint8Array(n)));
}
export function getCookie(request, name) {
  const c = request.headers.get("cookie") || "";
  const m = c.match(new RegExp("(?:^|;\\s*)" + name + "=([^;]+)"));
  return m ? decodeURIComponent(m[1]) : "";
}
export function cookie(name, value, maxAge) {
  return `${name}=${encodeURIComponent(value)}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${maxAge}`;
}
// Phiên đăng nhập: "uid.hạn.chữ-ký" – ký bằng SESSION_SECRET, hết hạn sau 30 ngày
export async function makeSession(env, uid) {
  const exp = Math.floor(Date.now() / 1000) + 30 * 86400;
  return uid + "." + exp + "." + await sign(env.SESSION_SECRET, uid + "." + exp);
}
export async function sessionUid(request, env) {
  if (!env.SESSION_SECRET) return null;
  const v = getCookie(request, "nd_s"); const [uid, exp, sig] = v.split(".");
  if (!uid || !exp || !sig) return null;
  if (Number(exp) < Date.now() / 1000) return null;
  if (sig !== await sign(env.SESSION_SECRET, uid + "." + exp)) return null;
  return uid;
}
export async function botCall(env, path, body) {
  const r = await fetch(BOT + path, {
    method: body ? "POST" : "GET",
    headers: { "x-rs-key": env.RS_KEY || "", "content-type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });
  return r.json().catch(() => ({ ok: false }));
}
export const json = (o, st = 200) => new Response(JSON.stringify(o), { status: st, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });
export function redirect(url, opts = {}) {
  const h = new Headers({ location: url });
  const sc = opts["set-cookie"] || [];
  for (const c of (Array.isArray(sc) ? sc : [sc])) if (c) h.append("set-cookie", c);
  return new Response(null, { status: 302, headers: h });
}
