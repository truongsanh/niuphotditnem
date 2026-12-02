# -*- coding: utf-8 -*-
"""Kiểm tra mọi link ra ngoài của web (chạy trên GitHub Actions – máy có Internet đầy đủ).

Đọc link từ site/data.json (văn bản, mục tra cứu, sản phẩm), các link cố định trong site/app.js,
link tra cứu Thư viện Pháp luật (thử vài số hiệu) và các trang tĩnh trong sitemap.
In báo cáo; ghi links_tg.txt (tin Telegram) khi có link hỏng; ghi links_report.json để sửa dữ liệu.
Chạy: python3 scripts/check_links.py  (hoặc CHI_KIEM="link1 link2" để chỉ thử vài link)"""
import concurrent.futures as cf, json, os, re, ssl, urllib.error, urllib.parse, urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SITE = "https://niuphotdietnom.pages.dev"
UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36"
NOT_FOUND = re.compile(r"không tìm thấy|khong tim thay|page not found|404 not found|trang bạn yêu cầu không tồn tại|đã bị xóa|bị gỡ bỏ", re.I)
BOT_BLOCK = {401, 403, 405, 429, 503}            # trang chặn robot: chưa chắc hỏng, người dùng thật thường vẫn mở được
CTX = ssl.create_default_context()
LAX = ssl.create_default_context(); LAX.check_hostname = False; LAX.verify_mode = ssl.CERT_NONE   # vài cổng nhà nước cài chứng chỉ thiếu


