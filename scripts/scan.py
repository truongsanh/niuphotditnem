#!/usr/bin/env python3
"""Quét văn bản mới (luật, nghị định, thông tư, QCVN, TCVN...) liên quan xây dựng – kiến trúc
bằng Claude API + công cụ web_search, so với site/data.json, rồi thêm mục mới vào data.json.
Kết quả: cập nhật site/data.json và ghi pr_body.md. In "CHANGED=1" nếu có thay đổi.
Chỉ dùng thư viện chuẩn Python."""
import json, os, re, sys, datetime, urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA = os.path.join(ROOT, "site", "data.json")
MODEL = os.environ.get("CLAUDE_MODEL", "claude-sonnet-5-5")
DAYS = int(os.environ.get("SCAN_DAYS", "3"))
API_KEY = os.environ.get("ANTHROPIC_API_KEY", "")
DOMAINS = ["moc.gov.vn", "vbpl.vn", "chinhphu.vn", "congbao.chinhphu.vn", "vanban.chinhphu.vn",
           "tieuchuan.vsqi.gov.vn", "most.gov.vn", "bocongan.gov.vn", "quochoi.vn",
           "thuvienphapluat.vn", "luatvietnam.vn", "baoxaydung.vn"]
GROUPS = ["nha-o","luu-tru","giao-duc","van-hoa","van-phong","thuong-mai","y-te","the-thao","giao-thong",
          "cong-nghiep","ton-giao","nong-nghiep","ngoai-that","ha-tang","thiet-ke-chung","bao-ton","khi-hau","dac-thu","all"]
ST = {"hl","sap","thay","kt","dt","hh"}
LOAI = {"luat","nd","tt","qd","nq","cv","qcvn","tcvn","tcn"}

def norm(code):
    return re.sub(r"[^0-9a-z]", "", code.lower().replace("đ", "d"))

def ask_claude(today, existing_sample):
    prompt = f"""Hôm nay là {today}. Hãy tìm trên web các văn bản của Việt Nam được BAN HÀNH, CÔNG BỐ, BẮT ĐẦU CÓ HIỆU LỰC, hoặc BỊ THAY THẾ/BÃI BỎ trong {DAYS} ngày gần nhất, thuộc lĩnh vực: xây dựng, kiến trúc, quy hoạch đô thị và nông thôn, nhà ở, kinh doanh bất động sản, đất đai liên quan xây dựng, phòng cháy chữa cháy công trình, cảnh quan/cây xanh/công viên, nội thất, di sản/bảo tồn, hạ tầng kỹ thuật, vật liệu xây dựng.
Loại văn bản: luật, nghị quyết, nghị định, thông tư, quyết định (Bộ Xây dựng, Thủ tướng), QCVN, TCVN (quyết định công bố TCVN của Bộ KH&CN), công văn hướng dẫn quan trọng.
Tìm bằng nhiều truy vấn riêng biệt (ví dụ: Bộ Xây dựng ban hành thông tư, nghị định xây dựng, công bố tiêu chuẩn quốc gia, quy chuẩn kỹ thuật quốc gia BXD, phòng cháy chữa cháy nghị định, quy hoạch đô thị nghị định), kèm tháng/năm hiện tại.
QUY TẮC: không bịa số hiệu, ngày hay nội dung; mỗi văn bản phải có url nguồn bạn đã thấy; thông tin chưa chắc thì để trống và đặt st="kt". Bỏ qua văn bản cũ hơn {DAYS*3} ngày trừ khi vừa đổi trạng thái hiệu lực.
Vài số hiệu đã có trong danh mục (không cần liệt kê lại): {existing_sample}

Trả lời DUY NHẤT một mảng JSON đặt trong thẻ <json></json>. Mỗi phần tử:
{{"c": "số hiệu đầy đủ, ví dụ Thông tư 12/2026/TT-BXD hoặc TCVN 1234:2026",
 "n": "trích yếu/tên",
 "loai": một trong {sorted(LOAI)},
 "st": một trong hl (đang hiệu lực), sap (sắp có hiệu lực), thay (sắp bị thay thế), kt (cần kiểm tra), dt (dự thảo), hh (hết hiệu lực),
 "ef": "ngày hiệu lực dd/mm/yyyy hoặc rỗng",
 "issued": "ngày ban hành dd/mm/yyyy hoặc rỗng",
 "cq": "cơ quan ban hành",
 "cd": "chủ đề ngắn: xay-dung | kien-truc | quy-hoach | nha-o | dat-dai | canh-quan | pccc | di-san | tieu-chuan | nang-luong | ha-tang | vat-lieu | thi-cong | ket-cau | co-dien | noi-that | moi-truong | giao-thong",
 "g": danh sách nhóm công trình trong {GROUPS},
 "replaces": ["số hiệu văn bản bị thay thế/bãi bỏ nếu có"],
 "summary": "1–2 câu nội dung chính",
 "url": "link nguồn"}}
Nếu không có gì mới, trả về <json>[]</json>."""
    body = {"model": MODEL, "max_tokens": 8000,
            "tools": [{"type": "web_search_20250305", "name": "web_search", "max_uses": 12, "allowed_domains": DOMAINS}],
            "messages": [{"role": "user", "content": prompt}]}
    req = urllib.request.Request("https://api.anthropic.com/v1/messages", data=json.dumps(body).encode(),
        headers={"x-api-key": API_KEY, "anthropic-version": "2023-06-01", "content-type": "application/json"})
    with urllib.request.urlopen(req, timeout=600) as r:
        res = json.load(r)
    text = "".join(b.get("text", "") for b in res.get("content", []) if b.get("type") == "text")
    m = re.search(r"<json>(.*?)</json>", text, re.S)
    if not m:
        print("Không đọc được JSON từ phản hồi:", text[:500], file=sys.stderr)
        return []
    return json.loads(m.group(1))

