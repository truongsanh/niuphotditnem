import { sign, getCookie, botCall, makeSession, cookie, redirect } from "../../lib/auth.js";
export async function onRequestGet({ request, env }) {
  const u = new URL(request.url), origin = u.origin;
  const fail = (e) => redirect("/#/acc?err=" + e, { "set-cookie": cookie("nd_st", "", 0) });
  const st = getCookie(request, "nd_st").split(".");
  if (!u.searchParams.get("code") || st.length !== 2 || st[0] !== u.searchParams.get("state") || st[1] !== await sign(env.SESSION_SECRET, "st." + st[0])) return fail("trang-thai");
  const redir = origin + "/auth/facebook/callback";
  const t = await fetch("https://graph.facebook.com/v19.0/oauth/access_token?" + new URLSearchParams({ client_id: env.FB_APP_ID, client_secret: env.FB_APP_SECRET, redirect_uri: redir, code: u.searchParams.get("code") })).then(r => r.json()).catch(() => ({}));
  if (!t.access_token) return fail("facebook");
  const p = await fetch("https://graph.facebook.com/v19.0/me?" + new URLSearchParams({ fields: "id,name,email,picture.width(200)", access_token: t.access_token })).then(r => r.json()).catch(() => ({}));
  if (!p.id) return fail("facebook");
  const r = await botCall(env, "/c/user", { provider: "facebook", pid: p.id, name: p.name || "", email: p.email || "", avatar: p.picture?.data?.url || "" });
  if (!r.ok) return fail("may-chu");
  return redirect("/#/acc?ok=1", { "set-cookie": [cookie("nd_s", await makeSession(env, r.uid), 2592000), cookie("nd_st", "", 0)] });
}
