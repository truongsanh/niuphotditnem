# -*- coding: utf-8 -*-
"""Kiểm tra site/data.json trước khi đăng web. Lỗi nặng (web có thể trắng trang hoặc hiện sai) -> thoát mã 1, KHÔNG đăng.
Cảnh báo nhẹ chỉ in ra, vẫn cho đăng. Chạy: python scripts/check_data.py"""
import json, os, re, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA = os.path.join(ROOT, "site", "data.json")
ST = {"hl", "sap", "thay", "kt", "hh", "dt"}
LOAI = {"", "tcn", "luat", "nq", "cv", "nd", "tt", "qd", "qcvn", "tcvn"}
KIND = {"ly", "qt", "sl", "gt", "da"}
errs, warns = [], []


def err(m): errs.append(m)
def warn(m): warns.append(m)


def main():
    try:
        raw = open(DATA, encoding="utf-8").read()
        d = json.loads(raw)
    except Exception as e:
        print(f"LỖI: data.json không đọc được ({e})"); sys.exit(1)
    if len(raw) > 5_000_000: err(f"data.json quá lớn ({len(raw)//1024} KB)")
    for k, t in [("groups", list), ("entries", list), ("regs", list), ("steps", list), ("aff", list), ("faq", list), ("about", dict)]:
        if not isinstance(d.get(k), t): err(f"thiếu mục '{k}' hoặc sai kiểu")
    if errs: report(); return
    # danh sách chủ đề hợp lệ lấy từ chính giao diện (site/app.js), để hai nơi luôn khớp nhau
    js = os.path.join(ROOT, "site", "app.js")
    html = open(js if os.path.exists(js) else os.path.join(ROOT, "site", "index.html"), encoding="utf-8").read()
    m = re.search(r"var CD=\{(.*?)\};", html)
    CD = set(re.findall(r'"([a-z-]+)":', m.group(1))) if m else set()
    G = set()
    for g in d["groups"]:
        if not g.get("id") or not g.get("name"): err(f"nhóm thiếu id/name: {g}")
        if not isinstance(g.get("types"), list): err(f"nhóm {g.get('id')}: 'types' phải là danh sách")
        G.add(g.get("id"))
    ids = set()
    for i, r in enumerate(d["regs"]):
        tag = f"văn bản #{i} ({r.get('c', '?')})"
        for k in ("id", "c", "n", "st"):
            if not isinstance(r.get(k), str) or not r.get(k).strip(): err(f"{tag}: thiếu '{k}'")
        if r.get("id") in ids: err(f"{tag}: trùng id {r.get('id')}")
        ids.add(r.get("id"))
        if r.get("st") not in ST: err(f"{tag}: trạng thái '{r.get('st')}' không hợp lệ")
        if not isinstance(r.get("g"), list) or not r["g"]: err(f"{tag}: 'g' (nhóm công trình) phải là danh sách không rỗng")
        else:
            bad = [x for x in r["g"] if x != "all" and x not in G]
            if bad: err(f"{tag}: nhóm không tồn tại {bad}")
        if r.get("loai", "") not in LOAI: warn(f"{tag}: loại '{r.get('loai')}' lạ")
        if CD and r.get("cd") and r["cd"] not in CD: warn(f"{tag}: chủ đề '{r['cd']}' chưa có trong giao diện")
        if r.get("url") and not str(r["url"]).startswith("https://"): err(f"{tag}: link phải bắt đầu bằng https://")
        if re.search(r"[Ѐ-ӿ]", r.get("c", "") + r.get("n", "")): warn(f"{tag}: có chữ Kirin lẫn vào")
        if r.get("y") is not None and not isinstance(r["y"], int): err(f"{tag}: năm 'y' phải là số")
        if r.get("tinh") is not None and (not isinstance(r["tinh"], str) or not r["tinh"].strip()): err(f"{tag}: 'tinh' (tỉnh/thành) phải là chữ")
        if r.get("vf") is not None and (not isinstance(r["vf"], str) or not r["vf"].strip()): err(f"{tag}: 'vf' (đã xác thực) phải là chữ, ví dụ \"02/12/2026 – KTS. A\"")
        if "UBND" in r.get("c", "") and not r.get("tinh"): warn(f"{tag}: văn bản UBND nên có 'tinh' để lọc theo địa phương")
    ids = set()
    for i, e in enumerate(d["entries"]):
        tag = f"mục tra cứu #{i} ({e.get('t', '?')[:40]})"
        for k in ("id", "g", "k", "t", "x"):
            if not e.get(k): err(f"{tag}: thiếu '{k}'")
        if e.get("id") in ids: err(f"{tag}: trùng id")
        ids.add(e.get("id"))
        if e.get("g") not in G: err(f"{tag}: nhóm '{e.get('g')}' không tồn tại")
        if e.get("k") not in KIND: err(f"{tag}: loại '{e.get('k')}' không hợp lệ")
        if e.get("rv") is not None and (not isinstance(e["rv"], str) or not e["rv"].strip()): err(f"{tag}: 'rv' (người đối chiếu) phải là chữ, ví dụ \"ThS. KTS. Nguyễn Văn A – 12/2026\"")
    reg_ids = {r["id"] for r in d["regs"]}
    ent_ids = {e["id"] for e in d["entries"]}
    for e in d["entries"]:
        tag = f"mục tra cứu {e.get('id')}"
        if e.get("d") is not None and not isinstance(e["d"], str): err(f"{tag}: 'd' (nội dung chi tiết) phải là chữ")
        for x in e.get("rf") or []:
            if x not in reg_ids: warn(f"{tag}: văn bản liên quan '{x}' không còn trong danh mục")
        for x in e.get("bk") or []:
            if x not in ent_ids: warn(f"{tag}: sách liên quan '{x}' không còn")
    for s in d["steps"]:
        for x in s.get("docs", []):
            if x not in reg_ids: warn(f"quy trình bước {s.get('n')}: văn bản '{x}' không còn trong danh mục")
    for i, a in enumerate(d["aff"]):
        if not a.get("ten"): err(f"sản phẩm #{i}: thiếu tên")
        if not str(a.get("link", "")).startswith("https://"): err(f"sản phẩm #{i} ({a.get('ten')}): link phải là https://")
    FY = {"", "Nguyên lý", "Quy chuẩn", "Thủ tục", "Tài liệu", "Địa phương"}
    step_ids = {"s%s" % s.get("n") for s in d["steps"]}
    # 11 hạng mục cấp 1 + tài nguyên có siêu dữ liệu (luận văn, mục 3.4)
    cat_ids = {c.get("id") for c in d.get("cats", [])}
    res_ids = set()
    for x in d.get("res", []):
        tag = f"tài nguyên {x.get('id')}"
        for k in ("id", "cat", "t", "x"):
            if not x.get(k): err(f"{tag}: thiếu '{k}'")
        if x.get("id") in res_ids or x.get("id") in ent_ids: err(f"{tag}: trùng id")
        res_ids.add(x.get("id"))
        if cat_ids and x.get("cat") not in cat_ids: err(f"{tag}: hạng mục '{x.get('cat')}' không tồn tại")
        if x.get("url") and not str(x["url"]).startswith("https://"): err(f"{tag}: link phải là https://")
        if x.get("vs", "cho") not in ("cho", "xt", "robot"): err(f"{tag}: trạng thái xác minh '{x.get('vs')}' lạ")
        for g in x.get("g", []):
            if g not in G: err(f"{tag}: nhóm '{g}' không tồn tại")
        for r in x.get("rf", []):
            if r not in reg_ids: warn(f"{tag}: văn bản '{r}' không còn")
    for x in d.get("res", []):
        for r in x.get("rel", []):
            if r not in res_ids: warn(f"tài nguyên {x['id']}: liên kết '{r}' không tồn tại")
    ent_ids = ent_ids | res_ids
    for f in d["faq"]:
        if not f.get("q"): err("câu hỏi gợi ý thiếu 'q'")
        if f.get("y", "") not in FY: warn(f"câu hỏi gợi ý '{f.get('q', '')[:40]}': dạng '{f.get('y')}' lạ")
        for x in f.get("r") or []:
            if x not in reg_ids and x not in ent_ids and x not in step_ids: warn(f"câu hỏi gợi ý '{f.get('q', '')[:40]}': tài liệu '{x}' không tồn tại")
    report(d)


def report(d=None):
    if d: print(f"data.json: {len(d['regs'])} văn bản, {len(d['entries'])} mục tra cứu, {len(d['aff'])} sản phẩm, {len(d['faq'])} câu hỏi gợi ý")
    for w in warns[:30]: print("  cảnh báo:", w)
    if len(warns) > 30: print(f"  … và {len(warns) - 30} cảnh báo khác")
    for e in errs[:50]: print("::error::" + e)
    if errs:
        print(f"KHÔNG ĐẠT: {len(errs)} lỗi – không đăng web để tránh hỏng trang."); sys.exit(1)
    print("ĐẠT: dữ liệu hợp lệ.")


if __name__ == "__main__":
    main()
