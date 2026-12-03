// Kiểm tra quyền quản trị: người đăng nhập phải được cấp quyền qua Telegram (/admin <mã>)
import { sessionUid, botCall } from "./auth.js";
export async function adminUser(request, env) {
  const uid = await sessionUid(request, env);
  if (!uid) return { uid: null, admin: false };
  const r = await botCall(env, "/c/user?uid=" + encodeURIComponent(uid));
  return { uid, admin: !!(r.ok && r.user && r.user.admin), user: r.user || null };
}
