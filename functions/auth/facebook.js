import { randHex, sign, cookie, redirect } from "../lib/auth.js";
export async function onRequestGet({ request, env }) {
  const origin = new URL(request.url).origin;
  if (!env.FB_APP_ID || !env.SESSION_SECRET) return redirect("/#/acc?err=chua-cau-hinh");
  const state = randHex(12); const sig = await sign(env.SESSION_SECRET, "st." + state);
  const q = new URLSearchParams({ client_id: env.FB_APP_ID, redirect_uri: origin + "/auth/facebook/callback", response_type: "code", scope: "email,public_profile", state });
  return redirect("https://www.facebook.com/v19.0/dialog/oauth?" + q, { "set-cookie": cookie("nd_st", state + "." + sig, 600) });
}
