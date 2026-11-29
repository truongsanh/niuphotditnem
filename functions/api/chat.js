// Cloudflare Pages Function: /api/chat — trợ lý AI dùng Workers AI (gói miễn phí 10.000 neurons/ngày).
const SYS = "Bạn là trợ lý AI của web \"Niu phớt Dịt Nem – Cẩm nang tra cứu dữ liệu Kiến trúc sư online\" (đề tài NCKH, Khoa Kiến trúc, Đại học Duy Tân), hỗ trợ sinh viên kiến trúc. Trả lời bằng tiếng Việt, ngắn gọn, rõ ràng, có thể gạch đầu dòng. Ưu tiên dùng TÀI LIỆU TRONG CẨM NANG được cung cấp; khi nêu văn bản phải ghi đúng số hiệu và trạng thái hiệu lực như trong tài liệu (hl=đang hiệu lực, sap=sắp có hiệu lực, thay=sắp bị thay thế, kt=cần kiểm tra, dt=dự thảo, hh=hết hiệu lực). Không bịa số hiệu, điều khoản hay con số. Nếu tài liệu không đủ, nói rõ cẩm nang chưa có dữ liệu. Với nội dung pháp lý hoặc kỹ thuật quan trọng, nhắc người dùng đối chiếu văn bản gốc. Không dùng bảng.";
const MODELS = ["@cf/google/gemma-4-26b-a4b-it", "@cf/zai-org/glm-4.7-flash"];
const json = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { "content-type": "application/json; charset=utf-8" } });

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
  const models = env.AI_MODEL ? [env.AI_MODEL, ...MODELS] : MODELS;
  for (const m of models) {
    try {
      const r = await env.AI.run(m, { messages, max_tokens: 700, temperature: 0.3 });
      const text = r?.response ?? r?.choices?.[0]?.message?.content ?? r?.result?.response;
      if (text && String(text).trim()) return json({ answer: String(text).trim(), model: m });
    } catch (e) { /* thử mô hình kế tiếp */ }
  }
  return json({ error: "AI tạm thời không phản hồi (có thể đã hết hạn mức miễn phí trong ngày)" }, 502);
}
