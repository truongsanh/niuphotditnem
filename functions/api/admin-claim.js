import { sessionUid, botCall, json } from "../lib/auth.js";
// POST: người đã đăng nhập xin quyền quản trị -> bot gửi mã xác nhận vào Telegram của chủ web
export async function onRequestPost({ request, env }) {
  const uid = await sessionUid(request, env);
  if (!uid) return json({ ok: false, error: "login" }, 401);
  const r = await botCall(env, "/c/admin-claim", { uid });
  return json({ ok: !!r.ok });
}
