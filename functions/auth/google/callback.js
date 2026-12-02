import { sign, getCookie, botCall, makeSession, cookie, redirect } from "../../lib/auth.js";
export async function onRequestGet({ request, env }) {
  const u = new URL(request.url), origin = u.origin;
  const fail = (e) => redirect("/#/acc?err=" + e, { "set-cookie": cookie("nd_st", "", 0) });
  const st = getCookie(request, "nd_st").split(".");
  if (!u.searchParams.get("code") || st.length !== 2 || st[0] !== u.searchParams.get("state") || st[1] !== await sign(env.SESSION_SECRET, "st." + st[0])) return fail("trang-thai");
  const t = await fetch("https://oauth2.googleapis.com/token", { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ code: u.searchParams.get("code"), client_id: env.GOOGLE_CLIENT_ID, client_secret: env.GOOGLE_CLIENT_SECRET, redirect_uri: origin + "/auth/google/callback", grant_type: "authorization_code" }) }).then(r => r.json()).catch(() => ({}));
  if (!t.access_token) return fail("google");
  const p = await fetch("https://openidconnect.googleapis.com/v1/userinfo", { headers: { authorization: "Bearer " + t.access_token } }).then(r => r.json()).catch(() => ({}));
  if (!p.sub) return fail("google");
  const r = await botCall(env, "/c/user", { provider: "google", pid: p.sub, name: p.name || "", email: p.email || "", avatar: p.picture || "" });
  if (!r.ok) return fail("may-chu");
  return redirect("/#/acc?ok=1", { "set-cookie": [cookie("nd_s", await makeSession(env, r.uid), 2592000), cookie("nd_st", "", 0)] });
}
