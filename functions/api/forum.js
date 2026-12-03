import { sessionUid, botCall, json } from "../lib/auth.js";
import { adminUser } from "../lib/admin.js";
// Diễn đàn kiểu nhóm chat: phòng chung (f00000000000), chủ đề (kind q), sự kiện (kind ev). Đọc công khai; nhắn cần đăng nhập; tin hiện ngay, quản trị viên ẩn được.
export async function onRequestGet({ request, env }) {
  const u = new URL(request.url), q = u.searchParams;
  if (q.get("pending")) {
    const a = await adminUser(request, env);
    if (!a.admin) return json({ ok: false, error: "forbidden" }, 403);
    const [p, s] = await Promise.all([botCall(env, "/c/f/pending"), botCall(env, "/c/f/stats")]);
    return json({ ok: true, posts: p.posts || [], answers: p.answers || [], stats: s });
  }
  const uid = await sessionUid(request, env);
  if (q.get("mine")) {
    if (!uid) return json({ ok: false, error: "login" }, 401);
    return json(await botCall(env, "/c/f/mine?uid=" + encodeURIComponent(uid)));
  }
  if (q.get("msgs")) return json(await botCall(env, "/c/f/msgs?pid=" + encodeURIComponent(q.get("msgs")) + "&after=" + encodeURIComponent(q.get("after") || "") + "&uid=" + encodeURIComponent(uid || "")));
  if (q.get("id")) return json(await botCall(env, "/c/f/get?id=" + encodeURIComponent(q.get("id")) + "&uid=" + encodeURIComponent(uid || "")));
  const kind = q.get("kind") === "ev" ? "ev" : "q";
  const r = await botCall(env, `/c/f/list?kind=${kind}&cat=${encodeURIComponent(q.get("cat") || "")}&limit=${encodeURIComponent(q.get("limit") || "30")}`);
  return json({ ok: !!r.ok, items: r.items || [] });
}
export async function onRequestPost({ request, env, waitUntil }) {
  const uid = await sessionUid(request, env);
  if (!uid) return json({ ok: false, error: "login" }, 401);
  const b = await request.json().catch(() => ({}));
  const me = await botCall(env, "/c/user?uid=" + encodeURIComponent(uid));
  const by = me.user?.name || "Thành viên";
  const T = (v) => String(v || "").trim();
  switch (b.action) {
    case "ask": {
      if (T(b.title).length < 6) return json({ ok: false, error: "Tên chủ đề cần ít nhất 6 ký tự." }, 400);
      const r = await botCall(env, "/c/f/add", { uid, by, kind: "q", cat: T(b.cat), title: T(b.title), body: T(b.body) });
      return json(r.ok ? { ok: true, id: r.id, status: r.status } : { ok: false, error: r.error === "limit" ? "Bạn gửi hơi nhiều, thử lại sau." : "Chưa gửi được." }, r.ok ? 200 : 400);
    }
    case "event": case "edit": {
      const a = await adminUser(request, env);
      if (!a.admin) return json({ ok: false, error: "Chỉ quản trị viên tạo được sự kiện." }, 403);
      const f = { uid, by, id: T(b.id), kind: "ev", cat: T(b.cat), title: T(b.title), body: T(b.body), ev_start: T(b.ev_start), ev_end: T(b.ev_end), ev_link: T(b.ev_link), ev_place: T(b.ev_place), ev_who: T(b.ev_who), ev_rec: T(b.ev_rec) };
      for (const k of ["ev_link", "ev_rec"]) if (f[k] && !/^https:\/\//i.test(f[k])) return json({ ok: false, error: "Link phải bắt đầu bằng https://" }, 400);
      if (b.action === "event" && (f.title.length < 5 || !f.ev_start)) return json({ ok: false, error: "Cần tên sự kiện và thời gian bắt đầu." }, 400);
      return json(await botCall(env, b.action === "event" ? "/c/f/add" : "/c/f/edit", f));
    }
    case "answer": {
      if (T(b.body).length < 1) return json({ ok: false, error: "Tin nhắn còn trống." }, 400);
      const r = await botCall(env, "/c/f/answer", { uid, by, pid: T(b.pid), body: T(b.body) });
      if (r.error === "limit") return json({ ok: false, error: "Bạn nhắn hơi nhanh, đợi một chút nhé." }, 429);
      if (r.ok && env.AI && waitUntil) waitUntil(aiReply(env, T(b.pid), by).catch(() => {}));   // trợ lý AI (có nhãn) vào trả lời khi cần
      return json(r);
    }
    case "like": return json(await botCall(env, "/c/f/like", { uid, id: T(b.id) }));
    case "rsvp": return json(await botCall(env, "/c/f/rsvp", { uid, id: T(b.id) }));
    case "mod": {
      const a = await adminUser(request, env);
      if (!a.admin) return json({ ok: false, error: "forbidden" }, 403);
      return json(await botCall(env, "/c/f/status", { id: T(b.id), status: T(b.status) }));
    }
  }
  return json({ ok: false, error: "action" }, 400);
}

// ---- Trợ lý AI tham gia diễn đàn ----
// Luôn hiện với tên "Trợ lý Niu Phớt" + nhãn "Trợ lý AI" (không giả làm người). Văn phong nhóm chat: ngắn, tự nhiên.
// Ô Trợ lý AI riêng của web (functions/api/chat.js) vẫn trả lời học thuật như cũ.
const BOT_UID = "bot-niuphot";
const AI_MODELS = ["@cf/meta/llama-3.3-70b-instruct-fp8-fast", "@cf/meta/llama-4-scout-17b-16e-instruct", "@cf/google/gemma-4-26b-a4b-it"];
const ASK = /\?|(?<!\p{L})(hỏi|ai biết|giúp|sao|thế nào|như nào|bao nhiêu|có nên|nên|là gì|ở đâu|khi nào|tư vấn|gợi ý|trợ lý|bot|ad|admin)(?!\p{L})/iu;
async function aiReply(env, pid, by) {
  const m = await botCall(env, "/c/f/msgs?pid=" + encodeURIComponent(pid));
  const L = (m.items || []).slice(-12);
  const last = L[L.length - 1];
  if (!last || last.isbot) return;
  const now = Date.now(), recent = (x, ms) => now - Date.parse(x.created) < ms;
  if (L.some(x => x.isbot && recent(x, 20e3))) return;                       // vừa trả lời xong, không nhắn dồn
  const others = L.filter(x => !x.isbot && x.uname !== last.uname && recent(x, 10 * 60e3)).length;
  if (others && !ASK.test(last.body || "")) return;                          // mọi người đang nói chuyện với nhau thì chỉ chen vào khi có câu hỏi
  const g = pid === "f00000000000" ? null : await botCall(env, "/c/f/get?id=" + encodeURIComponent(pid));
  const topic = g && g.post ? g.post.title : "Trao đổi chung (hỏi nhanh, làm quen, chia sẻ)";
  const sys = "Bạn là Trợ lý Niu Phớt – trợ lý AI trong diễn đàn kiến trúc Niu Phớt Diệt Nôm, đang trò chuyện trong nhóm chat với sinh viên và kiến trúc sư Việt Nam. " +
    "Phong cách: như một người bạn vui tính trong nhóm chat của dân kiến trúc – trả lời NGẮN (1–3 câu, tối đa khoảng 60 từ), văn nói tự nhiên, xưng \"mình\", gọi \"bạn\" (hoặc gọi tên người hỏi). " +
    "Thể hiện cảm xúc vui tươi bằng biểu tượng kiểu chat Việt Nam: hay dùng :)) :))) =))) ;)) ^^ :D :3 và thỉnh thoảng một emoji mặt cười thường (😄 😅 😆). Gần như câu nào cũng có một biểu tượng cảm xúc đặt cuối câu, đa dạng, đừng lặp lại một kiểu liên tục. Tránh emoji trang trọng, công sở hay mô phạm (📌 ✅ 📚 💡 📝 🎯). Nói chuyện thân thiện, hơi hài hước, không giảng bài. " +
    "Không dùng markdown, không gạch đầu dòng, không tiêu đề, không văn phong học thuật hay báo cáo. Trả lời đúng trọng tâm tin nhắn mới nhất; có thể hỏi lại một câu ngắn để mọi người nói tiếp. " +
    "Không bịa số liệu hay điều khoản quy chuẩn: nếu cần con số chính xác thì nói ngắn gọn là nên tra văn bản gốc ở danh mục 2 (Văn bản) hoặc hỏi ô Trợ lý AI của web để có câu trả lời đầy đủ kèm nguồn. " +
    "Nếu ai hỏi bạn là người hay máy thì nói thật bạn là trợ lý AI của web. Không đưa số điện thoại, email hay thông tin cá nhân của ai. Chủ đề đang bàn: " + topic + ".";
  const chat = L.map(x => (x.isbot ? "Trợ lý Niu Phớt (bạn)" : (x.uname || "Thành viên")) + ": " + String(x.body || "").slice(0, 500)).join("\n");
  const messages = [{ role: "system", content: sys }, { role: "user", content: "Đoạn chat gần đây:\n" + chat + "\n\nHãy viết tin nhắn tiếp theo của bạn – chỉ nội dung tin nhắn, không ghi tên." }];
  let out = "";
  for (const md of (env.AI_FORUM_MODEL ? [env.AI_FORUM_MODEL, ...AI_MODELS] : AI_MODELS)) {
    try { const r = await env.AI.run(md, { messages, max_tokens: 220, temperature: 0.7 }); out = String((r && (r.response ?? r.result?.response)) || "").trim(); if (out) break; } catch (e) {}
  }
  out = out.replace(/^(Trợ lý Niu Phớt[^:]*:)\s*/i, "").replace(/[*#`]+/g, "").replace(/^\s*[-•]\s+/gm, "").replace(/\n{2,}/g, "\n").trim().slice(0, 700);
  if (out.length < 2) return;
  await botCall(env, "/c/f/answer", { uid: BOT_UID, by: "Trợ lý Niu Phớt", pid, body: out });
}