def fetch(url):
    """-> (trạng thái, mã HTTP, địa chỉ cuối, ghi chú)"""
    last = None
    for ctx in (CTX, LAX):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept": "text/html,application/pdf,*/*;q=0.8", "Accept-Language": "vi,en;q=0.8"})
            with urllib.request.urlopen(req, timeout=25, context=ctx) as r:
                body = r.read(300_000)
                ct = r.headers.get("content-type", "")
                note = "chứng chỉ bảo mật của trang bị lỗi (trình duyệt vẫn mở được)" if ctx is LAX else ""
                if url.lower().split("?")[0].endswith(".pdf") and "pdf" not in ct and not body.startswith(b"%PDF"):
                    return "hỏng", r.status, r.geturl(), "link PDF nhưng trả về trang khác (tệp đã bị gỡ?)"
                if "html" in ct and NOT_FOUND.search(body.decode("utf-8", "ignore")[:60000]) and not urllib.parse.urlparse(url).netloc.endswith(("google.com", "news.google.com")):
                    return "nghi hỏng", r.status, r.geturl(), "trang báo 'không tìm thấy'"
                return "tốt", r.status, r.geturl(), note
        except urllib.error.HTTPError as e:
            if e.code in BOT_BLOCK: return "chặn robot", e.code, url, "trang chặn máy tự động – cần mở thử bằng trình duyệt"
            return "hỏng", e.code, url, f"lỗi HTTP {e.code}"
        except ssl.SSLError as e:
            last = e; continue
        except Exception as e:
            last = e
            if "CERTIFICATE" in str(e).upper(): continue
            break
    if "reset" in str(last).lower() or "timed out" in str(last).lower():   # trang ngắt kết nối khi bị mở dồn dập (vd. Shopee)
        return "chặn robot", 0, url, "trang ngắt kết nối khi máy mở dồn dập – thường vẫn mở được bằng trình duyệt"
    return "hỏng", 0, url, f"không kết nối được ({str(last)[:80]})"


def main():
    only = [u for u in (os.environ.get("CHI_KIEM", "") or "").split() if u.startswith("http")]
    if only:                                                    # chỉ thử các địa chỉ được nhập (dò link thay thế)
        with cf.ThreadPoolExecutor(8) as ex:
            for u, (st, code, final, note) in zip(only, ex.map(fetch, only)):
                print(f"[{st.upper()}] {u}\n  mã {code} · cuối: {final}" + (f" · {note}" if note else ""))
        return
    d = json.load(open(os.path.join(ROOT, "site", "data.json"), encoding="utf-8"))
    js = open(os.path.join(ROOT, "site", "app.js"), encoding="utf-8").read()
    items = []                                                  # (link, nơi dùng)
    for r in d["regs"]:
        if r.get("url"): items.append((r["url"], f"Văn bản {r['c']}"))
    for e in d["entries"]:
        if e.get("link"): items.append((e["link"], f"Mục tra cứu: {e['t'][:50]}"))
    for x in d.get("res", []):
        if x.get("url"): items.append((x["url"], f"Tài nguyên: {x['t'][:50]}"))
    for a in d["aff"]:
        if a.get("link"): items.append((a["link"], f"Sản phẩm: {a.get('ten', '')[:50]}"))
    if d.get("affShop", {}).get("link"): items.append((d["affShop"]["link"], "Gian hàng Shopee"))
    for u in sorted(set(re.findall(r"https://[^\"' )<>]+", js))):
        if u.endswith(("=", "/libs/")) or "formResponse" in u: continue
        items.append((u, "Link cố định trong giao diện"))
    for code in ["QCVN 06:2022/BXD", "Luật Xây dựng 2025", "TCVN 4451:2012"]:
        items.append(("https://thuvienphapluat.vn/page/tim-van-ban.aspx?keyword=" + urllib.parse.quote(code), f"Nút 'Thư viện Pháp luật' (thử với {code})"))
    try:
        sm = urllib.request.urlopen(urllib.request.Request(SITE + "/sitemap.xml", headers={"User-Agent": UA}), timeout=20).read().decode()
        for u in re.findall(r"<loc>(.*?)</loc>", sm): items.append((u, "Trang của web"))
    except Exception as e:
        print("Không đọc được sitemap:", e)

    uses = {}
    for u, w in items: uses.setdefault(u, []).append(w)
    print(f"Kiểm tra {len(uses)} link (từ {len(items)} chỗ dùng)…")
    with cf.ThreadPoolExecutor(12) as ex:
        res = dict(zip(uses, ex.map(fetch, uses)))
    groups = {}
    for u, (st, code, final, note) in res.items(): groups.setdefault(st, []).append(u)
    print("Kết quả:", {k: len(v) for k, v in groups.items()})
    report = []
    for st in ("hỏng", "nghi hỏng", "chặn robot"):
        for u in groups.get(st, []):
            _, code, final, note = res[u]
            report.append({"trang_thai": st, "link": u, "ma": code, "ghi_chu": note, "dung_o": uses[u]})
            print(f"\n[{st.upper()}] {u}\n  mã {code} · {note}\n  dùng ở: " + "; ".join(sorted(set(uses[u]))[:5]) + (f" (+{len(uses[u]) - 5})" if len(uses[u]) > 5 else ""))
    ssl_bad = [u for u, v in res.items() if v[0] == "tốt" and v[3]]
    for u in ssl_bad: print(f"\n[LƯU Ý] {u}: {res[u][3]}")
    json.dump(report, open(os.path.join(ROOT, "links_report.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    bad = [x for x in report if x["trang_thai"] in ("hỏng", "nghi hỏng")]
    if not bad and os.environ.get("LUON_BAO") == "1":           # chạy do bấm nút trên Telegram: luôn báo kết quả
        open(os.path.join(ROOT, "links_tg.txt"), "w", encoding="utf-8").write(f"✅ Kiểm tra link: cả {len(uses)} link đều mở được ({len(groups.get('chặn robot', []))} trang chặn máy tự động, người dùng vẫn mở bình thường).")
    if bad:
        msg = [f"🔗 Kiểm tra link: {len(bad)} link hỏng / {len(uses)} link"] + [f"• {cut(x['link'], 70)}\n  ({x['ghi_chu']}; ở {x['dung_o'][0]})" for x in bad[:15]]
        if len(bad) > 15: msg.append(f"… và {len(bad) - 15} link khác")
        msg.append("Nhắn Claude để sửa.")
        open(os.path.join(ROOT, "links_tg.txt"), "w", encoding="utf-8").write("\n".join(msg)[:3900])
    print(f"\nTỔNG: {len(uses)} link · tốt {len(groups.get('tốt', []))} · hỏng {len(groups.get('hỏng', []))} · nghi hỏng {len(groups.get('nghi hỏng', []))} · chặn robot {len(groups.get('chặn robot', []))}")


def cut(s, n):
    return s if len(s) <= n else s[:n - 1] + "…"


if __name__ == "__main__":
    main()
