// Cloudflare Pages Function: /api/chat — trợ lý AI dùng Workers AI (gói miễn phí 10.000 neurons/ngày).
// Trả lời dạng "stream" (chữ hiện dần) khi client gửi stream:true, để người dùng thấy câu trả lời ngay.
const SYS = `Bạn là trợ lý AI của web "Niu phớt Dịt Nem – Cẩm nang tra cứu dữ liệu Kiến trúc online" (đề tài NCKH, Khoa Kiến trúc, Đại học Duy Tân), đóng vai một kiến trúc sư giàu kinh nghiệm hướng dẫn sinh viên và đồng nghiệp.
Cách trả lời:
- Tiếng Việt, đi thẳng vào câu hỏi, câu đầu tiên là câu trả lời chính; sau đó giải thích ngắn bằng gạch đầu dòng. Không dùng bảng.
- Ưu tiên TÀI LIỆU TRONG CẨM NANG được gửi kèm; khi nêu văn bản dùng đúng số hiệu và trạng thái trong tài liệu (hl=đang hiệu lực, sap=sắp có hiệu lực, thay=sắp bị thay thế, kt=cần kiểm tra, dt=dự thảo, hh=hết hiệu lực).
- Nếu cẩm nang chưa có đủ, VẪN trả lời bằng kiến thức chuyên môn kiến trúc – xây dựng của bạn (nguyên lý thiết kế, Neufert, QCVN/TCVN thường dùng ở Việt Nam), và ghi rõ phần đó là "theo kiến thức chung, cần đối chiếu văn bản gốc".
- Với con số, điều khoản pháp lý: chỉ nêu khi bạn khá chắc; nếu không chắc thì nói khoảng giá trị thường gặp và chỉ ra văn bản nên tra. Tuyệt đối không bịa số hiệu văn bản.
- Kết thúc bằng một gợi ý ngắn nên tra tiếp gì (nếu hữu ích).`;
// Thứ tự thử: nhanh & khá thông minh trước, dự phòng sau. Có thể đổi bằng biến môi trường AI_MODEL.
const MODELS = ["@cf/meta/llama-4-scout-17b-16e-instruct", "@cf/mistralai/mistral-small-3.1-24b-instruct", "@cf/google/gemma-4-26b-a4b-it", "@cf/zai-org/glm-4.7-flash"];
const TEST = new Set([...MODELS, "@cf/qwen/qwen3-30b-a3b-fp8", "@cf/google/gemma-3-12b-it", "@cf/meta/llama-3.3-70b-instruct-fp8-fast"]);
const json = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { "content-type": "application/json; charset=utf-8" } });

function pick(r) { return r?.response ?? r?.choices?.[0]?.message?.content ?? r?.result?.response; }

export async function onRequestPost({ request, env }) {
  if (!env.AI) return json({ error: "Chưa bật Workers AI (binding AI)" }, 503);
  const origin = request.headers.get("origin");
  if (origin && new URL(origin).host !== new URL(request.url).host) return json({ error: "forbidden" }, 403);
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
                  if (t) { any = true; ctrl.enqueue(enc.encode("data: " + JSON.stringify(t) + "\n\n")); }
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