def merge(data, cands, today):
    regs = data["regs"]
    have = {norm(r["c"]): r for r in regs}
    added, changed = [], []
    for c in cands:
        code = (c.get("c") or "").strip()
        if not code or not (c.get("url") or "").startswith("http"):
            continue
        st = c.get("st") if c.get("st") in ST else "kt"
        key = norm(code)
        if key in have:
            r = have[key]
            if st != r.get("st") and st in ("hl", "hh", "thay"):
                old = r.get("st"); r["st"] = st
                if c.get("ef"): r["ef"] = c["ef"]
                r["note"] = f"[Tự động {today}] Trạng thái đổi {old}→{st}, nguồn: {c['url']}. " + r.get("note", "")
                changed.append(r)
            continue
        g = [x for x in (c.get("g") or []) if x in GROUPS] or ["thiet-ke-chung"]
        loai = c.get("loai") if c.get("loai") in LOAI else "tt"
        y = None
        m = re.findall(r"(?:19|20)\d\d", code + " " + (c.get("issued") or ""))
        if m: y = int(m[0])
        note = f"[Tự động phát hiện {today}, admin đã duyệt] " + (c.get("summary") or "")
        if c.get("issued"): note += f" Ban hành {c['issued']}."
        if c.get("replaces"): note += " Thay thế: " + ", ".join(c["replaces"]) + "."
        r = {"id": "r-auto-" + key[:40], "c": code, "n": c.get("n", ""), "g": g, "st": st, "ef": c.get("ef", ""),
             "note": note.strip(), "loai": loai, "cd": c.get("cd") or "xay-dung", "url": c["url"], "cq": c.get("cq", ""), "auto": today}
        if y: r["y"] = y
        regs.append(r); have[key] = r; added.append(r)
        for old in c.get("replaces") or []:
            o = have.get(norm(old))
            if o and o.get("st") != "hh":
                o["st"] = "thay" if st == "sap" else "hh"
                o["note"] = f"[Tự động {today}] Bị thay bởi {code}. " + o.get("note", "")
                changed.append(o)
    return added, changed

def main():
    today = datetime.datetime.now(datetime.timezone(datetime.timedelta(hours=7))).strftime("%d/%m/%Y")
    data = json.load(open(DATA, encoding="utf-8"))
    if os.environ.get("SCAN_INPUT"):            # chạy thử với file kết quả có sẵn
        cands = json.load(open(os.environ["SCAN_INPUT"], encoding="utf-8"))
    else:
        if not API_KEY:
            sys.exit("Thiếu ANTHROPIC_API_KEY")
        sample = ", ".join(r["c"] for r in data["regs"] if r.get("loai") in ("luat", "nd", "tt", "qcvn"))[:3000]
        cands = ask_claude(today, sample)
    added, changed = merge(data, cands, today)
    if not added and not changed:
        print("CHANGED=0"); return
    json.dump(data, open(DATA, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    lines = [f"## Văn bản mới phát hiện ngày {today}", "",
             "Robot đã tìm và phân loại sơ bộ. **Kiểm tra từng dòng với link nguồn**, sửa trong tab *Files changed* nếu cần, rồi bấm **Merge** để đăng lên web. Không đồng ý thì bấm **Close**.", ""]
    if added:
        lines += ["### Thêm mới", "", "| Số hiệu | Nội dung | Trạng thái | Hiệu lực | Nguồn |", "|---|---|---|---|---|"]
        lines += [f"| {r['c']} | {r['n']} | {r['st']} | {r.get('ef','')} | [link]({r['url']}) |" for r in added]
    if changed:
        lines += ["", "### Đổi trạng thái", ""] + [f"- {r['c']}: → **{r['st']}**" for r in changed]
    open(os.path.join(ROOT, "pr_body.md"), "w", encoding="utf-8").write("\n".join(lines) + "\n")
    open(os.path.join(ROOT, "pr_title.txt"), "w", encoding="utf-8").write(f"Văn bản mới {today}: {len(added)} thêm, {len(changed)} đổi trạng thái")
    print("CHANGED=1")

if __name__ == "__main__":
    main()
