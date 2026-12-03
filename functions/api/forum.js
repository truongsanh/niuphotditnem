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
export async function onRequestPost({ request, env }) {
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
