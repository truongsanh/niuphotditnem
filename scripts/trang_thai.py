"""Tự đổi trạng thái văn bản theo ngày (giờ Việt Nam), không sửa data.json.

- "sap"  + ngày hiệu lực dd/mm/yyyy đã tới        -> "hl"
- "thay" + "đến dd/mm/yyyy" đã qua hết ngày đó    -> "hh"

Cùng quy tắc với autoSt() trong site/app.js. Dùng cho trang tĩnh, tóm tắt cuối ngày và robot quét buổi sáng.
Chạy trực tiếp: in các văn bản đổi trạng thái đúng hôm nay, mã thoát 0 nếu có, 1 nếu không.
"""
import datetime, json, os, re, sys

VN = datetime.timezone(datetime.timedelta(hours=7))


def hom_nay():
    return datetime.datetime.now(VN).date()


def _ngay(m):
    try:
        return datetime.date(int(m.group(3)), int(m.group(2)), int(m.group(1)))
    except ValueError:
        return None


def trang_thai(r, today):
    """Trả về (trạng thái, ngày hiệu lực ghi trên web) của văn bản r tại ngày today."""
    st, ef = r.get("st"), str(r.get("ef") or "").strip()
    if st == "sap":
        m = re.match(r"(\d{1,2})/(\d{1,2})/(\d{4})", ef)
        d = m and _ngay(m)
        if d and d <= today: return "hl", ef
    elif st == "thay":
        m = re.match(r"đến (?:hết )?(?:ngày )?(\d{1,2})/(\d{1,2})/(\d{4})", ef, re.I)
        d = m and _ngay(m)
        if d and d < today: return "hh", "Hết hiệu lực sau " + d.strftime("%d/%m/%Y")
    return st, r.get("ef")


def ap_dung(data, today=None):
    """Đổi trạng thái ngay trong data (bản đọc vào bộ nhớ). Trả về danh sách (văn bản, trạng thái cũ, trạng thái mới)."""
    today = today or hom_nay(); doi = []
    for r in data.get("regs", []):
        st, ef = trang_thai(r, today)
        if st != r.get("st"):
            doi.append((r, r.get("st"), st)); r["st"], r["ef"], r["tu_doi"] = st, ef, 1
    return doi


if __name__ == "__main__":
    p = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "site", "data.json")
    data = json.load(open(p, encoding="utf-8")); t = hom_nay()
    truoc = {r["id"] for r, _, _ in ap_dung(json.loads(json.dumps(data)), t - datetime.timedelta(days=1))}
    moi = [(r, a, b) for r, a, b in ap_dung(data, t) if r["id"] not in truoc]
    for r, a, b in moi: print(f"{r['c']}: {a} -> {b}")
    sys.exit(0 if moi else 1)
