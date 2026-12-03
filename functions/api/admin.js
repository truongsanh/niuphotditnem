import { botCall, json } from "../lib/auth.js";
import { adminUser } from "../lib/admin.js";
// GET: số liệu + danh sách tài liệu cộng đồng (chờ duyệt trước) – chỉ quản trị viên
export async function onRequestGet({ request, env }) {
  const a = await adminUser(request, env);
  if (!a.admin) return json({ ok: false, error: a.uid ? "forbidden" : "login" }, a.uid ? 403 : 401);
  const [st, it] = await Promise.all([botCall(env, "/c/admin-stats"), botCall(env, "/c/admin-pending")]);
  return json({ ok: true, stats: st, items: it.items || [] });
}
// POST {id, status: "ok" | "tu-choi" | "cho"}: duyệt / từ chối / đưa về chờ
export async function onRequestPost({ request, env }) {
  const a = await adminUser(request, env);
  if (!a.admin) return json({ ok: false, error: "forbidden" }, 403);
  const b = await request.json().catch(() => ({}));
  if (b.revoke) {                                   // thu hồi quyền quản trị của một tài khoản
    const r = await botCall(env, "/c/admin-revoke", { uid: String(b.revoke) });
    return json({ ok: !!r.ok, self: b.revoke === a.uid });
  }
  if (!b.id) return json({ ok: false, error: "id" }, 400);
  const r = await botCall(env, "/c/admin-item", { id: String(b.id), status: String(b.status || "") });
  return json({ ok: !!r.ok });
}
