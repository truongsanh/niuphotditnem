# -*- coding: utf-8 -*-
"""Sinh trang tĩnh cho Google (SEO) lúc đăng web – KHÔNG commit các tệp sinh ra (xem .gitignore).

Trang chính (index.html + app.js) vẽ nội dung bằng JavaScript và dùng đường dẫn có dấu #, nên Google khó đọc.
Script này đọc site/data.json và tạo các trang HTML thật, có tiêu đề, mô tả, nội dung đầy đủ:
  /nhom/<id>/          – 18 nhóm công trình (nguyên lý, quy chuẩn, văn bản liên quan)
  /van-ban/<slug>/     – từng văn bản "dùng được" (văn bản cũ trong Kho tham khảo chỉ có trong cẩm nang)
  /van-ban/            – danh mục văn bản theo nhóm
  /quy-trinh/          – quy trình thủ tục xây dựng
  /sitemap.xml, /robots.txt
Mỗi trang có nút mở vào cẩm nang đầy đủ (tìm kiếm, bộ lọc, trợ lý AI). Chạy: python3 scripts/build_static.py"""
import collections, datetime as dt, html, json, os, re, shutil, unicodedata
import trang_thai

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SITE_DIR = os.path.join(ROOT, "site")
BASE = "https://niuphotdietnom.pages.dev"
OUT_DIRS = ["nhom", "van-ban", "quy-trinh"]
TODAY = dt.datetime.now(dt.timezone(dt.timedelta(hours=7))).strftime("%Y-%m-%d")
ST = {"hl": ("Đang hiệu lực", "b-hl"), "sap": ("Sắp có hiệu lực", "b-sap"), "thay": ("Sắp bị thay thế", "b-thay"),
      "kt": ("Cần kiểm tra hiệu lực", "b-kt"), "hh": ("Hết hiệu lực", "b-hh"), "dt": ("Dự thảo / chưa ban hành", "b-sap")}
LOAI = {"tcn": "Tiêu chuẩn ngành", "luat": "Luật", "nq": "Nghị quyết", "cv": "Công văn hướng dẫn", "nd": "Nghị định",
        "tt": "Thông tư", "qd": "Quyết định", "qcvn": "QCVN", "tcvn": "TCVN"}
KIND = {"ly": "Nguyên lý thiết kế", "qt": "Quy tắc & quy chuẩn", "sl": "Hình ảnh, số liệu tham khảo", "gt": "Giáo trình", "da": "Đồ án tham khảo"}
e = lambda s: html.escape(str(s or ""), quote=True)


def is_core(r):   # giống isCore() trong app.js
    if r.get("tu_doi"): return True   # vừa tự hết hiệu lực: giữ trang (ghi rõ "Hết hiệu lực") để link trên Google không hỏng
    return r["st"] in ("hl", "sap", "thay", "dt") or (r["st"] == "kt" and ((r.get("y") or 0) >= 2010 or r.get("loai") in ("luat", "nd", "tt", "qcvn", "qd", "nq", "cv")))


def slug(s):
    s = unicodedata.normalize("NFD", str(s).replace("đ", "d").replace("Đ", "D"))
    s = "".join(c for c in s if unicodedata.category(c) != "Mn").lower()
    return re.sub(r"[^a-z0-9]+", "-", s).strip("-")[:80] or "van-ban"


def cut(s, n):
    s = " ".join(str(s or "").split())
    return s if len(s) <= n else s[:n - 1].rstrip() + "…"


