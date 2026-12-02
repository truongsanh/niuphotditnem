# -*- coding: utf-8 -*-
"""Robot duyệt bài: đọc các bài "Đóng góp" đã được admin đánh dấu Duyệt = Có trong Google Sheet
(qua Apps Script web app, URL lưu ở secret CONTRIB_URL) và thêm vào site/data.json.
Không bao giờ xóa: bài đã đăng mà sau đó bỏ duyệt chỉ được báo qua Telegram."""
import hashlib, json, os, re, urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA = os.path.join(ROOT, "site", "data.json")
TG = os.path.join(ROOT, "contrib_tg.txt")
GN = {"Nhà ở": "nha-o", "Lưu trú": "luu-tru", "Giáo dục": "giao-duc", "Văn hóa": "van-hoa", "Văn phòng": "van-phong",
      "Thương mại": "thuong-mai", "Y tế": "y-te", "Thể thao": "the-thao", "Giao thông": "giao-thong", "Công nghiệp": "cong-nghiep",
      "Tôn giáo": "ton-giao", "Nông nghiệp": "nong-nghiep", "Ngoại thất": "ngoai-that", "Hạ tầng": "ha-tang",
      "Thiết kế chung": "thiet-ke-chung", "Bảo tồn": "bao-ton", "Khí hậu": "khi-hau", "Đặc thù": "dac-thu"}
KN = {"Nguyên lý": "ly", "Quy tắc và quy chuẩn": "qt", "Hình ảnh và số liệu tham khảo": "sl", "Giáo trình": "gt", "Đồ án tham khảo": "da"}


def pick(table, val, default):
    v = (val or "").strip().lower()
    for k, code in table.items():
        if v == k.lower() or v.startswith(k.lower()) or k.lower() in v:
            return code
    return default


def main():
    url = os.environ.get("CONTRIB_URL", "").strip()
    if os.environ.get("CONTRIB_INPUT"):
        j = json.load(open(os.environ["CONTRIB_INPUT"], encoding="utf-8"))
    elif not url:
        print("NO_URL=1"); print("CHANGED=0"); return
    else:
        try:
            req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0 niuphotdietnom-robot"})
            with urllib.request.urlopen(req, timeout=60) as r:
                j = json.loads(r.read().decode("utf-8"))
        except Exception as e:
            open(TG, "w", encoding="utf-8").write(f"⚠️ Robot duyệt bài: không đọc được bảng đóng góp ({str(e)[:150]}).")
            print("ALERT=1"); print("CHANGED=0"); return
    rows = j.get("rows") or []
    print(f"APPROVED_ROWS={len(rows)} HAS_COL={j.get('hasApproveColumn')}")
    d = json.load(open(DATA, encoding="utf-8"))
    ents = d["entries"]
    have = {e["id"] for e in ents}
    live = set()
    added = []
    for r in rows:
        t, x, s = (r.get("t") or "").strip(), (r.get("x") or "").strip(), (r.get("s") or "").strip()
        if not t or not x:
            continue
        eid = "e-dg-" + hashlib.sha1((r.get("id") or t).encode("utf-8")).hexdigest()[:10]
        live.add(eid)
        if eid in have:
            continue
        by = re.sub(r"\b\d{6,}\b", "", r.get("by") or "").strip(" ,-–") or "Sinh viên"   # ẩn mã số sinh viên
        e = {"id": eid, "g": pick(GN, r.get("g"), "thiet-ke-chung"), "k": pick(KN, r.get("k"), "ly"),
             "t": t[:150], "x": x[:2000], "s": s[:200], "by": by[:100], "st": "da-duyet", "src": "Đóng góp đã duyệt"}
        l = (r.get("l") or "").strip()
        if re.match(r"^https?://", l):
            e["link"] = l[:300]
        ents.append(e); added.append(e); have.add(eid)
    gone = [e for e in ents if e["id"].startswith("e-dg-") and e["id"] not in live and not e.get("boduyet")]
    for e in gone:
        e["boduyet"] = 1                     # chỉ đánh dấu để báo 1 lần, KHÔNG xóa
    if added or gone:
        json.dump(d, open(DATA, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    msg = []
    if added:
        msg.append(f"✅ Duyệt bài: đã đăng {len(added)} bài đóng góp lên web")
        msg += [f"• {e['t']} — {e['by']}" for e in added[:20]]
    if gone:
        msg.append(f"ℹ️ {len(gone)} bài đã đăng nhưng nay không còn đánh dấu Duyệt (robot KHÔNG tự gỡ, nhắn Claude nếu muốn gỡ):")
        msg += [f"• {e['t']}" for e in gone[:10]]
    if msg:
        open(TG, "w", encoding="utf-8").write("\n".join(msg)[:3900])
    print(f"ADDED={len(added)} GONE={len(gone)}")
    print("CHANGED=1" if (added or gone) else "CHANGED=0")
    print("NOTIFY=1" if msg else "NOTIFY=0")


if __name__ == "__main__":
    main()
