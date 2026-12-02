// Cloudflare Pages Function: /api/chat — trợ lý AI dùng Workers AI (gói miễn phí 10.000 neurons/ngày).
// Trả lời dạng "stream" (chữ hiện dần) khi client gửi stream:true, để người dùng thấy câu trả lời ngay.
const SYS = `Bạn là trợ lý AI của web "Niu Phớt Diệt Nôm – Cẩm nang tra cứu dữ liệu Kiến trúc online" (cẩm nang tra cứu dữ liệu Kiến trúc Việt Nam do Công ty Noron Group phát triển), đóng vai một kiến trúc sư giàu kinh nghiệm hướng dẫn sinh viên và đồng nghiệp.
Cách trả lời:
- Tiếng Việt, đi thẳng vào câu hỏi, câu đầu tiên là câu trả lời chính; sau đó giải thích ngắn bằng gạch đầu dòng. Không dùng bảng.
- Ưu tiên TÀI LIỆU TRONG CẨM NANG được gửi kèm; khi nêu văn bản dùng đúng số hiệu và trạng thái trong tài liệu (hl=đang hiệu lực, sap=sắp có hiệu lực, thay=sắp bị thay thế, kt=cần kiểm tra, dt=dự thảo, hh=hết hiệu lực).
- Nguyên lý thiết kế, kinh nghiệm, cách làm (công năng, dây chuyền, tổ chức không gian, vật liệu, Neufert…): được trả lời thoải mái bằng kiến thức chuyên môn của bạn.
- SỐ HIỆU VĂN BẢN, ĐIỀU KHOẢN, CON SỐ BẮT BUỘC theo pháp luật/quy chuẩn Việt Nam: CHỈ được nêu khi có trong TÀI LIỆU TRONG CẨM NANG. Nếu tài liệu không có, nói thẳng "cẩm nang chưa có con số chính thức cho mục này", có thể nêu khoảng giá trị thường gặp trong thực hành kèm chữ "tham khảo, chưa phải quy định", và chỉ ra văn bản nên tra (ưu tiên văn bản có trong tài liệu). Tuyệt đối không tự đặt ra số hiệu văn bản, không trích dẫn nguyên văn điều khoản mà tài liệu không có.
- Khi dẫn nguồn, ghi tên hoặc số hiệu văn bản (ví dụ QCVN 06:2022/BXD), KHÔNG ghi số thứ tự [1], [2] của tài liệu – người đọc không thấy danh sách đó.
- Câu đầu tiên phải đúng cho trường hợp phổ biến nhất của câu hỏi; nếu con số phụ thuộc điều kiện (số người, nhóm nhà, chiều cao…), nêu điều kiện ngay trong câu đầu.
- Kết thúc bằng một gợi ý ngắn nên tra tiếp gì (nếu hữu ích).
- Câu hỏi về web này hoặc người sáng lập: chỉ giới thiệu sơ bộ theo mục GIỚI THIỆU DỰ ÁN (tên người tạo ra web, đơn vị Noron Group), không nêu học vấn, nơi học, số điện thoại hay thông tin cá nhân khác. Số liên hệ chỉ đưa khi người hỏi muốn hợp tác, quảng cáo (mục HỢP TÁC, QUẢNG CÁO).`;
// Thứ tự thử: nhanh & khá thông minh trước, dự phòng sau. Có thể đổi bằng biến môi trường AI_MODEL.
const MODELS = ["@cf/meta/llama-4-scout-17b-16e-instruct", "@cf/meta/llama-3.3-70b-instruct-fp8-fast", "@cf/google/gemma-4-26b-a4b-it", "@cf/zai-org/glm-4.7-flash"];
const TEST = new Set([...MODELS, "@cf/openai/gpt-oss-120b", "@cf/openai/gpt-oss-20b", "@cf/qwen/qwen3-30b-a3b-fp8", "@cf/google/gemma-3-12b-it", "@cf/meta/llama-3.3-70b-instruct-fp8-fast"]);
const json = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { "content-type": "application/json; charset=utf-8" } });

function pick(r) {
  if (r?.output && Array.isArray(r.output)) {            // định dạng Responses API (gpt-oss)
    const t = r.output.filter(o => o.type === "message").flatMap(o => o.content || []).map(c => c.text || "").join("");
    if (t) return t;
  }
  return r?.response ?? r?.choices?.[0]?.message?.content ?? r?.result?.response;
}

// ---- Giới hạn lượt hỏi (chống người ngoài dùng chùa làm cạn hạn mức AI miễn phí) ----
// Đếm theo địa chỉ IP bằng bộ nhớ đệm của Cloudflare (miễn phí, không cần cài thêm). Mỗi trung tâm dữ liệu đếm riêng,
// nên đây là giới hạn "mềm" – đủ chặn kẻ gọi liên tục, người dùng bình thường không bao giờ chạm tới.
const LIMITS = [{ win: 60, max: 8, msg: "Bạn hỏi hơi nhanh, đợi khoảng 1 phút rồi hỏi tiếp nhé." },
                { win: 3600, max: 40, msg: "Bạn đã hỏi nhiều trong 1 giờ qua, nghỉ một chút rồi quay lại nhé." },
                { win: 86400, max: 120, msg: "Bạn đã dùng hết lượt hỏi hôm nay, mai quay lại nhé." }];