def page(path, title, desc, body, app_link, crumbs):
    """Khung chung: dùng /app.css của trang chính để giao diện thống nhất."""
    url = BASE + path
    nav = " › ".join(f'<a href="{e(u)}">{e(t)}</a>' if u else f"<span>{e(t)}</span>" for t, u in crumbs)
    ld = json.dumps({"@context": "https://schema.org", "@type": "BreadcrumbList", "itemListElement": [
        {"@type": "ListItem", "position": i + 1, "name": t, **({"item": BASE + u} if u else {"item": url})} for i, (t, u) in enumerate(crumbs)]},
        ensure_ascii=False).replace("<", "\\u003c")
    return f"""<!DOCTYPE html>
<html lang="vi">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{e(title)} | Niu Phớt Diệt Nôm</title>
<meta name="description" content="{e(cut(desc, 300))}">
<meta name="theme-color" content="#eceef0">
<script>try{{var t=localStorage.getItem("nd_theme");document.documentElement.setAttribute("data-theme",t==="dark"||t==="light"?t:(matchMedia("(prefers-color-scheme:dark)").matches?"dark":"light"))}}catch(e){{}}</script>
<link rel="canonical" href="{e(url)}">
<link rel="icon" href="/favicon.svg" type="image/svg+xml"><link rel="icon" href="/favicon.ico" sizes="any"><link rel="apple-touch-icon" href="/img/apple-touch-icon.png">
<meta property="og:type" content="article"><meta property="og:site_name" content="Niu Phớt Diệt Nôm"><meta property="og:locale" content="vi_VN">
<meta property="og:url" content="{e(url)}"><meta property="og:title" content="{e(title)}"><meta property="og:description" content="{e(cut(desc, 200))}">
<meta property="og:image" content="{BASE}/img/og.jpg"><meta name="twitter:card" content="summary_large_image">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Be+Vietnam+Pro:wght@400;500;600&family=Source+Serif+4:opsz,wght@8..60,500;8..60,600&display=swap">
<link rel="stylesheet" href="/app.css">
<style>.st-cta{{display:flex;flex-wrap:wrap;gap:10px;align-items:center;margin:18px 0 6px}}.st-crumb{{font-size:13px;color:var(--mut);margin:0 0 10px}}.st-crumb a{{color:var(--mut)}}.st-list{{list-style:none;padding:4px 18px;margin:0 0 12px}}.st-list li{{padding:10px 0;border-top:1px solid var(--line)}}.st-list li:first-child{{border-top:0}}.st-list small{{display:block;color:var(--mut)}}.st-dl{{display:grid;grid-template-columns:140px 1fr;gap:6px 14px;margin:8px 0}}.st-dl dt{{color:var(--mut);font-size:13px}}.st-dl dd{{margin:0}}@media(max-width:600px){{.st-dl{{grid-template-columns:1fr}}.st-dl dt{{margin-top:6px}}}}body{{padding-bottom:0!important}}</style>
<script type="application/ld+json">{ld}</script>
</head>
<body>
<div class="top"><div class="top-in"><a class="brand" href="/" style="text-decoration:none;color:inherit"><div class="logo"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 21h18"/><path d="M5 21V10l7-5 7 5v11"/><path d="M10 21v-5h4v5"/></svg></div><div><b>Niu Phớt Diệt Nôm</b><small>Cẩm nang tra cứu dữ liệu Kiến trúc online</small></div></a></div></div>
<main class="wrap">
<nav class="st-crumb" aria-label="Đường dẫn">{nav}</nav>
{body}
<div class="st-cta"><a class="btn p" href="{e(app_link)}" style="text-decoration:none">Mở trong cẩm nang – tìm kiếm, bộ lọc, trợ lý AI →</a></div>
<p class="note">Cẩm nang không thay thế văn bản gốc. Hãy đối chiếu bản còn hiệu lực trước khi áp dụng vào thiết kế. Cập nhật {TODAY[8:10]}/{TODAY[5:7]}/{TODAY[:4]}.</p>
</main>
<footer class="foot" style="cursor:default"><div><b>Niu Phớt Diệt Nôm</b> – Cẩm nang tra cứu dữ liệu Kiến trúc Việt Nam · Công ty Noron Group</div><div><a href="/van-ban/">Danh mục văn bản</a> · <a href="/quy-trinh/">Quy trình thủ tục</a> · <a href="/">Trang chủ</a></div></footer>
</body>
</html>
"""


def fmt_d(t):
    """Giống fmtD() trong app.js: '## ' tiêu đề, '- ' gạch đầu dòng, **đậm**."""
    out, in_l = [], False
    bold = lambda x: re.sub(r"\*\*(.+?)\*\*", r"<b>\1</b>", e(x))
    for l in str(t or "").split("\n"):
        l = l.strip()
        if not l: continue
        if l.startswith("- "):
            if not in_l: out.append("<ul>"); in_l = True
            out.append(f"<li>{bold(l[2:])}</li>"); continue
        if in_l: out.append("</ul>"); in_l = False
        out.append(f"<h3 style=\"font-size:15px;margin:12px 0 4px\">{bold(l[3:])}</h3>" if l.startswith("## ") else f"<p>{bold(l)}</p>")
    if in_l: out.append("</ul>")
    return "".join(out)


