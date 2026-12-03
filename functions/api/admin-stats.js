import { json } from "../lib/auth.js";
import { adminUser } from "../lib/admin.js";
// GET: thống kê cho trang Quản trị – truy cập (Cloudflare Web Analytics), đề xuất robot chờ duyệt, robot chạy gần đây.
const HOSTS = ["niuphotdietnom.pages.dev", "niuphotditnem.pages.dev"];
const REPO = "truongsanh/niuphotditnem";
const VN = 7 * 3600e3;
const iso = (t) => new Date(t).toISOString().replace(/\.\d+Z$/, "Z");
function vnMidnight(ms) { const d = new Date(ms + VN); d.setUTCHours(0, 0, 0, 0); return d.getTime() - VN; }
function vnMonthStart(ms, back = 0) { const d = new Date(ms + VN); d.setUTCDate(1); d.setUTCHours(0, 0, 0, 0); d.setUTCMonth(d.getUTCMonth() - back); return d.getTime() - VN; }

async function cf(env, query, variables) {
  const r = await fetch("https://api.cloudflare.com/client/v4/graphql", { method: "POST", headers: { authorization: "Bearer " + env.CF_ANALYTICS_TOKEN, "content-type": "application/json" }, body: JSON.stringify({ query, variables }) });
  const j = await r.json();
  if (j.errors && j.errors.length) throw new Error(j.errors[0].message);
  return j.data.viewer.accounts[0];
}
const TOT = `tot:rumPageloadEventsAdaptiveGroups(limit:1,filter:$f){count sum{visits}}`;
async function traffic(env) {
  if (!env.CF_ANALYTICS_TOKEN || !env.CF_ACCOUNT_ID) return { err: "Chưa có khóa đọc số liệu truy cập trên web (CF_ANALYTICS_TOKEN)." };
  const now = Date.now(), d0 = vnMidnight(now), m0 = vnMonthStart(now), p0 = vnMonthStart(now, 1);
  const F = (a, b) => ({ AND: [{ datetime_geq: iso(a) }, { datetime_leq: iso(b) }, { requestHost_in: HOSTS }, { bot: 0 }] });
  const q = `query($acc:String!,$f:AccountRumPageloadEventsAdaptiveGroupsFilter_InputObject){viewer{accounts(filter:{accountTag:$acc}){${TOT}}}}`;
  const one = async (a, b) => { const x = await cf(env, q, { acc: env.CF_ACCOUNT_ID, f: F(a, b) }); const t = (x.tot || [{}])[0] || {}; return { views: t.count || 0, visits: (t.sum || {}).visits || 0 }; };
  const detail = `query($acc:String!,$f:AccountRumPageloadEventsAdaptiveGroupsFilter_InputObject){viewer{accounts(filter:{accountTag:$acc}){
    days:rumPageloadEventsAdaptiveGroups(limit:40,filter:$f,orderBy:[date_ASC]){count sum{visits} dimensions{date}}
    pages:rumPageloadEventsAdaptiveGroups(limit:10,filter:$f,orderBy:[count_DESC]){count dimensions{requestPath}}
    ctry:rumPageloadEventsAdaptiveGroups(limit:8,filter:$f,orderBy:[sum_visits_DESC]){sum{visits} dimensions{countryName}}
    dev:rumPageloadEventsAdaptiveGroups(limit:5,filter:$f,orderBy:[sum_visits_DESC]){sum{visits} dimensions{deviceType}}
    br:rumPageloadEventsAdaptiveGroups(limit:6,filter:$f,orderBy:[sum_visits_DESC]){sum{visits} dimensions{userAgentBrowser}}
    ref:rumPageloadEventsAdaptiveGroups(limit:8,filter:$f,orderBy:[sum_visits_DESC]){sum{visits} dimensions{refererHost}}}}}`;
  const sameDayPrev = Math.min(p0 + (now - m0), m0 - 1000);
  const [today, d7, month, prev, same, det] = await Promise.all([
    one(d0, now), one(d0 - 6 * 86400e3, now), one(m0, now),
    one(p0, m0 - 1000).catch(() => null), one(p0, sameDayPrev).catch(() => null),
    cf(env, detail, { acc: env.CF_ACCOUNT_ID, f: F(d0 - 29 * 86400e3, now) }).catch((e) => ({ _err: String(e.message || e) })),
  ]);
  return {
    today, d7, month, prev, same, month_no: new Date(m0 + VN + 86400e3).getUTCMonth() + 1, prev_no: new Date(p0 + VN + 86400e3).getUTCMonth() + 1,
    detail_err: det._err || null,
    days: (det.days || []).map((x) => ({ d: x.dimensions.date, views: x.count, visits: (x.sum || {}).visits || 0 })),
    pages: (det.pages || []).map((x) => ({ k: x.dimensions.requestPath, n: x.count })),
    ctry: (det.ctry || []).map((x) => ({ k: x.dimensions.countryName, n: x.sum.visits })),
    dev: (det.dev || []).map((x) => ({ k: x.dimensions.deviceType, n: x.sum.visits })),
    br: (det.br || []).map((x) => ({ k: x.dimensions.userAgentBrowser, n: x.sum.visits })),
    ref: (det.ref || []).map((x) => ({ k: x.dimensions.refererHost, n: x.sum.visits })).filter((x) => x.k && !HOSTS.includes(x.k)),
  };
}
async function gh(path) {
  const r = await fetch("https://api.github.com/" + path, { headers: { "user-agent": "niuphotdietnom-admin", accept: "application/vnd.github+json" } });
  if (!r.ok) throw new Error("GitHub " + r.status);
  return r.json();
}
async function robots() {
  const [prs, runs] = await Promise.all([gh(`repos/${REPO}/pulls?state=open&per_page=30`), gh(`repos/${REPO}/actions/runs?per_page=25`)]);
  return {
    prs: prs.map((p) => ({ n: p.number, t: p.title, url: p.html_url, branch: p.head.ref, at: p.created_at })),
    runs: runs.workflow_runs.map((r) => ({ name: r.name, st: r.status, ok: r.conclusion, at: r.created_at, url: r.html_url, ev: r.event })),
  };
}
export async function onRequestGet({ request, env }) {
  const a = await adminUser(request, env);
  if (!a.admin) return json({ ok: false, error: a.uid ? "forbidden" : "login" }, a.uid ? 403 : 401);
  const [t, r] = await Promise.allSettled([traffic(env), robots()]);
  return json({ ok: true, traffic: t.status === "fulfilled" ? t.value : { err: String(t.reason && t.reason.message || t.reason) }, robots: r.status === "fulfilled" ? r.value : { err: String(r.reason && r.reason.message || r.reason) } });
}
