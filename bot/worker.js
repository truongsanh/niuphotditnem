// Bot điều khiển Niu Phớt Diệt Nôm – chạy trên Cloudflare Workers (miễn phí, 24/7).
// 1) Đồng hồ hẹn giờ: gọi các robot GitHub Actions đúng giờ (thay lịch hẹn của GitHub vốn không chạy ổn định).
// 2) Nút bấm Telegram: chủ dự án bấm "📊 Báo cáo ngay"… -> bot gọi robot tương ứng, kết quả gửi về Telegram.
// Chỉ nhận lệnh từ đúng chat của chủ dự án (TG_CHAT). Khóa bí mật đặt bằng `wrangler secret put` trong workflow bot-deploy.yml.
import { DurableObject } from "cloudflare:workers";
import { sendPush } from "./push.js";
import { shopBot, hangDoi } from "./shop.js";
import { lgStart, lgCallback, lgTool, lgLeft } from "./lawgical.js";
const REPO = "truongsanh/niuphotditnem";

// Lịch hẹn (giờ UTC, Việt Nam = UTC+7) -> robot cần chạy. Phải khớp [triggers] crons trong wrangler.toml.
function jobsFor(cron, when) {
  const m = when.getUTCMinutes();
  if (cron === "8,23,38,53 * * * *") return m % 30 === 8 ? [["shop-sync.yml"]] : [["contrib-sync.yml"]];
  if (cron === "0 23 * * *") return [["daily-scan.yml"], ["enrich.yml"]];  // 6:00 sáng: văn bản + tư liệu
  if (cron === "0 10 * * *") return [["daily-report.yml"]];              // 17:00
  if (cron === "17 1 * * 1") return [["check-links.yml"]];               // 8:17 sáng thứ Hai
  return [];
}

// Nút bấm trên Telegram -> robot + lời đáp ngay
const BUTTONS = {
  "📊 Báo cáo ngay": ["daily-report.yml", { kieu: "theo-yeu-cau" }, "⏳ Đang lập báo cáo tổng hợp, khoảng 30 giây nữa sẽ có…"],
  "🔗 Kiểm tra link": ["check-links.yml", { luon_bao: "1" }, "⏳ Đang mở thử gần 500 link, khoảng 1 phút nữa sẽ có kết quả…"],
  "📥 Dữ liệu nghiên cứu": ["research-export.yml", {}, "⏳ Đang xuất dữ liệu khảo sát, thực nghiệm, đánh giá AI ra tệp CSV…"],
  "🛍 Cập nhật Shopee": ["shop-sync.yml", { thu_telegram: "true" }, "⏳ Đang đọc gian hàng Shopee và cập nhật Sách & dụng cụ…"],
  "📜 Quét văn bản": ["daily-scan.yml", {}, "⏳ Robot đang quét văn bản mới của Bộ Xây dựng. Có văn bản mới sẽ báo kèm link duyệt."],
  "📚 Tìm tư liệu": ["enrich.yml", {}, "⏳ Robot đang đọc Wikipedia tìm tư liệu mới cho các danh mục. Có kết quả sẽ báo kèm link duyệt."],
};
const ALIAS = { "/baocao": "📊 Báo cáo ngay", "/kiemtralink": "🔗 Kiểm tra link", "/shopee": "🛍 Cập nhật Shopee", "/quetvanban": "📜 Quét văn bản", "/nghiencuu": "📥 Dữ liệu nghiên cứu", "/tulieu": "📚 Tìm tư liệu" };
const KEYBOARD = { keyboard: [["📊 Báo cáo ngay"], ["🔗 Kiểm tra link", "🛍 Cập nhật Shopee"], ["➕ Thêm sản phẩm", "📜 Quét văn bản"], ["📚 Tìm tư liệu", "📥 Dữ liệu nghiên cứu"]], resize_keyboard: true, is_persistent: true };

async function dispatch(env, wf, inputs = {}) {
  let err = await dispatchOnce(env, wf, inputs);
  if (err && !/ 40[134]:/.test(err)) { await new Promise(r => setTimeout(r, 20000)); err = await dispatchOnce(env, wf, inputs); }   // lỗi tạm thời của GitHub: thử lại 1 lần sau 20 giây
  return err;
}
async function dispatchOnce(env, wf, inputs) {
  let r;
  try { r = await fetch(`https://api.github.com/repos/${REPO}/actions/workflows/${wf}/dispatches`, {
    method: "POST",
    headers: { "authorization": `Bearer ${env.GH_TOKEN}`, "accept": "application/vnd.github+json", "user-agent": "niuphotdietnom-bot", "content-type": "application/json" },
    body: JSON.stringify({ ref: "main", inputs }),
  }); } catch (e) { return "không kết nối được GitHub: " + String(e).slice(0, 100); }
  if (r.status === 204) return "";
  const t = (await r.text()).slice(0, 150);
  return `GitHub trả lỗi ${r.status}: ${t}` + (r.status === 401 ? "\n👉 Khóa GH_DISPATCH_TOKEN đã hết hạn hoặc bị thu hồi: tạo khóa mới trên GitHub rồi cập nhật secret GH_DISPATCH_TOKEN." : "");
}

