import { sessionUid, botCall, json } from "../lib/auth.js";
const KINDS = new Set(["tai-lieu", "giao-trinh", "cong-trinh", "hinh-anh", "so-lieu", "van-ban", "khac"]);
// GET: danh sách tài liệu đã duyệt (công khai) theo hạng mục
export async function onRequestGet({ request, env }) {
  const cat = new URL(request.url).searchParams.get("cat") || "";
  const r = await botCall(env, "/c/items?cat=" + encodeURIComponent(cat));
  return json({ ok: !!r.ok, items: r.items || [] });
}
// POST: người đã đăng nhập lưu một tài liệu lên cẩm nang (chờ duyệt)
export async function onRequestPost({ request, env }) {
  const uid = await sessionUid(request, env);
  if (!uid) return json({ ok: false, error: "login" }, 401);
  const b = await request.json().catch(() => null);
  if (!b) return json({ ok: false, error: "bad" }, 400);
  const title = String(b.title || "").trim(), note = String(b.note || "").trim(), url = String(b.url || "").trim();
  if (title.length < 4) return json({ ok: false, error: "title" }, 400);
  if (url && !/^https:\/\//i.test(url)) return json({ ok: false, error: "url" }, 400);
  const me = await botCall(env, "/c/user?uid=" + encodeURIComponent(uid));
  const by = me.user?.name || "Thành viên";
  const r = await botCall(env, "/c/item", { uid, kind: KINDS.has(b.kind) ? b.kind : "tai-lieu", cat: String(b.cat || ""), title, url, note, src: String(b.src || ""), by });
  return json(r.ok ? { ok: true, id: r.id, msg: "Đã gửi, cảm ơn bạn. Tài liệu sẽ hiện trên web sau khi được duyệt." } : { ok: false, error: "may-chu" }, r.ok ? 200 : 500);
}
