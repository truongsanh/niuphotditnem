import { randHex, sign, cookie, redirect } from "../lib/auth.js";
export async function onRequestGet({ request, env }) {
  const origin = new URL(request.url).origin;
  if (!env.GOOGLE_CLIENT_ID || !env.SESSION_SECRET) return redirect("/#/acc?err=chua-cau-hinh");
  const state = randHex(12); const sig = await sign(env.SESSION_SECRET, "st." + state);
  const q = new URLSearchParams({ client_id: env.GOOGLE_CLIENT_ID, redirect_uri: origin + "/auth/google/callback", response_type: "code", scope: "openid email profile", state, prompt: "select_account" });
  return redirect("https://accounts.google.com/o/oauth2/v2/auth?" + q, { "set-cookie": cookie("nd_st", state + "." + sig, 600) });
}
