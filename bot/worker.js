// Bot điều khiển Niu Phớt Diệt Nôm – chạy trên Cloudflare Workers (miễn phí, 24/7).
// 1) Đồng hồ hẹn giờ: gọi các robot GitHub Actions đúng giờ (thay lịch hẹn của GitHub vốn không chạy ổn định).
// 2) Nút bấm Telegram: chủ dự án bấm "📊 Báo cáo ngay"… -> bot gọi robot tương ứng, kết quả gửi về Telegram.
// Chỉ nhận lệnh từ đúng chat của chủ dự án (TG_CHAT). Khóa bí mật đặt bằng `wrangler secret put` trong workflow bot-deploy.yml.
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
    headers: { "authorization": `Bearer ${env.GH_TOKEN}`, "accept": "application/vnd.github+json", "user-agent": "niuphotditnem-bot", "content-type": "application/json" },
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