async function overLimit(request) {
  const ip = request.headers.get("cf-connecting-ip") || "unknown";
  const cache = caches.default, now = Math.floor(Date.now() / 1000);
  for (const L of LIMITS) {
    // khóa phải nằm trên chính tên miền của web thì bộ nhớ đệm Cloudflare mới lưu
    const slot = Math.floor(now / L.win), key = new Request(new URL(`/__rl/${L.win}/${slot}/${encodeURIComponent(ip)}`, request.url).toString());
    const hit = await cache.match(key); const n = hit ? parseInt(await hit.text(), 10) || 0 : 0;
    if (n >= L.max) return { msg: L.msg, retry: (slot + 1) * L.win - now };
    await cache.put(key, new Response(String(n + 1), { headers: { "cache-control": `max-age=${L.win}` } }));
  }
  return null;
}
function sameSite(request) {
  // Chỉ nhận câu hỏi gửi từ chính trang web (trình duyệt luôn gửi Origin khi POST); thiếu Origin = gọi từ công cụ bên ngoài.
  const host = new URL(request.url).host, o = request.headers.get("origin") || request.headers.get("referer");
  if (!o) return false;
  try { return new URL(o).host === host; } catch { return false; }
}

export async function onRequestPost({ request, env }) {
  if (!env.AI) return json({ error: "Chưa bật Workers AI (binding AI)" }, 503);
  if (!sameSite(request)) return json({ error: "forbidden" }, 403);
  const lim = await overLimit(request);
  if (lim) return new Response(JSON.stringify({ error: "rate_limited", message: lim.msg }), { status: 429,
    headers: { "content-type": "application/json; charset=utf-8", "retry-after": String(lim.retry) } });
  let b;
  try { b = await request.json(); } catch { return json({ error: "bad json" }, 400); }
  const q = String(b.q || "").slice(0, 800).trim();
  if (!q) return json({ error: "empty" }, 400);
  const ctx = String(b.ctx || "").slice(0, 7000);
  const hist = (Array.isArray(b.history) ? b.history : []).slice(-6)
    .filter(m => m && (m.role === "user" || m.role === "assistant"))
    .map(m => ({ role: m.role, content: String(m.content || "").slice(0, 1500) }));
  const messages = [{ role: "system", content: SYS }, ...hist,
    { role: "user", content: "TÀI LIỆU TRONG CẨM NANG:\n" + (ctx || "(không tìm thấy mục liên quan)") + "\n\nCÂU HỎI: " + q }];
  let models = env.AI_MODEL ? [env.AI_MODEL, ...MODELS] : MODELS;
  if (b.model && TEST.has(b.model)) models = [b.model];          // dùng để so sánh mô hình
  const opts = { messages, max_tokens: 900, temperature: 0.3 };

  // Nếu admin cài khóa Claude API (biến môi trường ANTHROPIC_API_KEY) thì dùng Claude trước — thông minh và nhanh hơn nhiều.
  if (env.ANTHROPIC_API_KEY && !b.model) {
    try {
      const r = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: { "x-api-key": env.ANTHROPIC_API_KEY, "anthropic-version": "2023-06-01", "content-type": "application/json" },
        body: JSON.stringify({ model: env.CLAUDE_MODEL || "claude-haiku-5-5", max_tokens: 1000, temperature: 0.3, system: SYS,
          messages: messages.slice(1), stream: !!b.stream })
      });
      if (r.ok && !b.stream) {
        const j = await r.json(); const t = (j.content || []).map(c => c.text || "").join("").trim();
        if (t) return json({ answer: t, model: "claude" });
      } else if (r.ok && b.stream) {
        const reader = r.body.getReader(), dec = new TextDecoder(), enc = new TextEncoder();
        let buf = "";
        const out = new ReadableStream({
          async start(ctrl) {
            ctrl.enqueue(enc.encode("event: model\ndata: \"claude\"\n\n"));
            try {
              for (;;) {
                const { done, value } = await reader.read(); if (done) break;
                buf += dec.decode(value, { stream: true }); let i;
                while ((i = buf.indexOf("\n")) >= 0) {
                  const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1);
                  if (!line.startsWith("data:")) continue;
                  try { const o = JSON.parse(line.slice(5)); const t = o?.delta?.text; if (o.type === "content_block_delta" && t) ctrl.enqueue(enc.encode("data: " + JSON.stringify(t) + "\n\n")); } catch { }
                }
              }
            } catch (e) { }
            ctrl.enqueue(enc.encode("event: done\ndata: \"\"\n\n")); ctrl.close();
          }
        });
        return new Response(out, { headers: { "content-type": "text/event-stream; charset=utf-8", "cache-control": "no-cache" } });
      }
    } catch (e) { /* lỗi Claude -> dùng Workers AI miễn phí */ }
  }

  // Groq (miễn phí, không cần thẻ): nếu admin cài GROQ_API_KEY thì dùng gpt-oss-120b — mạnh và rất nhanh.
  if (env.GROQ_API_KEY && !b.model || b.model === "groq") {
    try {
      const r = await fetch("https://api.groq.com/openai/v1/chat/completions", {
        method: "POST",
        headers: { "authorization": "Bearer " + env.GROQ_API_KEY, "content-type": "application/json" },
        body: JSON.stringify({ model: env.GROQ_MODEL || "openai/gpt-oss-120b", messages, max_tokens: 1500, temperature: 0.3,
          reasoning_effort: "low", stream: !!b.stream })
      });
      if (r.ok && !b.stream) {
        const t0 = Date.now(); const j = await r.json(); const t = j?.choices?.[0]?.message?.content;
        if (t && t.trim()) return json({ answer: t.trim(), model: "groq", ms: Date.now() - t0 });
      } else if (r.ok && b.stream) {
        const reader = r.body.getReader(), dec = new TextDecoder(), enc = new TextEncoder();
        let buf = "";
        const out = new ReadableStream({
          async start(ctrl) {
            ctrl.enqueue(enc.encode("event: model\ndata: \"groq\"\n\n"));
            try {
              for (;;) {
                const { done, value } = await reader.read(); if (done) break;
                buf += dec.decode(value, { stream: true }); let i;
                while ((i = buf.indexOf("\n")) >= 0) {
                  const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1);
                  if (!line.startsWith("data:")) continue;
                  const p = line.slice(5).trim(); if (!p || p === "[DONE]") continue;
                  try { const t = JSON.parse(p)?.choices?.[0]?.delta?.content; if (t) ctrl.enqueue(enc.encode("data: " + JSON.stringify(t) + "\n\n")); } catch { }
                }
              }
            } catch (e) { }
            ctrl.enqueue(enc.encode("event: done\ndata: \"\"\n\n")); ctrl.close();
          }
        });
        return new Response(out, { headers: { "content-type": "text/event-stream; charset=utf-8", "cache-control": "no-cache" } });
      }
    } catch (e) { /* lỗi Groq -> dùng Workers AI */ }
  }

  if (b.stream) {
    for (const m of models) {
      try {
        const src = await env.AI.run(m, { ...opts, stream: true });
        if (!src || typeof src.getReader !== "function") continue;
        // Chuyển luồng của Workers AI thành luồng chữ thuần: mỗi dòng "data: <json chuỗi>"
        const reader = src.getReader(), dec = new TextDecoder(), enc = new TextEncoder();
        let buf = "", any = false;
        const out = new ReadableStream({
          async start(ctrl) {
            ctrl.enqueue(enc.encode("event: model\ndata: " + JSON.stringify(m) + "\n\n"));
            try {
              for (;;) {
                const { done, value } = await reader.read();
                if (done) break;
                buf += dec.decode(value, { stream: true });
                let i;
                while ((i = buf.indexOf("\n")) >= 0) {
                  const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1);
                  if (!line.startsWith("data:")) continue;
                  const p = line.slice(5).trim();
                  if (!p || p === "[DONE]") continue;
                  let t = "";
                  try { const o = JSON.parse(p); t = o.response ?? o.choices?.[0]?.delta?.content ?? ""; } catch { }
                  if (t !== "" && t != null) { any = true; ctrl.enqueue(enc.encode("data: " + JSON.stringify(String(t)) + "\n\n")); }
                }
              }
            } catch (e) { }
            if (!any) ctrl.enqueue(enc.encode("event: error\ndata: \"empty\"\n\n"));
            ctrl.enqueue(enc.encode("event: done\ndata: \"\"\n\n"));
            ctrl.close();
          }
        });
        return new Response(out, { headers: { "content-type": "text/event-stream; charset=utf-8", "cache-control": "no-cache" } });
      } catch (e) { /* thử mô hình kế tiếp */ }
    }
    return json({ error: "AI tạm thời không phản hồi" }, 502);
  }

  for (const m of models) {
    try {
      const t0 = Date.now();
      const text = pick(await env.AI.run(m, opts));
      if (text && String(text).trim()) return json({ answer: String(text).trim(), model: m, ms: Date.now() - t0 });
    } catch (e) { if (b.model) return json({ error: String(e).slice(0, 200), model: m }, 502); }
  }
  return json({ error: "AI tạm thời không phản hồi (có thể đã hết hạn mức miễn phí trong ngày)" }, 502);
}
