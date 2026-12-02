import { sessionUid, botCall, json, cookie } from "../lib/auth.js";
// POST: xóa tài khoản và toàn bộ dữ liệu cá nhân (tài liệu, thông tin đăng nhập)
export async function onRequestPost({ request, env }) {
  const uid = await sessionUid(request, env);
  if (!uid) return json({ ok: false, error: "login" }, 401);
  const r = await botCall(env, "/c/account-delete", { uid });
  return new Response(JSON.stringify({ ok: !!r.ok }), { status: 200, headers: { "content-type": "application/json", "set-cookie": cookie("nd_s", "", 0) } });
}
