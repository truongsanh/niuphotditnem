import { cookie, redirect } from "../lib/auth.js";
export async function onRequestGet() {
  return redirect("/#/acc", { "set-cookie": cookie("nd_s", "", 0) });
}
