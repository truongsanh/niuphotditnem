import { sessionUid, botCall, json } from "../lib/auth.js";
export async function onRequestGet({ request, env }) {
  const uid = await sessionUid(request, env);
  if (!uid) return json({ user: null, auth: { google: !!env.GOOGLE_CLIENT_ID, facebook: !!env.FB_APP_ID } });
  const r = await botCall(env, "/c/user?uid=" + encodeURIComponent(uid));
  if (!r.ok || !r.user) return json({ user: null, auth: { google: !!env.GOOGLE_CLIENT_ID, facebook: !!env.FB_APP_ID } });
  return json({ user: { name: r.user.name, avatar: r.user.avatar, provider: r.user.provider, since: r.user.created, admin: !!r.user.admin } });
}