def badge(text, cls=""):
    return f'<span class="bd {cls}">{e(text)}</span>'


def reg_links(r):
    code = re.sub(r"\s*\(.*?\)\s*", " ", r["c"]).strip()
    u, out = r.get("url") or "", []
    news = bool(re.search(r"news\.google\.|baomoi\.|vnexpress\.|tuoitre\.|thanhnien\.", u))
    if u.startswith("https://") and not news:
        out.append(f'<a href="{e(u)}" rel="noopener" target="_blank"><b>Văn bản gốc ↗</b></a>')
    out.append(f'<a href="https://thuvienphapluat.vn/page/tim-van-ban.aspx?keyword={e(_q(code))}" rel="noopener" target="_blank">Thư viện Pháp luật ↗</a>')
    if u.startswith("https://") and news:
        out.append(f'<a href="{e(u)}" rel="noopener" target="_blank">Tin báo ↗</a>')
    return " · ".join(out)


def _q(s):
    from urllib.parse import quote
    return quote(s, safe="")


def main():
    d = json.load(open(os.path.join(SITE_DIR, "data.json"), encoding="utf-8"))
    trang_thai.ap_dung(d)                                # tự đổi "sắp có hiệu lực" / "sắp bị thay" theo ngày
    for x in OUT_DIRS:                                   # xóa bản sinh cũ
        shutil.rmtree(os.path.join(SITE_DIR, x), ignore_errors=True)
    groups = {g["id"]: g for g in d["groups"]}
    core = [r for r in d["regs"] if is_core(r)]
    used, url_of = set(), {}
    for r in core:                                      # đường dẫn ổn định theo số hiệu
        s = slug(r["c"])
        if s in used: s = f"{s}-{slug(r['id'])}"
        used.add(s); url_of[r["id"]] = f"/van-ban/{s}/"
    steps_of = collections.defaultdict(list)
    for st in d.get("steps", []):
        for x in st.get("docs", []): steps_of[x].append(st)
    SO = {"hl": 0, "sap": 1, "thay": 2, "dt": 3, "kt": 4, "hh": 5}
    urls = [("/", "1.0")]

    def write(path, content):
        fp = os.path.join(SITE_DIR, path.strip("/"), "index.html")
        os.makedirs(os.path.dirname(fp), exist_ok=True)
        open(fp, "w", encoding="utf-8").write(content)

    def reg_li(r):
        s = ST.get(r["st"], ST["kt"])
        return f'<li><a href="{url_of[r["id"]]}"><b>{e(r["c"])}</b></a> {badge(s[0], s[1])}<small>{e(cut(r["n"], 160))}</small></li>'

    # ---- trang văn bản
    for r in core:
        s = ST.get(r["st"], ST["kt"])
        gl = [groups[g]["name"] if g in groups else "Áp dụng chung" for g in r["g"]]
        gl_html = ", ".join(f'<a href="/nhom/{g}/">{e(groups[g]["name"])}</a>' if g in groups else "Áp dụng chung mọi loại công trình" for g in r["g"])
        rel = [x for x in core if x["id"] != r["id"] and x.get("cd") == r.get("cd") and set(x["g"]) & set(r["g"])]
        rel.sort(key=lambda x: (SO.get(x["st"], 9), -(x.get("y") or 0)))
        stamp = "" if r["st"] == "kt" else f'<span class="stamp st-now {s[1]}" aria-hidden="true">{e(s[0])}</span>'
        body = f"""<article class="card">{stamp}<h1 style="font-size:clamp(24px,3.6vw,32px);margin:0 0 6px">{e(r["c"])}</h1>
<p style="font-size:16px;margin:0 0 10px">{e(r["n"])}</p>
<div class="badges">{badge(s[0], s[1])}{badge(LOAI.get(r.get("loai"), ""), "b-n") if r.get("loai") in LOAI else ""}</div>
<dl class="st-dl"><dt>Trạng thái</dt><dd>{e(s[0])}</dd>
{f'<dt>Hiệu lực</dt><dd>{e(r["ef"])}</dd>' if r.get("ef") else ""}
{f'<dt>Năm ban hành</dt><dd>{e(r["y"])}</dd>' if r.get("y") else ""}
{f'<dt>Cơ quan</dt><dd>{e(r["cq"])}</dd>' if r.get("cq") else ""}
<dt>Nhóm công trình</dt><dd>{gl_html}</dd>
{f'<dt>Ghi chú</dt><dd>{e(r["note"])}</dd>' if r.get("note") else ""}
<dt>Tra văn bản</dt><dd>{reg_links(r)}</dd></dl></article>"""
        if steps_of[r["id"]]:
            body += '<div class="sec-h"><h3>Dùng ở bước nào trong thủ tục</h3></div><ul class="st-list card">' + "".join(
                f'<li><a href="/quy-trinh/#buoc-{st["n"]}">Bước {st["n"]}: {e(st["t"])}</a></li>' for st in steps_of[r["id"]]) + "</ul>"
        if rel:
            body += '<div class="sec-h"><h3>Văn bản liên quan</h3></div><ul class="st-list card">' + "".join(reg_li(x) for x in rel[:8]) + "</ul>"
        desc = f'{r["c"]}: {r["n"]}. Trạng thái: {s[0]}' + (f', hiệu lực {r["ef"]}' if r.get("ef") else "") + f'. Áp dụng cho: {", ".join(gl)}.'
        write(url_of[r["id"]], page(url_of[r["id"]], f'{r["c"]} – {cut(r["n"], 70)}', desc, body,
                                    "/#/search/" + _q(r["c"]), [("Trang chủ", "/"), ("Văn bản", "/van-ban/"), (r["c"], None)]))
        urls.append((url_of[r["id"]], "0.6" if r["st"] == "kt" else "0.8"))

    # ---- trang nhóm công trình
    E = d["entries"]
    for g in d["groups"]:
        ents = [x for x in E if x["g"] == g["id"]]
        regs = sorted([r for r in core if g["id"] in r["g"] or "all" in r["g"]], key=lambda r: (SO.get(r["st"], 9), -(r.get("y") or 0)))
        body = f"""<h1 style="font-size:clamp(26px,4vw,36px);margin:0 0 6px">{e(g["name"])}</h1>
<p class="mut" style="margin:0 0 6px">Tương ứng nhóm trong Neufert: {e(g.get("neufert", ""))}</p>
<div class="types">{"".join(f"<span>{e(t)}</span>" for t in g.get("types", []))}</div>"""
        for k, kn in KIND.items():
            L = [x for x in ents if x["k"] == k]
            if not L: continue
            body += f'<div class="sec-h"><h2 style="font-size:20px">{e(kn)}</h2><span>{len(L)}</span></div>'
            for x in L:
                tag = badge("Đã đối chiếu · " + x["rv"], "b-ok") if x.get("rv") else ""
                more = f'<details class="ly-more"><summary><span class="lm-o">Xem chi tiết nguyên lý</span><span class="lm-c">Thu gọn</span></summary><div class="ly-d">{fmt_d(x["d"])}</div></details>' if x.get("d") else ""
                body += f'<div class="card entry {e(k)}"><h3 style="font-size:17px;margin:0 0 6px">{e(x["t"])}</h3><div class="badges">{tag}</div><p>{e(x["x"])}</p>{more}<div class="src">Nguồn / đối chiếu: {e(x.get("s") or "chưa ghi")}</div></div>'
        if regs:
            body += f'<div class="sec-h"><h2 style="font-size:20px">Văn bản, quy chuẩn áp dụng</h2><span>{len(regs)}</span></div><ul class="st-list card">' + "".join(reg_li(r) for r in regs[:60]) + "</ul>"
            if len(regs) > 60: body += f'<p class="note">… và {len(regs) - 60} văn bản khác trong cẩm nang.</p>'
        desc = f'Nguyên lý thiết kế, quy chuẩn và văn bản pháp luật cho {g["name"].lower()}: {", ".join(g.get("types", [])[:5])}. {len(ents)} mục tra cứu, {len(regs)} văn bản có trạng thái hiệu lực.'
        write(f'/nhom/{g["id"]}/', page(f'/nhom/{g["id"]}/', f'Thiết kế {g["name"]} – nguyên lý, quy chuẩn, văn bản', desc, body,
                                        f'/#/group/{g["id"]}', [("Trang chủ", "/"), ("Nhóm công trình", None), (g["name"], None)]))
        urls.append((f'/nhom/{g["id"]}/', "0.9"))

    # ---- danh mục văn bản
    body = '<h1 style="font-size:clamp(26px,4vw,36px);margin:0 0 6px">Danh mục văn bản pháp luật, quy chuẩn &amp; tiêu chuẩn</h1>'
    body += f'<p class="mut">{len(core)} văn bản dùng được cho thiết kế kiến trúc, xếp theo nhóm công trình. Mỗi văn bản ghi trạng thái hiệu lực và link tra văn bản gốc.</p>'
    for g in [{"id": "all", "name": "Áp dụng chung mọi loại công trình"}] + d["groups"]:
        L = sorted([r for r in core if g["id"] in r["g"]], key=lambda r: (SO.get(r["st"], 9), r["c"]))
        if not L: continue
        head = f'<a href="/nhom/{g["id"]}/">{e(g["name"])}</a>' if g["id"] in groups else e(g["name"])
        body += f'<div class="sec-h"><h2 style="font-size:20px">{head}</h2><span>{len(L)}</span></div><ul class="st-list card">' + "".join(reg_li(r) for r in L) + "</ul>"
    write("/van-ban/", page("/van-ban/", "Danh mục văn bản pháp luật, quy chuẩn xây dựng – kiến trúc", f"{len(core)} luật, nghị định, thông tư, QCVN, TCVN về xây dựng, kiến trúc, quy hoạch, PCCC – có trạng thái hiệu lực và link văn bản gốc.",
                            body, "/#/regs", [("Trang chủ", "/"), ("Văn bản", None)]))
    urls.append(("/van-ban/", "0.9"))

    # ---- quy trình thủ tục
    byid = {r["id"]: r for r in d["regs"]}
    body = '<h1 style="font-size:clamp(26px,4vw,36px);margin:0 0 6px">Quy trình thủ tục xây dựng</h1><p class="mut">Các bước từ thông tin quy hoạch, xin phép xây dựng đến hoàn công và cấp sổ, kèm văn bản áp dụng ở từng bước.</p>'
    for st in d.get("steps", []):
        docs = []
        for x in st.get("docs", []):
            r = byid.get(x)
            if not r: continue
            s = ST.get(r["st"], ST["kt"])
            docs.append(f'<a class="bd {s[1]}" style="text-decoration:none" href="{url_of[x]}">{e(r["c"])}</a>' if x in url_of else badge(r["c"], s[1]))
        body += f'<div class="card" id="buoc-{st["n"]}"><h2 style="font-size:18px;margin:0 0 6px">Bước {st["n"]}. {e(st["t"])}</h2><p>{e(st["x"])}</p><div class="badges">{"".join(docs)}</div></div>'
    write("/quy-trinh/", page("/quy-trinh/", "Quy trình thủ tục xây dựng: quy hoạch, xin phép, hoàn công", "Tóm tắt các bước thủ tục xây dựng tại Việt Nam theo văn bản hiện hành: thông tin quy hoạch, thẩm định, PCCC, giấy phép xây dựng, nghiệm thu, hoàn công.",
                              body, "/#/steps", [("Trang chủ", "/"), ("Quy trình thủ tục", None)]))
    urls.append(("/quy-trinh/", "0.9"))

    # ---- sitemap + robots
    sm = ['<?xml version="1.0" encoding="UTF-8"?>', '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">']
    sm += [f"<url><loc>{BASE}{html.escape(u)}</loc><lastmod>{TODAY}</lastmod><priority>{p}</priority></url>" for u, p in urls]
    sm.append("</urlset>")
    open(os.path.join(SITE_DIR, "sitemap.xml"), "w", encoding="utf-8").write("\n".join(sm) + "\n")
    open(os.path.join(SITE_DIR, "robots.txt"), "w", encoding="utf-8").write(f"User-agent: *\nAllow: /\nDisallow: /api/\n\nSitemap: {BASE}/sitemap.xml\n")
    print(f"Trang tĩnh: {len(core)} văn bản, {len(d['groups'])} nhóm, danh mục, quy trình; sitemap {len(urls)} địa chỉ.")


if __name__ == "__main__":
    main()