async function tg(env, method, body) {
  return fetch(`https://api.telegram.org/bot${env.TG_TOKEN}/${method}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
}

export default {
  async scheduled(event, env, ctx) {
    if (event.cron === "8,23,38,53 * * * *") ctx.waitUntil(pushTick(env).catch(() => null));
    for (const [wf, inputs] of jobsFor(event.cron, new Date(event.scheduledTime))) {
      const err = await dispatch(env, wf, inputs || {});
      if (err) ctx.waitUntil(tg(env, "sendMessage", { chat_id: env.TG_CHAT, text: `⚠️ Bot hẹn giờ không gọi được robot ${wf}: ${err}` }));
    }
  },

  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname.startsWith("/research")) return research(request, env, url);
    if (url.pathname.startsWith("/c/")) return community(request, env, url);
    if (url.pathname === "/lawgical/cb") {          // Lawgical chuyển về sau khi chủ dự án đăng nhập + cho phép
      const r = await lgCallback(env, url);
      await tg(env, "sendMessage", { chat_id: env.TG_CHAT, text: r.ok ? "⚖️ Đã kết nối Lawgical. Robot quét văn bản sẽ dùng 1 lượt/ngày để đối chiếu văn bản lấy từ tin tức; bạn hỏi thêm bằng /luat <số hiệu hoặc từ khóa>. Xem lượt còn: /luatcon" : "❌ Chưa kết nối được Lawgical: " + r.error });
      return new Response(`<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><body style="font-family:sans-serif;padding:24px"><h2>${r.ok ? "✅ Đã kết nối Lawgical" : "❌ Chưa kết nối được"}</h2><p>${r.ok ? "Bạn có thể đóng trang này và quay lại Telegram." : String(r.error).replace(/</g, "&lt;")}</p>`, { headers: { "content-type": "text/html; charset=utf-8" } });
    }
    if (request.method === "GET") return new Response("Bot Niu Phớt Diệt Nôm đang chạy.", { headers: { "content-type": "text/plain; charset=utf-8" } });
    if (url.pathname !== "/tg" || request.headers.get("x-telegram-bot-api-secret-token") !== env.TG_SECRET) return new Response("forbidden", { status: 403 });
    let u; try { u = await request.json(); } catch { return new Response("ok"); }
    const msg = u.message;
    if (!msg || String(msg.chat?.id) !== String(env.TG_CHAT)) return new Response("ok");     // chỉ chủ dự án được ra lệnh
    const text = (msg.text || "").trim().split("@")[0];
    const kho = async (path, body) => (await env.RESEARCH_DO.get(env.RESEARCH_DO.idFromName("main")).fetch("https://do" + path, { method: "POST", body: JSON.stringify(body || {}) })).json();
    const sp = await shopBot((msg.text || msg.caption || "").trim(), kho, () => dispatch(env, "shop-sync.yml"), !!(BUTTONS[text] || ALIAS[text]));   // dán link Shopee / thêm, gỡ sản phẩm
    if (sp) { await tg(env, "sendMessage", { chat_id: env.TG_CHAT, text: sp.slice(0, 4000), disable_web_page_preview: true, reply_markup: KEYBOARD }); return new Response("ok"); }
    const mod = text.match(/^\/(duyet|tuchoi)\s+(\S+)/);
    if (mod) {                                  // /duyet <mã> hoặc /tuchoi <mã> – duyệt tài liệu cộng đồng
      const fm = /^[fa][0-9a-f]{11}$/.test(mod[2]);   // mã diễn đàn: f… (câu hỏi) hoặc a… (trả lời)
      const st = mod[1] === "duyet" ? "ok" : (fm ? "an" : "tu-choi");
      const r = await env.RESEARCH_DO.get(env.RESEARCH_DO.idFromName("main")).fetch(fm ? "https://do/f/status" : "https://do/i/status", { method: "POST", body: JSON.stringify({ id: mod[2], status: st }) });
      await tg(env, "sendMessage", { chat_id: env.TG_CHAT, text: r.ok ? (st === "ok" ? "✅ Đã duyệt tài liệu " + mod[2] + ". Tài liệu đã hiện trên web." : "🚫 Đã từ chối tài liệu " + mod[2] + ".") : "❌ Không tìm thấy mã " + mod[2] });
      return new Response("ok");
    }
    if (/^\/dsadmin\b/.test(text)) {            // /dsadmin – liệt kê quản trị viên
      const st0 = env.RESEARCH_DO.get(env.RESEARCH_DO.idFromName("main"));
      const r = await (await st0.fetch("https://do/a/stats")).json();
      const L = r.adminList || [];
      await tg(env, "sendMessage", { chat_id: env.TG_CHAT, text: L.length ? "🛡 Quản trị viên (" + L.length + "):\n" + L.map(a => "• " + (a.name || "(không tên)") + (a.email ? " · " + a.email : "") + " · từ " + String(a.since || "").slice(0, 10)).join("\n") + "\n\nThu hồi: /boadmin <email>" : "Chưa có quản trị viên nào. Chủ web vẫn duyệt bài được bằng /duyet và /tuchoi trong Telegram." });
      return new Response("ok");
    }
    const adm = text.match(/^\/(admin|boadmin)\s+(\S+)/);
    if (adm) {                                  // /admin <mã> cấp quyền quản trị · /boadmin <email> thu hồi
      const st = env.RESEARCH_DO.get(env.RESEARCH_DO.idFromName("main"));
      if (adm[1] === "admin") {
        const r = await (await st.fetch("https://do/a/grant", { method: "POST", body: JSON.stringify({ code: adm[2] }) })).json();
        await tg(env, "sendMessage", { chat_id: env.TG_CHAT, text: r.ok ? `🛡 Đã cấp quyền quản trị cho ${r.name || r.email}. Tải lại trang web để thấy mục Quản trị.` : "❌ Mã không đúng hoặc đã hết hạn. Bấm lại \"Nhận quyền quản trị\" trên web." });
      } else {
        await st.fetch("https://do/a/revoke", { method: "POST", body: JSON.stringify({ email: adm[2] }) });
        await tg(env, "sendMessage", { chat_id: env.TG_CHAT, text: "Đã thu hồi quyền quản trị của " + adm[2] });
      }
      return new Response("ok");
    }
    if (/^\/lawgical\b/.test(text)) {           // kết nối tài khoản Lawgical (1 lần, khóa tự gia hạn)
      let link = ""; try { link = await lgStart(env, url.origin); } catch (e) { link = ""; }
      await tg(env, "sendMessage", { chat_id: env.TG_CHAT, text: link ? "⚖️ Kết nối Lawgical cho bot: bấm link dưới, đăng nhập tài khoản Lawgical của bạn rồi bấm Cho phép (link dùng trong 60 phút).\n\n" + link : "❌ Lawgical chưa cho đăng ký kết nối, thử lại sau." });
      return new Response("ok");
    }
    if (/^\/luatcon\b/.test(text)) {
      const r = await lgLeft(env);
      await tg(env, "sendMessage", { chat_id: env.TG_CHAT, text: r.ok ? "⚖️ Lawgical:\n" + r.text.slice(0, 1500) : "❌ " + r.error });
      return new Response("ok");
    }
    const lq = text.match(/^\/luat\s+(.+)/s);
    if (lq) {                                    // /luat <số hiệu hoặc từ khóa> – tra Lawgical (1 lượt)
      const r = await lgTool(env, /\d+\/[\dA-ZĐa-zđ\-\/]+/.test(lq[1]) && lq[1].length < 40 ? "get_summary" : "search_legal_docs", /\d+\/[\dA-ZĐa-zđ\-\/]+/.test(lq[1]) && lq[1].length < 40 ? { query: lq[1].trim() } : { keywords: lq[1].trim() });
      await tg(env, "sendMessage", { chat_id: env.TG_CHAT, text: r.ok ? "⚖️ Lawgical – " + lq[1].trim() + "\n\n" + r.text.slice(0, 3500) : "❌ " + r.error });
      return new Response("ok");
    }
    const key = ALIAS[text] || text;
    if (BUTTONS[key]) {
      const [wf, inputs, reply] = BUTTONS[key];
      const err = await dispatch(env, wf, inputs);
      await tg(env, "sendMessage", { chat_id: env.TG_CHAT, text: err ? `❌ Chưa chạy được: ${err}` : reply, reply_markup: KEYBOARD });
    } else {
      await tg(env, "sendMessage", {
        chat_id: env.TG_CHAT, reply_markup: KEYBOARD,
        text: "🤖 Bot Niu Phớt Diệt Nôm\n\nBấm nút bên dưới:\n📊 Báo cáo ngay – báo cáo tổng hợp lúc này\n🔗 Kiểm tra link – mở thử mọi link trên web\n🛍 Cập nhật Shopee – lấy sản phẩm mới từ gian hàng\n➕ Thêm sản phẩm – hoặc dán thẳng link tiếp thị kèm tên\n📜 Quét văn bản – tìm văn bản mới của Bộ Xây dựng\n📥 Dữ liệu nghiên cứu – nhận tệp CSV khảo sát, thực nghiệm, đánh giá AI\n\nBáo cáo tự động vẫn gửi như cũ: 17h00 mỗi ngày, văn bản mới buổi sáng, link hỏng sáng thứ Hai.",
      });
    }
    return new Response("ok");
  },
};

// ---- 3) Kho dữ liệu khảo sát người dùng (khảo sát PL1, thực nghiệm PL3–4, đánh giá trợ lý AI) ----
// Trang web gửi bản ghi ẩn danh tới POST /research; lưu trong Durable Object (SQLite, gói miễn phí).
// Xuất: GET /research/export?key=TG_SECRET (workflow research-export.yml), đếm: GET /research/count.
const RS_KINDS = new Set(["survey", "task", "post", "ai"]);
const RS_ORIGIN = /^https:\/\/([a-z0-9-]+\.)?niuphot(ditnem|dietnom)\.pages\.dev$/;
async function research(request, env, url) {
  const origin = request.headers.get("origin") || "";
  const cors = RS_ORIGIN.test(origin) ? { "access-control-allow-origin": origin, "access-control-allow-methods": "POST, GET, OPTIONS", "access-control-allow-headers": "content-type", "vary": "origin" } : {};
  const out = (body, status = 200) => new Response(typeof body === "string" ? body : JSON.stringify(body), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...cors } });
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
  const stub = env.RESEARCH_DO.get(env.RESEARCH_DO.idFromName("main"));
  if (request.method === "GET" && url.pathname === "/research/count") return out(await (await stub.fetch("https://do/count")).text());
  if (request.method === "GET" && url.pathname === "/research/export") {
    if (!env.TG_SECRET || url.searchParams.get("key") !== env.TG_SECRET) return out({ ok: false }, 403);
    return out(await (await stub.fetch("https://do/all")).text());
  }
  if (request.method !== "POST" || url.pathname !== "/research") return out({ ok: false }, 404);
  if (!RS_ORIGIN.test(origin)) return out({ ok: false, error: "forbidden" }, 403);
  const raw = await request.text();
  if (raw.length > 12000) return out({ ok: false, error: "too_large" }, 413);
  let b; try { b = JSON.parse(raw); } catch { return out({ ok: false, error: "bad_json" }, 400); }
  if (!RS_KINDS.has(String(b.kind)) || typeof b.data !== "object" || !b.data) return out({ ok: false, error: "bad_kind" }, 400);
  const ip = request.headers.get("cf-connecting-ip") || "";
  const iph = [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(ip + "-niuphot")))].slice(0, 6).map(x => x.toString(16).padStart(2, "0")).join("");
  const now = new Date();
  const rec = { id: now.toISOString().replace(/[-:.TZ]/g, "").slice(0, 14) + "-" + crypto.randomUUID().slice(0, 8), kind: b.kind, ts: now.toISOString(),
    pid: String(b.pid || "").slice(0, 40), sid: String(b.sid || "").slice(0, 40), country: request.cf?.country || "",
    dev: /mobile/i.test(request.headers.get("user-agent") || "") ? "mobile" : "desktop", data: b.data };
  const r = await stub.fetch("https://do/add", { method: "POST", body: JSON.stringify({ iph, rec }) });
  return r.ok ? out({ ok: true, id: rec.id }) : out({ ok: false, error: "rate_limited" }, 429);
}
export class ResearchStore extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    this.sql.exec("CREATE TABLE IF NOT EXISTS rec (id TEXT PRIMARY KEY, kind TEXT, ts TEXT, iph TEXT, body TEXT)");
    this.sql.exec("CREATE TABLE IF NOT EXISTS users (uid TEXT PRIMARY KEY, provider TEXT, pid TEXT, name TEXT, email TEXT, avatar TEXT, created TEXT, last TEXT)");
    this.sql.exec("CREATE UNIQUE INDEX IF NOT EXISTS users_pid ON users (provider, pid)");
    this.sql.exec("CREATE TABLE IF NOT EXISTS admins (uid TEXT PRIMARY KEY, since TEXT)");
    this.sql.exec("CREATE TABLE IF NOT EXISTS claims (code TEXT PRIMARY KEY, uid TEXT, ts TEXT)");
    // Diễn đàn: câu hỏi (kind q) và sự kiện (kind ev); trả lời; lượt "hữu ích"; đăng ký quan tâm sự kiện
    this.sql.exec("CREATE TABLE IF NOT EXISTS fposts (id TEXT PRIMARY KEY, uid TEXT, kind TEXT, cat TEXT, title TEXT, body TEXT, status TEXT, created TEXT, ev_start TEXT, ev_end TEXT, ev_link TEXT, ev_place TEXT, ev_who TEXT, ev_rec TEXT)");
    this.sql.exec("CREATE TABLE IF NOT EXISTS fans (id TEXT PRIMARY KEY, pid TEXT, uid TEXT, body TEXT, status TEXT, created TEXT)");
    this.sql.exec("CREATE TABLE IF NOT EXISTS fmeta (k TEXT PRIMARY KEY, v TEXT)");
    this.sql.exec("CREATE TABLE IF NOT EXISTS flikes (tid TEXT, uid TEXT, PRIMARY KEY (tid, uid))");
    this.sql.exec("CREATE TABLE IF NOT EXISTS frsvp (eid TEXT, uid TEXT, PRIMARY KEY (eid, uid))");
    this.sql.exec("CREATE TABLE IF NOT EXISTS items (id TEXT PRIMARY KEY, uid TEXT, kind TEXT, cat TEXT, title TEXT, url TEXT, note TEXT, src TEXT, by TEXT, status TEXT, created TEXT)");
    // Thông báo đẩy: trình duyệt đã đăng ký (topics dạng ",vb,ev,fr,") + hàng đợi gửi (mỗi lượt báo thức gửi tối đa 40)
    this.sql.exec("CREATE TABLE IF NOT EXISTS psubs (endpoint TEXT PRIMARY KEY, p256dh TEXT, auth TEXT, uid TEXT, topics TEXT, created TEXT, fails INTEGER DEFAULT 0)");
    this.sql.exec("CREATE TABLE IF NOT EXISTS pqueue (id INTEGER PRIMARY KEY AUTOINCREMENT, endpoint TEXT, msg TEXT)");
  }
  // Báo thức của kho: gửi dần hàng đợi thông báo (giới hạn số yêu cầu mạng mỗi lượt của gói miễn phí)
  async alarm() {
    const rows = [...this.sql.exec("SELECT q.id, q.endpoint, q.msg, s.p256dh, s.auth FROM pqueue q LEFT JOIN psubs s ON s.endpoint = q.endpoint ORDER BY q.id LIMIT 40")];
    for (const r of rows) {
      this.sql.exec("DELETE FROM pqueue WHERE id = ?", r.id);
      if (!r.p256dh) continue;
      const st = await sendPush(this.env, r, JSON.parse(r.msg));
      if (st === 404 || st === 410) this.sql.exec("DELETE FROM psubs WHERE endpoint = ?", r.endpoint);
      else if (st >= 200 && st < 300) this.sql.exec("UPDATE psubs SET fails = 0 WHERE endpoint = ?", r.endpoint);
      else { this.sql.exec("UPDATE psubs SET fails = fails + 1 WHERE endpoint = ?", r.endpoint); this.sql.exec("DELETE FROM psubs WHERE endpoint = ? AND fails >= 5", r.endpoint); }
    }
    if ([...this.sql.exec("SELECT 1 FROM pqueue LIMIT 1")].length) await this.ctx.storage.setAlarm(Date.now() + 2000);
  }
  async pushQueue(subs, msg) {
    const m = JSON.stringify(msg);
    for (const s of subs) this.sql.exec("INSERT INTO pqueue (endpoint, msg) VALUES (?, ?)", s.endpoint, m);
    if (subs.length && !(await this.ctx.storage.getAlarm())) await this.ctx.storage.setAlarm(Date.now() + 200);
    return subs.length;
  }
  async push(p, request, J) {
    const b = request.method === "POST" ? await request.json().catch(() => ({})) : {};
    const meta = (k, v) => { if (v === undefined) return ([...this.sql.exec("SELECT v FROM fmeta WHERE k = ?", k)][0] || {}).v; this.sql.exec("INSERT OR REPLACE INTO fmeta (k, v) VALUES (?, ?)", k, String(v)); };
    const TOP = ["vb", "ev", "fr"];
    if (p === "/p/sub") {                        // đăng ký / đổi chủ đề nhận
      if (!/^https:\/\//.test(b.endpoint || "") || !b.p256dh || !b.auth) return J({ ok: false }, 400);
      const t = (b.topics || []).filter(x => TOP.includes(x) && (x !== "fr" || b.uid));
      const old = [...this.sql.exec("SELECT 1 FROM psubs WHERE endpoint = ?", b.endpoint)].length;
      if (!old && [...this.sql.exec("SELECT COUNT(*) AS n FROM psubs")][0].n >= 20000) return J({ ok: false, error: "full" }, 429);
      this.sql.exec("INSERT OR REPLACE INTO psubs (endpoint, p256dh, auth, uid, topics, created, fails) VALUES (?, ?, ?, ?, ?, ?, 0)",
        b.endpoint, String(b.p256dh).slice(0, 200), String(b.auth).slice(0, 100), b.uid || null, "," + t.join(",") + ",", new Date().toISOString());
      return J({ ok: true, topics: t });
    }
    if (p === "/p/unsub") { this.sql.exec("DELETE FROM psubs WHERE endpoint = ?", b.endpoint || ""); return J({ ok: true }); }
    if (p === "/p/get") {
      const r = [...this.sql.exec("SELECT topics, uid, fails FROM psubs WHERE endpoint = ?", b.endpoint || "")][0];
      return J({ ok: true, on: !!r, fails: r ? r.fails : 0, topics: r ? r.topics.split(",").filter(Boolean) : [] });
    }
    if (p === "/p/test") {
      const r = [...this.sql.exec("SELECT endpoint FROM psubs WHERE endpoint = ?", b.endpoint || "")];
      return J({ ok: !!r.length, n: await this.pushQueue(r, { title: "Niu Phớt Diệt Nôm", body: "🔔 Thông báo đã bật. Bạn sẽ nhận tin ngay cả khi đóng web :))", url: "/#/home", tag: "nd-test" }) });
    }
    if (p === "/p/topic") {                      // gửi cho mọi người đăng ký một chủ đề
      if (!TOP.includes(b.topic)) return J({ ok: false }, 400);
      return J({ ok: true, n: await this.pushQueue([...this.sql.exec("SELECT endpoint FROM psubs WHERE topics LIKE ?", "%," + b.topic + ",%")], b.msg) });
    }
    if (p === "/p/reply") {                      // có tin nhắn mới trong chủ đề -> báo người đã tham gia (không quá 1 lần/10 phút mỗi người mỗi chủ đề)
      const post = [...this.sql.exec("SELECT id, uid, title FROM fposts WHERE id = ?", b.pid || "")][0];
      if (!post || post.id === "f00000000000") return J({ ok: true, n: 0 });
      const uids = new Set([post.uid, ...[...this.sql.exec("SELECT DISTINCT uid FROM fans WHERE pid = ?", post.id)].map(r => r.uid)].filter(u => u && u !== b.by && !u.startsWith("bot-")));
      const now = Date.now(), subs = [];
      for (const u of uids) {
        const k = "pr:" + u + ":" + post.id;
        if (now - Number(meta(k) || 0) < 600e3) continue;
        const s = [...this.sql.exec("SELECT endpoint FROM psubs WHERE uid = ? AND topics LIKE '%,fr,%'", u)];
        if (s.length) { meta(k, now); subs.push(...s); }
      }
      return J({ ok: true, n: await this.pushQueue(subs, { title: "💬 " + post.title, body: (b.name ? b.name + ": " : "") + String(b.text || "").slice(0, 140), url: "/#/forum/" + post.id, tag: "nd-f-" + post.id }) });
    }
    if (p === "/p/events") {                     // nhắc sự kiện sắp diễn ra (trong 90 phút tới) cho người bấm Quan tâm
      const now = Date.now(); let n = 0;
      for (const e of [...this.sql.exec("SELECT id, title, ev_start FROM fposts WHERE kind = 'ev' AND status = 'ok' AND ev_start > ?", new Date(now - 86400e3).toISOString().slice(0, 10))]) {
        const s = String(e.ev_start || ""), t = Date.parse(s.replace(" ", "T") + (s.length <= 16 ? ":00+07:00" : ""));
        if (!(t > now && t - now <= 90 * 60e3) || meta("pe:" + e.id)) continue;
        meta("pe:" + e.id, now);
        const subs = [...this.sql.exec("SELECT s.endpoint FROM frsvp r JOIN psubs s ON s.uid = r.uid WHERE r.eid = ? AND s.topics LIKE '%,ev,%'", e.id)];
        n += await this.pushQueue(subs, { title: "⏰ Sắp bắt đầu: " + e.title, body: "Sự kiện bạn quan tâm bắt đầu lúc " + s.slice(11, 16) + ". Bấm để xem link tham gia.", url: "/#/forum/" + e.id, tag: "nd-ev-" + e.id });
      }
      return J({ ok: true, n });
    }
    if (p === "/p/meta") { if (b.v !== undefined) meta(b.k, b.v); return J({ ok: true, v: meta(b.k) || "" }); }
    if (p === "/p/stats") return J({ ok: true, n: [...this.sql.exec("SELECT COUNT(*) AS n FROM psubs")][0].n, users: [...this.sql.exec("SELECT COUNT(DISTINCT uid) AS n FROM psubs WHERE uid IS NOT NULL")][0].n, queue: [...this.sql.exec("SELECT COUNT(*) AS n FROM pqueue")][0].n, alarm: await this.ctx.storage.getAlarm() });
    return J({ ok: false }, 404);
  }
  async fetch(request) {
    const p = new URL(request.url).pathname;
    if (p === "/add") {
      const { iph, rec } = await request.json();
      const n = this.sql.exec("SELECT COUNT(*) AS n FROM rec WHERE iph = ? AND ts > ?", iph, new Date(Date.now() - 3600e3).toISOString()).one().n;
      if (n >= 60) return new Response("limit", { status: 429 });   // tối đa 60 bản ghi/giờ mỗi người (chống spam)
      this.sql.exec("INSERT INTO rec (id, kind, ts, iph, body) VALUES (?, ?, ?, ?, ?)", rec.id, rec.kind, rec.ts, iph, JSON.stringify(rec));
      return new Response("ok");
    }
    if (p === "/count") {
      const c = {}; for (const r of this.sql.exec("SELECT kind, COUNT(*) AS n FROM rec GROUP BY kind")) c[r.kind] = r.n;
      return new Response(JSON.stringify({ ok: true, store: true, counts: c }));
    }
    const J = (o, st = 200) => new Response(JSON.stringify(o), { status: st, headers: { "content-type": "application/json" } });
    if (p.startsWith("/s/")) return J(hangDoi(this.sql, p, await request.json().catch(() => ({}))));   // hàng đợi thêm / gỡ sản phẩm
    const rnd = () => crypto.randomUUID().replace(/-/g, "").slice(0, 16);
    const now = () => new Date().toISOString();
    if (p === "/u/upsert") {
      const b = await request.json();
      const ex = [...this.sql.exec("SELECT uid FROM users WHERE provider = ? AND pid = ?", b.provider, b.pid)][0];
      if (ex) { this.sql.exec("UPDATE users SET name = ?, email = ?, avatar = ?, last = ? WHERE uid = ?", b.name || "", b.email || "", b.avatar || "", now(), ex.uid); return J({ ok: true, uid: ex.uid, new: false }); }
      const uid = rnd();
      this.sql.exec("INSERT INTO users (uid, provider, pid, name, email, avatar, created, last) VALUES (?, ?, ?, ?, ?, ?, ?, ?)", uid, b.provider, b.pid, b.name || "", b.email || "", b.avatar || "", now(), now());
      const total = [...this.sql.exec("SELECT COUNT(*) AS n FROM users")][0].n;
      return J({ ok: true, uid, new: true, provider: b.provider, name: b.name, email: b.email, total });
    }
    if (p === "/u/get") {
      const uid = new URL(request.url).searchParams.get("uid") || "";
      const u = [...this.sql.exec("SELECT uid, provider, name, email, avatar, created FROM users WHERE uid = ?", uid)][0];
      if (u) u.admin = [...this.sql.exec("SELECT uid FROM admins WHERE uid = ?", uid)].length > 0;
      return J(u ? { ok: true, user: u } : { ok: false, user: null });
    }
    if (p === "/u/delete") {
      const b = await request.json();
      if (!b.uid) return J({ ok: false }, 400);
      this.sql.exec("DELETE FROM items WHERE uid = ?", b.uid);
      this.sql.exec("DELETE FROM users WHERE uid = ?", b.uid);
      return J({ ok: true });
    }
    if (p === "/i/add") {
      const b = await request.json();
      if (!b.uid) return J({ ok: false, error: "login" }, 401);
      const id = rnd();
      this.sql.exec("INSERT INTO items (id, uid, kind, cat, title, url, note, src, by, status, created) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'cho', ?)", id, b.uid, String(b.kind || "tai-lieu").slice(0, 20), String(b.cat || "").slice(0, 40), String(b.title || "").slice(0, 200), String(b.url || "").slice(0, 400), String(b.note || "").slice(0, 2000), String(b.src || "").slice(0, 300), String(b.by || "").slice(0, 100), now());
      return J({ ok: true, id });
    }
    if (p === "/i/list") {
      const cat = new URL(request.url).searchParams.get("cat") || "";
      const rows = [...this.sql.exec("SELECT id, kind, cat, title, url, note, src, by, created FROM items WHERE status = 'ok' AND (? = '' OR cat = ?) ORDER BY created DESC LIMIT 200", cat, cat)];
      return J({ ok: true, items: rows });
    }
    if (p === "/i/mine") {
      const uid = new URL(request.url).searchParams.get("uid") || "";
      return J({ ok: true, items: [...this.sql.exec("SELECT id, kind, cat, title, url, status, created FROM items WHERE uid = ? ORDER BY created DESC LIMIT 200", uid)] });
    }
    if (p === "/i/status") {
      const b = await request.json();
      const n = [...this.sql.exec("SELECT COUNT(*) AS n FROM items WHERE id = ?", b.id)][0].n;
      if (!n) return J({ ok: false }, 404);
      this.sql.exec("UPDATE items SET status = ? WHERE id = ?", b.status, b.id);
      return J({ ok: true });
    }
    if (p === "/i/delete") {
      const b = await request.json();
      this.sql.exec("DELETE FROM items WHERE id = ? AND uid = ?", b.id, b.uid);
      return J({ ok: true });
    }
    if (p === "/a/claim") {
      const b = await request.json();
      const u = [...this.sql.exec("SELECT uid, name, email, provider FROM users WHERE uid = ?", b.uid || "")][0];
      if (!u) return J({ ok: false }, 404);
      this.sql.exec("DELETE FROM claims WHERE ts < ?", new Date(Date.now() - 3600e3).toISOString());
      const code = String(100000 + Math.floor(Math.random() * 900000));
      this.sql.exec("INSERT OR REPLACE INTO claims (code, uid, ts) VALUES (?, ?, ?)", code, u.uid, now());
      return J({ ok: true, code, user: u });
    }
    if (p === "/a/grant") {
      const b = await request.json();
      const c = [...this.sql.exec("SELECT uid FROM claims WHERE code = ? AND ts > ?", String(b.code || ""), new Date(Date.now() - 3600e3).toISOString())][0];
      if (!c) return J({ ok: false }, 404);
      this.sql.exec("INSERT OR REPLACE INTO admins (uid, since) VALUES (?, ?)", c.uid, now());
      this.sql.exec("DELETE FROM claims WHERE code = ?", String(b.code));
      const u = [...this.sql.exec("SELECT name, email FROM users WHERE uid = ?", c.uid)][0] || {};
      return J({ ok: true, name: u.name || "", email: u.email || "" });
    }
    if (p === "/a/revoke") {
      const b = await request.json();
      if (b.uid) this.sql.exec("DELETE FROM admins WHERE uid = ?", String(b.uid));
      else this.sql.exec("DELETE FROM admins WHERE uid IN (SELECT uid FROM users WHERE email = ?)", String(b.email || ""));
      return J({ ok: true });
    }
    if (p === "/a/pending") {
      return J({ ok: true, items: [...this.sql.exec("SELECT i.id, i.kind, i.cat, i.title, i.url, i.note, i.src, i.by, i.status, i.created, u.name AS uname, u.email AS uemail FROM items i LEFT JOIN users u ON u.uid = i.uid ORDER BY CASE i.status WHEN 'cho' THEN 0 ELSE 1 END, i.created DESC LIMIT 200")] });
    }
    if (p === "/a/stats") {
      const one = (q) => [...this.sql.exec(q)][0].n;
      return J({ ok: true, users: one("SELECT COUNT(*) AS n FROM users"), admins: one("SELECT COUNT(*) AS n FROM admins"),
        pending: one("SELECT COUNT(*) AS n FROM items WHERE status = 'cho'"), approved: one("SELECT COUNT(*) AS n FROM items WHERE status = 'ok'"), rejected: one("SELECT COUNT(*) AS n FROM items WHERE status = 'tu-choi'"),
        research: one("SELECT COUNT(*) AS n FROM rec"),
        recent: [...this.sql.exec("SELECT uid, name, email, provider, created, last, (SELECT 1 FROM admins a WHERE a.uid = users.uid) AS adm FROM users ORDER BY created DESC LIMIT 30")],
        adminList: [...this.sql.exec("SELECT a.uid, a.since, u.name, u.email, u.provider FROM admins a LEFT JOIN users u ON u.uid = a.uid ORDER BY a.since")] });
    }
    if (p.startsWith("/f/")) return this.forum(p, request, J, rnd, now);
    if (p.startsWith("/p/")) return this.push(p, request, J);
    if (p === "/all") return new Response("[" + [...this.sql.exec("SELECT body FROM rec ORDER BY ts")].map(r => r.body).join(",") + "]");
    return new Response("not found", { status: 404 });
  }
  forumSeed() {
    if ([...this.sql.exec("SELECT 1 FROM fmeta WHERE k = 'seed1'")].length) return;
    const B = "bot-niuphot", t0 = Date.now() - 6 * 3600e3; let i = 0;
    const ts = () => new Date(t0 + (i++) * 7 * 60e3).toISOString();
    this.sql.exec("INSERT OR IGNORE INTO users (uid, provider, pid, name, email, avatar, created, last) VALUES (?, 'bot', ?, ?, '', '', ?, ?)", B, B, "Trợ lý Niu Phớt", ts(), ts());
    const post = (id, cat, title) => this.sql.exec("INSERT OR IGNORE INTO fposts (id, uid, kind, cat, title, body, status, created) VALUES (?, ?, ?, ?, ?, '', 'ok', ?)", id, B, id === "f00000000000" ? "room" : "q", cat, title, ts());
    const msg = (pid, body) => this.sql.exec("INSERT INTO fans (id, pid, uid, body, status, created) VALUES (?, ?, ?, ?, 'ok', ?)", "a" + crypto.randomUUID().replace(/-/g, "").slice(0, 11), pid, B, body, ts());
    post("f00000000000", "", "Trao đổi chung");
    msg("f00000000000", "Chào mọi người 👋 Mình là Trợ lý Niu Phớt – trợ lý AI của web. Đây là phòng trò chuyện chung: hỏi nhanh, chia sẻ kinh nghiệm học tập, đồ án, công việc kiến trúc.");
    msg("f00000000000", "Muốn bàn sâu một vấn đề thì bấm \"＋ Chủ đề mới\" ở hộp giữa, mọi người sẽ vào trao đổi riêng chủ đề đó. Các buổi talk, workshop sắp tới nằm ở hộp bên phải.");
    msg("f00000000000", "Mình là AI nên có thể sai – với số liệu quy chuẩn, mọi người luôn đối chiếu văn bản gốc ở danh mục 2 nhé. Làm quen chút: bạn đang học hay làm ở mảng nào – nhà ở, công trình công cộng, quy hoạch hay nội thất? 😊");
    const T = [
      ["f00000000001", "do-an", "Chọn đề tài đồ án tốt nghiệp: bắt đầu từ đâu?", [
        "Mở chủ đề cho các bạn sắp làm đồ án tốt nghiệp. Gợi ý 3 bước mình hay thấy hiệu quả: (1) chọn loại công trình gắn với một nhu cầu có thật; (2) chọn khu đất có thể đến khảo sát; (3) gom sớm các quy chuẩn, tiêu chuẩn liên quan đến loại công trình đó.",
        "Ở web, vào Tra cứu → danh mục 1 → chọn nhóm công trình là thấy nguyên lý, văn bản và giáo trình của nhóm đó. Danh mục 4 có đồ án tham khảo.",
        "Bạn đang chọn đề tài gì, vướng ở khâu nào? Cứ chia sẻ, mọi người cùng góp ý."]],
      ["f00000000002", "van-ban", "QCVN 06:2022/BXD – những chỗ hay vướng khi làm đồ án", [
        "QCVN 06:2022/BXD là quy chuẩn về an toàn cháy cho nhà và công trình, có Sửa đổi 1:2023 ban hành kèm Thông tư 09/2023/TT-BXD. Khi dùng nhớ đọc cả bản sửa đổi.",
        "Những phần sinh viên hay phải xem lại: số lượng và bố trí lối ra thoát nạn, chiều dài đường thoát nạn, loại buồng thang bộ, khoảng cách giữa các nhà. Con số cụ thể phụ thuộc nhóm nguy hiểm cháy theo công năng – nên tra đúng bảng trong văn bản gốc.",
        "Ai từng bị thầy cô sửa phần thoát nạn thì chia sẻ kinh nghiệm cho mọi người với nhé."]],
      ["f00000000003", "the-loai", "Nhà phố thông gió tự nhiên: giếng trời đặt ở đâu?", [
        "Nhà phố ống ở Việt Nam thường sâu và hẹp, nên giếng trời và khoảng thông tầng gần như là \"phổi\" của ngôi nhà.",
        "Vài nguyên tắc chung: tạo đường gió xuyên suốt từ mặt tiền tới giếng trời; giếng trời thường đặt giữa nhà hoặc gần thang để vừa lấy sáng vừa hút gió nóng lên cao; có mái che mưa nhưng vẫn thoát được khí nóng.",
        "Mọi người đã thử phương án nào – giếng trời giữa nhà, cuối nhà hay kết hợp với thang?"]],
      ["f00000000004", "cong-nghe", "Revit, SketchUp hay Rhino cho sinh viên năm 2–3?", [
        "Câu hỏi muôn thuở 😄 Mỗi phần mềm mạnh một kiểu: SketchUp dựng ý tưởng nhanh; Revit theo hướng BIM, ra hồ sơ kỹ thuật; Rhino (kèm Grasshopper) mạnh về hình khối tự do và thiết kế tham số.",
        "Bạn đang dùng phần mềm nào cho đồ án, và trường bạn yêu cầu gì?"]],
      ["f00000000005", "vat-lieu", "Vật liệu địa phương cho nhà ở nông thôn", [
        "Chủ đề cho ai quan tâm vật liệu địa phương: tre, đất, gạch không nung, đá ong… Ưu điểm là rẻ, sẵn có, hợp khí hậu; khó khăn là độ bền, bảo trì và thợ có tay nghề.",
        "Ai đã gặp công trình thực tế dùng vật liệu địa phương thì chia sẻ ảnh hoặc kinh nghiệm với nhé (nhớ ghi nguồn ảnh)."]]];
    for (const [id, cat, title, ms] of T) { post(id, cat, title); for (const m of ms) msg(id, m); }
    this.sql.exec("INSERT INTO fmeta (k, v) VALUES ('seed1', ?)", new Date().toISOString());
  }

  async forum(p, request, J, rnd, now) {
    const q = new URL(request.url).searchParams;
    const b = request.method === "POST" ? await request.json().catch(() => ({})) : {};
    this.forumSeed();
    const isAdm = (uid) => !!uid && [...this.sql.exec("SELECT 1 FROM admins WHERE uid = ?", uid)].length > 0;
    const S = (v, n) => String(v || "").trim().slice(0, n);
    const postCols = "p.id, p.kind, p.cat, p.title, p.body, p.status, p.created, p.ev_start, p.ev_end, p.ev_link, p.ev_place, p.ev_who, p.ev_rec, u.name AS uname, u.avatar AS uavatar, (p.uid LIKE 'bot-%') AS isbot, " +
      "(SELECT MAX(a.created) FROM fans a WHERE a.pid = p.id AND a.status = 'ok') AS lastm, (SELECT COUNT(*) FROM fans a WHERE a.pid = p.id AND a.status = 'ok') AS nans, (SELECT COUNT(*) FROM flikes l WHERE l.tid = p.id) AS nlike, (SELECT COUNT(*) FROM frsvp r WHERE r.eid = p.id) AS nrsvp";
    if (p === "/f/list") {
      const kind = q.get("kind") === "ev" ? "ev" : "q", cat = q.get("cat") || "", lim = Math.min(+q.get("limit") || 30, 100);
      const order = kind === "ev" ? "p.ev_start DESC" : "COALESCE(lastm, p.created) DESC";
      return J({ ok: true, items: [...this.sql.exec(`SELECT ${postCols} FROM fposts p LEFT JOIN users u ON u.uid = p.uid WHERE p.kind = ? AND p.status = 'ok' AND (? = '' OR p.cat = ?) ORDER BY ${order} LIMIT ?`, kind, cat, cat, lim)] });
    }
    if (p === "/f/get") {
      const id = q.get("id") || "", uid = q.get("uid") || "";
      const post = [...this.sql.exec(`SELECT ${postCols} FROM fposts p LEFT JOIN users u ON u.uid = p.uid WHERE p.id = ? AND (p.status = 'ok' OR p.uid = ?)`, id, uid)][0];
      if (!post) return J({ ok: false }, 404);
      const ans = [...this.sql.exec("SELECT a.id, a.body, a.created, a.status, u.name AS uname, u.avatar AS uavatar, (SELECT 1 FROM admins x WHERE x.uid = a.uid) AS expert, (SELECT COUNT(*) FROM flikes l WHERE l.tid = a.id) AS nlike FROM fans a LEFT JOIN users u ON u.uid = a.uid WHERE a.pid = ? AND (a.status = 'ok' OR a.uid = ?) ORDER BY nlike DESC, a.created", id, uid)];
      const mine = uid ? { liked: [...this.sql.exec("SELECT tid FROM flikes WHERE uid = ?", uid)].map(r => r.tid), rsvp: [...this.sql.exec("SELECT 1 FROM frsvp WHERE eid = ? AND uid = ?", id, uid)].length > 0 } : {};
      return J({ ok: true, post, answers: ans, mine });
    }
    if (p === "/f/add") {
      if (!b.uid) return J({ ok: false, error: "login" }, 401);
      const kind = b.kind === "ev" ? "ev" : "q", adm = isAdm(b.uid);
      if (kind === "ev" && !adm) return J({ ok: false, error: "forbidden" }, 403);
      const n = [...this.sql.exec("SELECT COUNT(*) AS n FROM fposts WHERE uid = ? AND created > ?", b.uid, new Date(Date.now() - 3600e3).toISOString())][0].n;
      if (n >= 10 && !adm) return J({ ok: false, error: "limit" }, 429);
      const id = "f" + rnd().slice(0, 11), st = "ok";   // chủ đề hiện ngay; quản trị viên ẩn được
      this.sql.exec("INSERT INTO fposts (id, uid, kind, cat, title, body, status, created, ev_start, ev_end, ev_link, ev_place, ev_who, ev_rec) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
        id, b.uid, kind, S(b.cat, 40), S(b.title, 200), S(b.body, 5000), st, now(), S(b.ev_start, 30), S(b.ev_end, 30), S(b.ev_link, 400), S(b.ev_place, 200), S(b.ev_who, 300), S(b.ev_rec, 400));
      return J({ ok: true, id, status: st });
    }
    if (p === "/f/edit") {                       // quản trị viên sửa sự kiện (thêm link ghi hình…)
      if (!isAdm(b.uid)) return J({ ok: false, error: "forbidden" }, 403);
      for (const f of ["title", "body", "cat", "ev_start", "ev_end", "ev_link", "ev_place", "ev_who", "ev_rec"]) if (f in b) this.sql.exec(`UPDATE fposts SET ${f} = ? WHERE id = ?`, S(b[f], f === "body" ? 5000 : 400), b.id);
      return J({ ok: true });
    }
    if (p === "/f/answer") {
      if (!b.uid) return J({ ok: false, error: "login" }, 401);
      const post = [...this.sql.exec("SELECT id, title, uid FROM fposts WHERE id = ? AND status = 'ok'", b.pid || "")][0];
      if (!post) return J({ ok: false }, 404);
      const body = S(b.body, 2000); if (body.length < 1) return J({ ok: false, error: "body" }, 400);
      const adm = isAdm(b.uid), k = [...this.sql.exec("SELECT COUNT(*) AS n FROM fans WHERE uid = ? AND created > ?", b.uid, new Date(Date.now() - 300e3).toISOString())][0].n;
      if (k >= 20 && !adm) return J({ ok: false, error: "limit" }, 429);
      const id = "a" + rnd().slice(0, 11), st = "ok";      // tin nhắn hiện ngay như nhóm chat
      this.sql.exec("INSERT INTO fans (id, pid, uid, body, status, created) VALUES (?, ?, ?, ?, ?, ?)", id, post.id, b.uid, body, st, now());
      return J({ ok: true, id, status: st, title: post.title });
    }
    if (p === "/f/msgs") {                       // tin nhắn của phòng chung / một chủ đề, cũ → mới
      const pid = q.get("pid") || "", uid = q.get("uid") || "", after = q.get("after") || "";
      const rows = [...this.sql.exec("SELECT a.id, a.body, a.created, (a.uid LIKE 'bot-%') AS isbot, (a.uid = ?) AS mine, u.name AS uname, u.avatar AS uavatar, (SELECT 1 FROM admins x WHERE x.uid = a.uid) AS expert FROM fans a LEFT JOIN users u ON u.uid = a.uid WHERE a.pid = ? AND a.status = 'ok' AND a.created > ? ORDER BY a.created DESC LIMIT 120", uid, pid, after)].reverse();
      return J({ ok: true, items: rows });
    }
    if (p === "/f/like") {
      if (!b.uid || !b.id) return J({ ok: false }, 400);
      const had = [...this.sql.exec("SELECT 1 FROM flikes WHERE tid = ? AND uid = ?", b.id, b.uid)].length;
      if (had) this.sql.exec("DELETE FROM flikes WHERE tid = ? AND uid = ?", b.id, b.uid); else this.sql.exec("INSERT INTO flikes (tid, uid) VALUES (?, ?)", b.id, b.uid);
      return J({ ok: true, liked: !had, n: [...this.sql.exec("SELECT COUNT(*) AS n FROM flikes WHERE tid = ?", b.id)][0].n });
    }
    if (p === "/f/rsvp") {
      if (!b.uid || !b.id) return J({ ok: false }, 400);
      const had = [...this.sql.exec("SELECT 1 FROM frsvp WHERE eid = ? AND uid = ?", b.id, b.uid)].length;
      if (had) this.sql.exec("DELETE FROM frsvp WHERE eid = ? AND uid = ?", b.id, b.uid); else this.sql.exec("INSERT INTO frsvp (eid, uid) VALUES (?, ?)", b.id, b.uid);
      return J({ ok: true, on: !had, n: [...this.sql.exec("SELECT COUNT(*) AS n FROM frsvp WHERE eid = ?", b.id)][0].n });
    }
    if (p === "/f/mine") {
      const uid = q.get("uid") || "";
      return J({ ok: true, posts: [...this.sql.exec("SELECT id, kind, title, status, created FROM fposts WHERE uid = ? ORDER BY created DESC LIMIT 50", uid)],
        answers: [...this.sql.exec("SELECT a.id, a.pid, a.status, a.created, p.title FROM fans a LEFT JOIN fposts p ON p.id = a.pid WHERE a.uid = ? ORDER BY a.created DESC LIMIT 50", uid)],
        rsvp: [...this.sql.exec("SELECT p.id, p.title, p.ev_start FROM frsvp r JOIN fposts p ON p.id = r.eid WHERE r.uid = ? ORDER BY p.ev_start", uid)] });
    }
    if (p === "/f/pending") {
      return J({ ok: true, posts: [...this.sql.exec(`SELECT ${postCols}, u.email AS uemail FROM fposts p LEFT JOIN users u ON u.uid = p.uid WHERE p.status = 'cho' ORDER BY p.created`)],
        answers: [...this.sql.exec("SELECT a.id, a.pid, a.body, a.created, u.name AS uname, u.email AS uemail, p.title FROM fans a LEFT JOIN users u ON u.uid = a.uid LEFT JOIN fposts p ON p.id = a.pid WHERE a.status = 'cho' ORDER BY a.created")] });
    }
    if (p === "/f/status") {                     // duyệt / ẩn / xóa: id bắt đầu bằng f (bài) hoặc a (trả lời)
      const id = S(b.id, 20), st = ["ok", "an", "xoa"].includes(b.status) ? b.status : "an", tb = id.startsWith("a") ? "fans" : "fposts";
      const n = [...this.sql.exec(`SELECT COUNT(*) AS n FROM ${tb} WHERE id = ?`, id)][0].n;
      if (!n) return J({ ok: false }, 404);
      if (st === "xoa") { this.sql.exec(`DELETE FROM ${tb} WHERE id = ?`, id); if (tb === "fposts") this.sql.exec("DELETE FROM fans WHERE pid = ?", id); }
      else this.sql.exec(`UPDATE ${tb} SET status = ? WHERE id = ?`, st, id);
      return J({ ok: true });
    }
    if (p === "/f/stats") {
      const one = (x) => [...this.sql.exec(x)][0].n;
      return J({ ok: true, q: one("SELECT COUNT(*) AS n FROM fposts WHERE kind = 'q' AND status = 'ok'"), ev: one("SELECT COUNT(*) AS n FROM fposts WHERE kind = 'ev' AND status = 'ok'"),
        ans: one("SELECT COUNT(*) AS n FROM fans WHERE status = 'ok'"), pending: one("SELECT COUNT(*) AS n FROM fposts WHERE status = 'cho'") + one("SELECT COUNT(*) AS n FROM fans WHERE status = 'cho'") });
    }
    return J({ ok: false }, 404);
  }
}

// ---- Thông báo đẩy theo lịch: văn bản mới trên web + nhắc sự kiện sắp diễn ra ----
const SITE = "https://niuphotdietnom.pages.dev";
async function pushTick(env) {
  const stub = env.RESEARCH_DO.get(env.RESEARCH_DO.idFromName("main"));
  const call = async (path, body) => (await stub.fetch("https://do" + path, { method: "POST", body: JSON.stringify(body || {}) })).json();
  await call("/p/events");
  const ver = (await (await fetch(SITE + "/version.txt", { cf: { cacheTtl: 0 } })).text()).trim().slice(0, 40);
  if (!ver || (await call("/p/meta", { k: "ver" })).v === ver) return;
  const d = await (await fetch(SITE + "/data.json?v=" + ver)).json();
  const regs = d.regs || [], ids = regs.map(r => r.id), seen = (await call("/p/meta", { k: "regs" })).v;
  await call("/p/meta", { k: "ver", v: ver });
  await call("/p/meta", { k: "regs", v: JSON.stringify(ids) });
  if (!seen) return;                            // lần đầu: chỉ ghi nhớ danh sách, không báo
  const old = new Set(JSON.parse(seen)), fresh = regs.filter(r => !old.has(r.id));
  if (!fresh.length) return;
  const body = fresh.slice(0, 3).map(r => r.c + (r.n ? " – " + r.n : "")).join("\n").slice(0, 220) + (fresh.length > 3 ? `\n… và ${fresh.length - 3} văn bản khác` : "");
  await call("/p/topic", { topic: "vb", msg: { title: `📜 Có ${fresh.length} văn bản mới trên Niu Phớt`, body, url: "/#/regs", tag: "nd-vb" } });
}

// ---- 4) Tài khoản người dùng và tài liệu cộng đồng ----
// Chỉ trang web (Pages Functions) gọi, kèm khóa x-rs-key. Lưu trong cùng kho Durable Object.
// Đăng ký mới -> báo Telegram. Tài liệu mới -> báo Telegram kèm lệnh /duyet <mã> hoặc /tuchoi <mã>.
async function community(request, env, url) {
  const json = (o, st = 200) => new Response(JSON.stringify(o), { status: st, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });
  if (!env.RS_KEY || request.headers.get("x-rs-key") !== env.RS_KEY) return json({ ok: false, error: "forbidden" }, 403);
  const stub = env.RESEARCH_DO.get(env.RESEARCH_DO.idFromName("main"));
  const call = async (path, body) => (await stub.fetch("https://do" + path, { method: body ? "POST" : "GET", body: body ? JSON.stringify(body) : undefined })).json();
  const body = request.method === "POST" ? await request.json().catch(() => ({})) : {};
  const p = url.pathname, q = url.searchParams;
  if (request.method === "POST" && p === "/c/user") {
    const r = await call("/u/upsert", body);
    if (r.new) await tg(env, "sendMessage", { chat_id: env.TG_CHAT, text: `👤 Người đăng ký mới\n${r.name || "(không tên)"}${r.email ? " · " + r.email : ""}\nĐăng nhập bằng: ${r.provider === "google" ? "Gmail" : "Facebook"}\nTổng số tài khoản: ${r.total}` });
    return json({ ok: true, uid: r.uid });
  }
  if (request.method === "GET" && p === "/c/user") return json(await call("/u/get?uid=" + encodeURIComponent(q.get("uid") || "")));
  if (request.method === "POST" && p === "/c/item") {
    const r = await call("/i/add", body);
    if (r.ok) await tg(env, "sendMessage", { chat_id: env.TG_CHAT, text: `📚 Tài liệu cộng đồng mới chờ duyệt\nMã: ${r.id}\nDanh mục: ${body.cat || "-"} · loại: ${body.kind || "tài liệu"}\nTiêu đề: ${body.title}\nNgười gửi: ${body.by || "-"}\nLink: ${body.url || "(không có)"}\n\nDuyệt: /duyet ${r.id}\nTừ chối: /tuchoi ${r.id}` });
    return json(r);
  }
  if (request.method === "GET" && p === "/c/items") return json(await call("/i/list?cat=" + encodeURIComponent(q.get("cat") || "")));
  if (request.method === "GET" && p === "/c/mine") return json(await call("/i/mine?uid=" + encodeURIComponent(q.get("uid") || "")));
  if (request.method === "POST" && p === "/c/delete") return json(await call("/i/delete", body));
  if (request.method === "POST" && p === "/c/account-delete") return json(await call("/u/delete", body));
  if (request.method === "POST" && p === "/c/admin-claim") {
    const r = await call("/a/claim", body);
    if (r.ok) await tg(env, "sendMessage", { chat_id: env.TG_CHAT, text: `🛡 Yêu cầu quyền quản trị web\nNgười: ${r.user.name || "(không tên)"}${r.user.email ? " · " + r.user.email : ""} (${r.user.provider === "google" ? "Gmail" : "Facebook"})\n\nNếu đúng là bạn, gõ:  /admin ${r.code}\n(mã hết hạn sau 60 phút)` });
    return json({ ok: !!r.ok });
  }
  if (request.method === "GET" && p === "/c/shopq") return json(await call("/s/list", {}));            // robot shop-sync lấy sản phẩm chủ dự án gửi qua Telegram
  if (request.method === "POST" && p === "/c/shopq-ack") return json(await call("/s/ack", { ids: body.ids || [] }));
  if (request.method === "GET" && p === "/c/admin-pending") return json(await call("/a/pending"));
  if (request.method === "GET" && p === "/c/admin-stats") return json(await call("/a/stats"));
  if (request.method === "POST" && p === "/c/lawgical/check") {   // robot quét văn bản hỏi: các số hiệu này có trong kho Lawgical không?
    const day = new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10);
    const used = Number((await call("/p/meta", { k: "lg_auto_" + day })).v || 0), cap = 1;          // tự động tối đa 1 lượt/ngày (≈30/tháng, chừa lượt cho /luat)
    const out = [];
    for (const code of (body.codes || []).slice(0, Math.max(0, cap - used))) {
      const r = await lgTool(env, "search_legal_docs", { keywords: String(code).slice(0, 80) });
      if (r.ok || r.text) await call("/p/meta", { k: "lg_auto_" + day, v: String(used + out.length + 1) });
      const num = String(code).replace(/^\S+\s+/, "").toLowerCase();
      out.push({ code, ok: r.ok, found: r.ok && r.text.toLowerCase().includes(num), text: (r.text || r.error || "").slice(0, 600) });
    }
    return json({ ok: true, results: out, left: Math.max(0, cap - used - out.length) });
  }
  if (p === "/c/p/key") return json({ ok: !!env.VAPID_PUB, key: env.VAPID_PUB || "" });
  if (p.startsWith("/c/p/") && request.method === "POST" && ["sub", "unsub", "get", "test", "stats"].includes(p.slice(5))) return json(await call("/p/" + p.slice(5), body));
  if (p.startsWith("/c/f/")) {                 // diễn đàn: chuyển tiếp vào kho, báo Telegram khi có bài / trả lời chờ duyệt
    const sub = p.slice(2);
    const r = request.method === "POST" ? await call(sub, body) : await call(sub + url.search);
    if (sub === "/f/add" && r.ok && body.kind === "ev") await call("/p/topic", { topic: "ev", msg: { title: "📅 Sự kiện mới: " + String(body.title || "").slice(0, 80), body: (body.ev_start ? "Lúc " + body.ev_start + ". " : "") + (body.ev_who ? body.ev_who + ". " : "") + "Bấm Quan tâm để được nhắc trước giờ diễn ra.", url: "/#/forum/" + r.id, tag: "nd-ev-" + r.id } });
    if (sub === "/f/answer" && r.ok && r.status === "ok") await call("/p/reply", { pid: body.pid, by: body.uid, name: body.by, text: body.body });
    if (sub === "/f/add" && r.ok && body.kind === "q") await tg(env, "sendMessage", { chat_id: env.TG_CHAT, text: `💬 Chủ đề mới trên diễn đàn\nMã: ${r.id}\nTên: ${body.title}\nNgười tạo: ${body.by || "-"}\n\nNếu vi phạm, gõ /tuchoi ${r.id} để ẩn.` });
    if (sub === "/f/add" && r.ok && r.status === "cho") await tg(env, "sendMessage", { chat_id: env.TG_CHAT, text: `💬 Câu hỏi mới trên diễn đàn chờ duyệt\nMã: ${r.id}\nDanh mục: ${body.cat || "-"}\nTiêu đề: ${body.title}\nNgười hỏi: ${body.by || "-"}\n\n/duyet ${r.id} – cho hiện\n/tuchoi ${r.id} – ẩn đi` });
    if (sub === "/f/answer" && r.ok && r.status === "cho") await tg(env, "sendMessage", { chat_id: env.TG_CHAT, text: `💬 Trả lời mới chờ duyệt\nCâu hỏi: ${r.title}\nNgười trả lời: ${body.by || "-"}\nNội dung: ${String(body.body || "").slice(0, 300)}\n\n/duyet ${r.id} – cho hiện\n/tuchoi ${r.id} – ẩn đi` });
    return json(r);
  }
  if (request.method === "POST" && p === "/c/admin-revoke") {
    await call("/a/revoke", { uid: body.uid });
    await tg(env, "sendMessage", { chat_id: env.TG_CHAT, text: "🛡 Đã thu hồi quyền quản trị (từ trang Quản trị web)." });
    return json({ ok: true });
  }
  if (request.method === "POST" && p === "/c/admin-item") return json(await call("/i/status", { id: body.id, status: body.status === "ok" ? "ok" : body.status === "cho" ? "cho" : "tu-choi" }));
  return json({ ok: false, error: "not_found" }, 404);
}
