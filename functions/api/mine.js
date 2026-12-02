import { sessionUid, botCall, json } from "../lib/auth.js";
// GET: tài liệu và đóng góp của chính người đăng nhập
export async function onRequestGet({ request, env }) {
  const uid = await sessionUid(request, env);
  if (!uid) return json({ ok: false, error: "login" }, 401);
  const r = await botCall(env, "/c/mine?uid=" + encodeURIComponent(uid));
  return json({ ok: true, items: r.items || [] });
}
