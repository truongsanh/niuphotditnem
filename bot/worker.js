// Bot điều khiển Niu Phớt Diệt Nôm – chạy trên Cloudflare Workers (miễn phí, 24/7).
// 1) Đồng hồ hẹn giờ: gọi các robot GitHub Actions đúng giờ (thay lịch hẹn của GitHub vốn không chạy ổn định).
// 2) Nút bấm Telegram: chủ dự án bấm "📊 Báo cáo ngay"… -> bot gọi robot tương ứng, kết quả gửi về Telegram.
// Chỉ nhận lệnh từ đúng chat của chủ dự án (TG_CHAT). Khóa bí mật đặt bằng `wrangler secret put` trong workflow bot-deploy.yml.
import { DurableObject } from "cloudflare:workers";
const REPO = "truongsanh/niuphotditnem";

// Lịch hẹn (giờ UTC, Việt Nam = UTC+7) -> robot cần chạy. Phải khớp [triggers] crons trong wrangler.toml.
function jobsFor(cron, when) {
  const m = when.getUTCMinutes();
  if (cron === "8,23,38,53 * * * *") return m % 30 === 8 ? [["shop-sync.yml"]] : [["contrib-sync.yml"]];
  if (cron === "54 22 * * *") return [["daily-scan.yml"]];               // 5:54 sáng
  if (cron === "1 10 * * *") return [["daily-report.yml"]];              // 17:01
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
};
const ALIAS = { "/baocao": "📊 Báo cáo ngay", "/kiemtralink": "🔗 Kiểm tra link", "/shopee": "🛍 Cập nhật Shopee", "/quetvanban": "📜 Quét văn bản", "/nghiencuu": "📥 Dữ liệu nghiên cứu" };
const KEYBOARD = { keyboard: [["📊 Báo cáo ngay"], ["🔗 Kiểm tra link", "🛍 Cập nhật Shopee"], ["📜 Quét văn bản", "📥 Dữ liệu nghiên cứu"]], resize_keyboard: true, is_persistent: true };

async function dispatch(env, wf, inputs = {}) {
  const r = await fetch(`https://api.github.com/repos/${REPO}/actions/workflows/${wf}/dispatches`, {
    method: "POST",
    headers: { "authorization": `Bearer ${env.GH_TOKEN}`, "accept": "application/vnd.github+json", "user-agent": "niuphotdietnom-bot", "content-type": "application/json" },
    body: JSON.stringify({ ref: "main", inputs }),
  });
  return r.status === 204 ? "" : `GitHub trả lỗi ${r.status}: ${(await r.text()).slice(0, 150)}`;
}

async function tg(env, method, body) {
  return fetch(`https://api.telegram.org/bot${env.TG_TOKEN}/${method}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
}

export default {
  async scheduled(event, env, ctx) {
    for (const [wf, inputs] of jobsFor(event.cron, new Date(event.scheduledTime))) {
      const err = await dispatch(env, wf, inputs || {});
      if (err) ctx.waitUntil(tg(env, "sendMessage", { chat_id: env.TG_CHAT, text: `⚠️ Bot hẹn giờ không gọi được robot ${wf}: ${err}` }));
    }
  },

  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname.startsWith("/research")) return research(request, env, url);
    if (request.method === "GET") return new Response("Bot Niu Phớt Diệt Nôm đang chạy.", { headers: { "content-type": "text/plain; charset=utf-8" } });
    if (url.pathname !== "/tg" || request.headers.get("x-telegram-bot-api-secret-token") !== env.TG_SECRET) return new Response("forbidden", { status: 403 });
    let u; try { u = await request.json(); } catch { return new Response("ok"); }
    const msg = u.message;
    if (!msg || String(msg.chat?.id) !== String(env.TG_CHAT)) return new Response("ok");     // chỉ chủ dự án được ra lệnh
    const text = (msg.text || "").trim().split("@")[0];
    const key = ALIAS[text] || text;
    if (BUTTONS[key]) {
      const [wf, inputs, reply] = BUTTONS[key];
      const err = await dispatch(env, wf, inputs);
      await tg(env, "sendMessage", { chat_id: env.TG_CHAT, text: err ? `❌ Chưa chạy được: ${err}` : reply, reply_markup: KEYBOARD });
    } else {
      await tg(env, "sendMessage", {
        chat_id: env.TG_CHAT, reply_markup: KEYBOARD,
        text: "🤖 Bot Niu Phớt Diệt Nôm\n\nBấm nút bên dưới:\n📊 Báo cáo ngay – báo cáo tổng hợp lúc này\n🔗 Kiểm tra link – mở thử mọi link trên web\n🛍 Cập nhật Shopee – lấy sản phẩm mới từ gian hàng\n📜 Quét văn bản – tìm văn bản mới của Bộ Xây dựng\n📥 Dữ liệu nghiên cứu – nhận tệp CSV khảo sát, thực nghiệm, đánh giá AI\n\nBáo cáo tự động vẫn gửi như cũ: 17h00 mỗi ngày, văn bản mới buổi sáng, link hỏng sáng thứ Hai.",
      });
    }
    return new Response("ok");
  },
};

// ---- 3) Kho dữ liệu nghiên cứu của luận văn (khảo sát PL1, thực nghiệm PL3–4, đánh giá trợ lý AI) ----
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
    if (p === "/all") return new Response("[" + [...this.sql.exec("SELECT body FROM rec ORDER BY ts")].map(r => r.body).join(",") + "]");
    return new Response("not found", { status: 404 });
  }
}
