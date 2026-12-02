# -*- coding: utf-8 -*-
"""Xuất dữ liệu nghiên cứu (khảo sát PL1, nhiệm vụ thực nghiệm PL3, phiếu sau thực nghiệm PL4, đánh giá trợ lý AI)
từ kho KV "niuphotditnem-research" ra các tệp CSV (mở bằng Excel) và gửi qua Telegram cho chủ dự án.
Biến môi trường: CF_TOKENS (các khóa Cloudflare, cách nhau dấu cách), CF_ACCOUNT, TG_TOKEN, TG_CHAT."""
import csv, io, json, os, sys, urllib.request, urllib.parse, datetime

ACC = os.environ.get("CF_ACCOUNT", "").strip() or "17857943c1eb6bf8a77b8e42ac9f5fea"
TOKENS = [t for t in os.environ.get("CF_TOKENS", "").split() if t]
TITLE = "niuphotditnem-research"
NAMES = {"survey": "khao_sat_PL1", "task": "thuc_nghiem_nhiem_vu_PL3", "post": "danh_gia_sau_thuc_nghiem_PL4", "ai": "danh_gia_tro_ly_AI"}


def api(tok, path, raw=False):
    r = urllib.request.Request("https://api.cloudflare.com/client/v4/accounts/" + ACC + path, headers={"Authorization": "Bearer " + tok})
    with urllib.request.urlopen(r, timeout=30) as f:
        b = f.read()
    return b if raw else json.loads(b)


def find_ns():
    for tok in TOKENS:
        try:
            j = api(tok, "/storage/kv/namespaces?per_page=100")
            for n in j.get("result", []):
                if n.get("title", "").endswith(TITLE):
                    return tok, n["id"]
        except Exception as e:
            print("Khóa không đọc được KV:", str(e)[:120])
    return None, None


def flat(d, pre=""):
    out = {}
    for k, v in (d or {}).items():
        if isinstance(v, dict): out.update(flat(v, pre + k + "."))
        elif isinstance(v, list): out[pre + k] = "; ".join(json.dumps(x, ensure_ascii=False) if isinstance(x, dict) else str(x) for x in v)
        else: out[pre + k] = v
    return out


def main():
    tok, ns = find_ns()
    if not ns:
        msg = "📥 Dữ liệu nghiên cứu: chưa có kho lưu (KV). Khóa Cloudflare cần thêm quyền 'Workers KV Storage: Edit' rồi đăng lại web."
        print(msg); open("research_tg.txt", "w", encoding="utf-8").write(msg); return
    keys, cursor = [], ""
    while True:
        j = api(tok, f"/storage/kv/namespaces/{ns}/keys?limit=1000" + (f"&cursor={urllib.parse.quote(cursor)}" if cursor else ""))
        keys += [k["name"] for k in j.get("result", [])]
        cursor = (j.get("result_info") or {}).get("cursor") or ""
        if not cursor: break
    rows = {k: [] for k in NAMES}
    for name in keys:
        try:
            rec = json.loads(api(tok, f"/storage/kv/namespaces/{ns}/values/{urllib.parse.quote(name, safe='')}", raw=True))
        except Exception: continue
        if rec.get("kind") not in rows: continue
        base = {"ma_ban_ghi": name, "thoi_gian": rec.get("ts"), "ma_nguoi_tham_gia": rec.get("pid"), "phien": rec.get("sid"), "quoc_gia": rec.get("country"), "thiet_bi": rec.get("dev")}
        base.update(flat(rec.get("data")))
        rows[rec["kind"]].append(base)
    os.makedirs("research_out", exist_ok=True)
    day = (datetime.datetime.utcnow() + datetime.timedelta(hours=7)).strftime("%Y%m%d")
    summary = []
    for k, L in rows.items():
        summary.append(f"• {NAMES[k]}: {len(L)} bản ghi")
        if not L: continue
        cols = []
        for r in L:
            for c in r:
                if c not in cols: cols.append(c)
        L.sort(key=lambda r: r.get("thoi_gian") or "")
        with open(f"research_out/{NAMES[k]}_{day}.csv", "w", encoding="utf-8-sig", newline="") as f:
            w = csv.DictWriter(f, fieldnames=cols); w.writeheader(); w.writerows(L)
    t = rows["task"]
    if t:
        done = sum(1 for r in t if str(r.get("done")) == "1")
        by = {}
        for r in t: by.setdefault(r.get("method"), []).append(r)
        summary.append(f"• Tỷ lệ hoàn thành nhiệm vụ: {done}/{len(t)} = {done * 100 // len(t)}%")
        for m, L in sorted(by.items()):
            secs = [int(r.get("sec") or 0) for r in L if str(r.get("done")) == "1"]
            if secs: summary.append(f"  – Phương thức {m}: thời gian TB {sum(secs) // len(secs)} giây ({len(secs)} nhiệm vụ hoàn thành)")
    a = [r for r in rows["ai"] if r.get("rating") not in (None, "")]
    if a: summary.append(f"• Điểm AI trung bình (0–3): {sum(float(r['rating']) for r in a) / len(a):.2f} ({len(a)} lượt chấm)")
    msg = "📥 Dữ liệu nghiên cứu (Niu Phớt Diệt Nôm)\n" + "\n".join(summary) + "\nTệp CSV gửi kèm bên dưới (mở bằng Excel)."
    print(msg); open("research_tg.txt", "w", encoding="utf-8").write(msg)


if __name__ == "__main__":
    main()
