// Gửi thông báo đẩy (Web Push) miễn phí – chuẩn RFC 8291 (mã hóa aes128gcm) + RFC 8292 (VAPID), chỉ dùng WebCrypto.
// Khóa VAPID: VAPID_D (khóa riêng 32 byte, base64url) và VAPID_PUB (khóa công khai 65 byte, base64url),
// sinh từ token Telegram trong bot-deploy.yml nên không cần thêm secret nào.
const te = new TextEncoder();
export const b64u = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
export const unb64u = (s) => Uint8Array.from(atob(String(s).replace(/-/g, "+").replace(/_/g, "/") + "===".slice((String(s).length + 3) % 4)), c => c.charCodeAt(0));
const cat = (...a) => { const o = new Uint8Array(a.reduce((n, x) => n + x.length, 0)); let i = 0; for (const x of a) { o.set(x, i); i += x.length; } return o; };
async function hmac(key, data) {
  const k = await crypto.subtle.importKey("raw", key, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return new Uint8Array(await crypto.subtle.sign("HMAC", k, data));
}

// Mã hóa nội dung cho một trình duyệt (p256dh, auth lấy từ PushSubscription)
export async function encrypt(p256dh, auth, text) {
  const uaPub = unb64u(p256dh), secret = unb64u(auth);
  const eph = await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]);
  const asPub = new Uint8Array(await crypto.subtle.exportKey("raw", eph.publicKey));
  const uaKey = await crypto.subtle.importKey("raw", uaPub, { name: "ECDH", namedCurve: "P-256" }, false, []);
  const shared = new Uint8Array(await crypto.subtle.deriveBits({ name: "ECDH", public: uaKey }, eph.privateKey, 256));
  const prkKey = await hmac(secret, shared);
  const ikm = await hmac(prkKey, cat(te.encode("WebPush: info\0"), uaPub, asPub, new Uint8Array([1])));
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const prk = await hmac(salt, ikm);
  const cek = (await hmac(prk, cat(te.encode("Content-Encoding: aes128gcm\0"), new Uint8Array([1])))).slice(0, 16);
  const nonce = (await hmac(prk, cat(te.encode("Content-Encoding: nonce\0"), new Uint8Array([1])))).slice(0, 12);
  const key = await crypto.subtle.importKey("raw", cek, "AES-GCM", false, ["encrypt"]);
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv: nonce }, key, cat(te.encode(text), new Uint8Array([2]))));
  return cat(salt, new Uint8Array([0, 0, 16, 0]), new Uint8Array([asPub.length]), asPub, ct);
}

// Chữ ký VAPID (JWT ES256) cho máy chủ đẩy của trình duyệt
let keyCache = null;
async function vapidKey(env) {
  if (keyCache) return keyCache;
  const pub = unb64u(env.VAPID_PUB);
  keyCache = await crypto.subtle.importKey("jwk", { kty: "EC", crv: "P-256", d: env.VAPID_D, x: b64u(pub.slice(1, 33)), y: b64u(pub.slice(33, 65)), ext: true },
    { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]);
  return keyCache;
}
export async function vapidAuth(env, endpoint) {
  const head = b64u(te.encode(JSON.stringify({ typ: "JWT", alg: "ES256" })));
  const body = b64u(te.encode(JSON.stringify({ aud: new URL(endpoint).origin, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: "https://niuphotdietnom.pages.dev" })));
  const sig = await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, await vapidKey(env), te.encode(head + "." + body));
  return `vapid t=${head}.${body}.${b64u(sig)}, k=${env.VAPID_PUB}`;
}

// Gửi 1 thông báo. Trả về mã HTTP (201 = được nhận; 404/410 = trình duyệt đã hủy đăng ký -> xóa)
export async function sendPush(env, sub, msg, ttl = 86400) {
  try {
    const r = await fetch(sub.endpoint, {
      method: "POST",
      headers: { "content-encoding": "aes128gcm", "content-type": "application/octet-stream", ttl: String(ttl), urgency: "normal", authorization: await vapidAuth(env, sub.endpoint) },
      body: await encrypt(sub.p256dh, sub.auth, JSON.stringify(msg)),
    });
    return r.status;
  } catch (e) { return 0; }
}
