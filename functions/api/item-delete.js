import { sessionUid, botCall, json } from "../lib/auth.js";
// POST: xóa một tài liệu của chính mình
export async function onRequestPost({ request, env }) {
  const uid = await sessionUid(request, env);
  if (!uid) return json({ ok: false, error: "login" }, 401);
  const b = await request.json().catch(() => ({}));
  const r = await botCall(env, "/c/delete", { uid, id: String(b.id || "") });
  return json({ ok: !!r.ok });
}
