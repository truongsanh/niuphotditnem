// Cloudflare Pages Function: /api/research — lưu dữ liệu nghiên cứu ẩn danh của luận văn
// (phiếu khảo sát Phụ lục 1, nhiệm vụ thực nghiệm Phụ lục 3, phiếu sau thực nghiệm Phụ lục 4, đánh giá trợ lý AI).
// Lưu vào kho KV "niuphotditnem-research" (binding RESEARCH, gắn lúc đăng web bằng scripts/cf_kv_bind.sh).
// Không lưu họ tên, email, IP. Xuất dữ liệu: workflow "Xuất dữ liệu nghiên cứu" (scripts/research_export.py) gửi CSV qua Telegram.
const json = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });
const KINDS = new Set(["survey", "task", "post", "ai"]);
function sameSite(request) {
  const host = new URL(request.url).host, o = request.headers.get("origin") || request.headers.get("referer");
  if (!o) return false;
  try { return new URL(o).host === host; } catch { return false; }
}
async function overLimit(request) {   // tối đa 60 bản ghi/giờ mỗi IP (chống spam), đếm bằng bộ nhớ đệm Cloudflare
  const ip = request.headers.get("cf-connecting-ip") || "unknown", now = Math.floor(Date.now() / 1000), slot = Math.floor(now / 3600);
  const key = new Request(new URL(`/__rl/research/${slot}/${encodeURIComponent(ip)}`, request.url).toString());
  const hit = await caches.default.match(key), n = hit ? parseInt(await hit.text(), 10) || 0 : 0;
  if (n >= 60) return true;
  await caches.default.put(key, new Response(String(n + 1), { headers: { "cache-control": "max-age=3600" } }));
  return false;
}
export async function onRequestPost({ request, env }) {
  if (!env.RESEARCH) return json({ ok: false, error: "no_store" }, 503);
  if (!sameSite(request)) return json({ ok: false, error: "forbidden" }, 403);
  if (await overLimit(request)) return json({ ok: false, error: "rate_limited" }, 429);
  const raw = await request.text();
  if (raw.length > 12000) return json({ ok: false, error: "too_large" }, 413);
  let b; try { b = JSON.parse(raw); } catch { return json({ ok: false, error: "bad_json" }, 400); }
  const kind = String(b.kind || "");
  if (!KINDS.has(kind) || typeof b.data !== "object" || !b.data) return json({ ok: false, error: "bad_kind" }, 400);
  const now = new Date(), id = now.toISOString().replace(/[-:.TZ]/g, "").slice(0, 14) + "-" + crypto.randomUUID().slice(0, 8);
  const rec = { kind, ts: now.toISOString(), pid: String(b.pid || "").slice(0, 40), sid: String(b.sid || "").slice(0, 40),
    country: request.cf?.country || "", dev: /mobile/i.test(request.headers.get("user-agent") || "") ? "mobile" : "desktop", data: b.data };
  await env.RESEARCH.put(`${kind}:${id}`, JSON.stringify(rec), { metadata: { kind, ts: rec.ts } });
  return json({ ok: true, id });
}
export async function onRequestGet({ request, env }) {
  // Chỉ trả số lượng bản ghi theo loại (để báo cáo), không trả nội dung.
  if (!env.RESEARCH) return json({ ok: false, store: false });
  const out = {};
  for (const k of KINDS) {
    let n = 0, cursor;
    do { const r = await env.RESEARCH.list({ prefix: k + ":", cursor, limit: 1000 }); n += r.keys.length; cursor = r.list_complete ? null : r.cursor; } while (cursor);
    out[k] = n;
  }
  return json({ ok: true, store: true, counts: out });
}
