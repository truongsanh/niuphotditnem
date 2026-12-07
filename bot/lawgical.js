// Lawgical (https://lawgical.vn) – kho văn bản pháp luật Việt Nam qua MCP, dùng tài khoản miễn phí của chủ dự án.
// Gói miễn phí: 8 lượt/ngày, tối đa 50 lượt/30 ngày -> chỉ dùng để ĐỐI CHIẾU văn bản robot tìm được từ nguồn không chính thức
// (Google Tin tức) và cho lệnh Telegram /luat. Kết nối: gõ /lawgical trong Telegram -> bấm link đăng nhập Lawgical -> cho phép.
// Khóa (access 30 ngày, refresh 90 ngày, tự xoay) lưu trong Durable Object (fmeta), không nằm trong kho GitHub.
const LG = "https://legal.lawgical.vn";
const te = new TextEncoder();
const b64u = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const rnd = (n = 32) => b64u(crypto.getRandomValues(new Uint8Array(n)));

function store(env) {
  const stub = env.RESEARCH_DO.get(env.RESEARCH_DO.idFromName("main"));
  const meta = async (k, v) => (await (await stub.fetch("https://do/p/meta", { method: "POST", body: JSON.stringify(v === undefined ? { k } : { k, v }) })).json()).v || "";
  return { get: (k) => meta("lg_" + k), set: (k, v) => meta("lg_" + k, v) };
}

// Bước 1: tạo link đăng nhập (đăng ký client tự động + PKCE)
export async function lgStart(env, origin) {
  const S = store(env), redirect = origin + "/lawgical/cb";
  let cid = await S.get("client");
  if (!cid || (await S.get("redirect")) !== redirect) {
    const r = await fetch(LG + "/register", { method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ client_name: "Niu Phớt Diệt Nôm – bot đối chiếu văn bản", redirect_uris: [redirect], grant_types: ["authorization_code", "refresh_token"], response_types: ["code"], token_endpoint_auth_method: "none" }) });
    const j = await r.json().catch(() => ({}));
    if (!j.client_id) throw new Error("Lawgical không cho đăng ký kết nối (" + r.status + ")");
    cid = j.client_id; await S.set("client", cid); await S.set("redirect", redirect);
  }
  const verifier = rnd(48), state = rnd(16);
  const challenge = b64u(await crypto.subtle.digest("SHA-256", te.encode(verifier)));
  await S.set("verifier", verifier); await S.set("state", state + "|" + Date.now());
  return LG + "/authorize?" + new URLSearchParams({ response_type: "code", client_id: cid, redirect_uri: redirect, scope: "mcp", state, code_challenge: challenge, code_challenge_method: "S256", resource: LG + "/mcp" });
}

async function saveTok(S, j) {
  if (!j.access_token) return false;
  await S.set("access", j.access_token);
  if (j.refresh_token) await S.set("refresh", j.refresh_token);
  await S.set("exp", String(Date.now() + (Number(j.expires_in) || 30 * 86400) * 1000 - 3600e3));
  return true;
}
// Bước 2: Lawgical chuyển về /lawgical/cb?code&state -> đổi lấy khóa
export async function lgCallback(env, url) {
  const S = store(env), [state, ts] = (await S.get("state")).split("|");
  if (!state || url.searchParams.get("state") !== state || Date.now() - Number(ts) > 3600e3) return { ok: false, error: "Link đã hết hạn, gõ lại /lawgical trong Telegram." };
  await S.set("state", "");
  const r = await fetch(LG + "/token", { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "authorization_code", code: url.searchParams.get("code") || "", redirect_uri: await S.get("redirect"), client_id: await S.get("client"), code_verifier: await S.get("verifier") }) });
  const j = await r.json().catch(() => ({}));
  return (await saveTok(S, j)) ? { ok: true } : { ok: false, error: "Lawgical từ chối (" + r.status + "): " + (j.error_description || j.error || "") };
}

async function token(env, force) {
  const S = store(env), acc = await S.get("access");
  if (acc && !force && Date.now() < Number(await S.get("exp"))) return acc;
  const rt = await S.get("refresh");
  if (!rt) return acc || "";
  const r = await fetch(LG + "/token", { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "refresh_token", refresh_token: rt, client_id: await S.get("client") }) });
  const j = await r.json().catch(() => ({}));
  if (await saveTok(S, j)) return j.access_token;
  if (r.status === 400 || r.status === 401) { await S.set("access", ""); await S.set("refresh", ""); }
  return "";
}

// Gọi 1 công cụ MCP (giao thức Streamable HTTP): initialize -> initialized -> tools/call
async function rpc(tok, sid, body) {
  const h = { "content-type": "application/json", accept: "application/json, text/event-stream", authorization: "Bearer " + tok, "mcp-protocol-version": "2025-06-18" };
  if (sid) h["mcp-session-id"] = sid;
  const r = await fetch(LG + "/mcp", { method: "POST", headers: h, body: JSON.stringify(body) });
  const txt = await r.text();
  let msg = null;
  if ((r.headers.get("content-type") || "").includes("event-stream")) {
    for (const line of txt.split("\n")) if (line.startsWith("data:")) { try { const o = JSON.parse(line.slice(5)); if (o.id === body.id) msg = o; } catch (e) {} }
  } else if (txt) { try { msg = JSON.parse(txt); } catch (e) {} }
  return { status: r.status, sid: r.headers.get("mcp-session-id") || sid, msg };
}
export async function lgTool(env, name, args = {}) {
  for (const force of [false, true]) {
    const tok = await token(env, force);
    if (!tok) return { ok: false, error: "chưa kết nối Lawgical (gõ /lawgical trong Telegram)" };
    const init = await rpc(tok, "", { jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "niuphotdietnom-bot", version: "1" } } });
    if (init.status === 401) continue;
    if (!init.msg || init.msg.error) return { ok: false, error: "Lawgical không mở được phiên (" + init.status + ")" };
    await rpc(tok, init.sid, { jsonrpc: "2.0", method: "notifications/initialized" }).catch(() => null);
    const res = await rpc(tok, init.sid, { jsonrpc: "2.0", id: 2, method: "tools/call", params: { name, arguments: args } });
    if (res.status === 401) continue;
    const r = res.msg && res.msg.result;
    if (!r) return { ok: false, error: (res.msg && res.msg.error && res.msg.error.message) || ("lỗi " + res.status) };
    const text = (r.content || []).filter(c => c.type === "text").map(c => c.text).join("\n").trim();
    return { ok: !r.isError, text, error: r.isError ? text.slice(0, 300) : "" };
  }
  return { ok: false, error: "khóa Lawgical hết hạn, gõ lại /lawgical trong Telegram" };
}
// Số lượt còn lại hôm nay (get_account_status không tốn lượt)
export async function lgLeft(env) {
  const r = await lgTool(env, "get_account_status");
  if (!r.ok) return { ok: false, error: r.error, left: 0 };
  const m = r.text.match(/còn(?: lại)?\D{0,20}(\d+)/i) || r.text.match(/(\d+)\s*(?:lượt)?\s*(?:còn lại|remaining)/i);
  const unl = /không giới hạn|unlimited/i.test(r.text) && !/đã dùng|used/i.test(r.text);
  return { ok: true, text: r.text, left: unl ? 99 : (m ? Number(m[1]) : 0) };
}
