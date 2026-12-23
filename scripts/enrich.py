"""Robot MIỄN PHÍ bổ sung tư liệu cho các danh mục (chạy trên GitHub Actions, gọi bởi bot Cloudflare lúc 6:00 sáng).

Nguồn miễn phí, không cần khóa: Wikipedia tiếng Việt, Google Tin tức (RSS), Google Books, OpenAlex (bài báo khoa học),
Wikimedia Commons (bộ sưu tập ảnh tự do). Mỗi ngày xoay vòng 2 danh mục, mỗi danh mục tối đa
MAX_PER_CAT mục mới chưa có trong site/data.json. Mục mới có vs="robot" (nhãn "Robot đề xuất") và chỉ được đăng khi
chủ dự án duyệt Pull Request. Không lấy thông tin liên lạc cá nhân – chỉ phần tóm tắt bách khoa của Wikipedia.

Đầu ra: sửa site/data.json, ghi pr_title.txt, pr_body.md, tg.txt; in CHANGED=1 khi có mục mới.
Chạy tay: python scripts/enrich.py [hạng-mục ...]   (ví dụ: python scripts/enrich.py du-an vat-lieu)
"""
import json, os, re, sys, time, unicodedata, urllib.parse, urllib.request, urllib.error
from datetime import datetime, timedelta, timezone

DATA = "site/data.json"
API = "https://vi.wikipedia.org/w/api.php"
SUMMARY = "https://vi.wikipedia.org/api/rest_v1/page/summary/"
UA = "Mozilla/5.0 (compatible; tu-lieu-kien-truc-bot/1.0; doc Wikipedia de tom tat tu lieu kien truc)"
MAX_PER_CAT = 4
MAX_WAIT = 30   # đang chờ duyệt từ ngần này mục thì ngừng tìm thêm, đợi chủ dự án duyệt
IGNORE = "scripts/bo_qua_tu_lieu.txt"   # mã tư liệu đã bỏ, không đề xuất lại

# Danh mục -> thể loại Wikipedia + từ khóa tìm dự phòng (sach, thu-vien dùng nguồn khác, xem SOURCES).
CATS = {
    "chuyen-gia": {"pre": "cg", "rt": "Hồ sơ cá nhân", "name": "Giảng viên – chuyên gia – tác giả",
                   "cats": ["Thể loại:Kiến trúc sư Việt Nam", "Thể loại:Kiến trúc sư Pháp"],
                   "q": ["kiến trúc sư Việt Nam"], "must": r"kiến trúc sư|nhà quy hoạch|kỹ sư xây dựng"},
    "du-an": {"pre": "da", "rt": "Công trình", "name": "Dự án và công trình tiêu biểu",
              "cats": ["Thể loại:Công trình xây dựng ở Hà Nội", "Thể loại:Công trình xây dựng ở Thành phố Hồ Chí Minh",
                       "Thể loại:Kiến trúc thuộc địa Pháp ở Việt Nam", "Thể loại:Công trình kiến trúc ở Việt Nam"],
              "q": ["công trình kiến trúc tiêu biểu Việt Nam"],
              "must": r"(công trình|tòa nhà|nhà hát|nhà thờ|dinh|cung|chùa|đình|bảo tàng|cầu|tháp|ga|chợ).{0,80}(xây dựng|thiết kế|khánh thành|hoàn thành|kiến trúc)"},
    "phong-cach": {"pre": "pc", "rt": "Phong cách", "name": "Trường phái – phong cách – trào lưu",
                   "cats": ["Thể loại:Phong cách kiến trúc", "Thể loại:Trào lưu kiến trúc"],
                   "q": ["phong cách kiến trúc"], "must": r"phong cách|trào lưu|trường phái|kiến trúc"},
    "vat-lieu": {"pre": "vl", "rt": "Vật liệu", "name": "Vật liệu và giải pháp cấu tạo",
                 "cats": ["Thể loại:Vật liệu xây dựng"], "q": ["vật liệu xây dựng"],
                 "must": r"vật liệu|xây dựng|bê tông|gạch|thép|gỗ|kính|đá"},
    "cong-nghe": {"pre": "cn", "rt": "Giải pháp kỹ thuật", "name": "Công nghệ và giải pháp kỹ thuật",
                  "cats": ["Thể loại:Kỹ thuật xây dựng", "Thể loại:Công nghệ xây dựng", "Thể loại:Kết cấu"],
                  "q": ["kỹ thuật xây dựng công trình"], "must": r"xây dựng|kết cấu|công trình|kỹ thuật"},
    "quy-hoach": {"pre": "qh", "rt": "Hướng dẫn", "name": "Quy hoạch – đô thị – cảnh quan",
                  "cats": ["Thể loại:Quy hoạch đô thị", "Thể loại:Đô thị học", "Thể loại:Kiến trúc cảnh quan"],
                  "q": ["quy hoạch đô thị"], "must": r"đô thị|quy hoạch|cảnh quan|thành phố"},
}
CATS["sach"] = {"pre": "sa", "rt": "Sách", "name": "Sách – bài báo – tài liệu chuyên ngành"}
CATS["thu-vien"] = {"pre": "tv", "rt": "Bộ sưu tập ảnh", "name": "Thư viện hình ảnh – bản vẽ – mô hình"}
# Trang quá chung chung (không phải một tư liệu cụ thể) – bỏ qua
GENERIC = {"kien-truc", "kien-truc-su", "kien-truc-viet-nam", "kien-truc-co-viet-nam", "hoi-kien-truc-su-viet-nam",
           "xay-dung", "quy-hoach-do-thi", "vat-lieu-xay-dung", "do-thi", "do-thi-hoa"}
ORDER = ["chuyen-gia", "sach", "du-an", "vat-lieu", "phong-cach", "thu-vien", "cong-nghe", "quy-hoach"]
SKIP_TITLE = re.compile(r"^(Danh sách|Thể loại|Bản mẫu|Wikipedia|Trợ giúp)|\(định hướng\)", re.I)


def get_json(url):
    for i in range(4):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept": "application/json"})
            with urllib.request.urlopen(req, timeout=30) as r:
                return json.loads(r.read().decode("utf-8"))
        except urllib.error.HTTPError as e:
            if e.code in (429, 503) and i < 3:
                time.sleep(15 * (i + 1)); continue
            if e.code == 404: return None
            raise
        except (urllib.error.URLError, TimeoutError):
            if i < 3: time.sleep(10); continue
            raise
    return None


def api(**p):
    p.update(format="json", formatversion="2")
    time.sleep(1.2)  # giãn cách, tôn trọng giới hạn của Wikipedia
    return get_json(API + "?" + urllib.parse.urlencode(p)) or {}


def candidates(spec):
    seen, out = set(), []
    for c in spec["cats"]:
        r = api(action="query", list="categorymembers", cmtitle=c, cmtype="page", cmlimit="200")
        for m in r.get("query", {}).get("categorymembers", []):
            if m["title"] not in seen: seen.add(m["title"]); out.append(m["title"])
    if len(out) < 10:
        for q in spec["q"]:
            r = api(action="query", list="search", srsearch=q, srlimit="40", srnamespace="0")
            for m in r.get("query", {}).get("search", []):
                if m["title"] not in seen: seen.add(m["title"]); out.append(m["title"])
    return [t for t in out if not SKIP_TITLE.search(t)]


def slug(s):
    s = unicodedata.normalize("NFD", s.replace("đ", "d").replace("Đ", "D"))
    s = "".join(ch for ch in s if unicodedata.category(ch) != "Mn").lower()
    return re.sub(r"[^a-z0-9]+", "-", s).strip("-")[:48]


def key(s):
    return slug(re.sub(r"\(.*?\)", "", s or ""))


def sentences(text, n):
    parts = re.split(r"(?<=[.!?])\s+", text.strip())
    return " ".join(parts[:n]).strip()


def get_text(url):
    for i in range(3):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0 (compatible; tu-lieu-kien-truc-bot/1.0)"})
            with urllib.request.urlopen(req, timeout=30) as r:
                return r.read().decode("utf-8", "replace")
        except urllib.error.HTTPError as e:
            if e.code in (429, 503) and i < 2: time.sleep(15 * (i + 1)); continue
            raise
    return ""


TODAY = datetime.now(timezone(timedelta(hours=7))).strftime("%d/%m/%Y")
NOTE = "\n## Lưu ý\n- Robot tự động thu thập ngày " + TODAY + ", chưa có người đối chiếu. Kiểm tra nguồn gốc trước khi trích dẫn."


def base(cat, rid, t, x, url, src, rights, rt=None, au=None, d=None, extra=None):
    it = {"id": rid, "cat": cat, "rt": rt or CATS[cat]["rt"], "t": t}
    if au: it["au"] = au[:160]
    it.update({"x": x[:340], "d": (d or ("## Tóm tắt\n- " + x[:600])) + NOTE, "kw": [CATS[cat]["name"]],
               "src": src, "url": url, "rights": rights, "vs": "robot", "lv": TODAY})
    if extra: it.update(extra)
    return it


def src_wiki(cat):
    spec = CATS[cat]
    for t in candidates(spec):
        if key(t) in GENERIC: continue
        s = get_json(SUMMARY + urllib.parse.quote(t.replace(" ", "_"), safe="")); time.sleep(1.2)
        if not s or s.get("type") == "disambiguation": continue
        ext = (s.get("extract") or "").strip()
        url = (s.get("content_urls", {}).get("desktop", {}) or {}).get("page", "")
        if len(ext) < 160 or not url.startswith("https://") or not re.search(spec["must"], ext[:600], re.I): continue
        x = sentences(ext, 2)
        rest = ext[len(x):].strip()
        d = "## Tóm tắt (theo Wikipedia tiếng Việt)\n- " + (sentences(rest, 3)[:700] if rest else x)
        yield base(cat, f"{spec['pre']}-wp-{slug(t)}", s.get("title") or t, x, url, "Wikipedia tiếng Việt",
                   "Wikipedia tiếng Việt (CC BY-SA); tóm tắt tự động", au=s.get("description") if cat == "chuyen-gia" else None, d=d)


NEWS_REL = {"du-an": r"kiến trúc|giải thưởng kiến trúc|bảo tồn|di tích|tòa nhà|công trình biểu tượng",
            "vat-lieu": r"vật liệu|bê tông|gạch|thép|kính|xi măng|gỗ",
            "cong-nghe": r"BIM|công nghệ xây dựng|kết cấu|nhà thông minh|in 3D|tiết kiệm năng lượng|công trình xanh",
            "quy-hoach": r"quy hoạch|đô thị|cảnh quan|phân khu"}
NEWS_Q = {"du-an": ["\"công trình kiến trúc\"", "\"giải thưởng kiến trúc\""],
          "vat-lieu": ["vật liệu xây dựng mới", "vật liệu xanh xây dựng"],
          "cong-nghe": ["công nghệ BIM xây dựng Việt Nam", "công nghệ xây dựng mới"],
          "quy-hoach": ["quy hoạch đô thị phê duyệt", "đồ án quy hoạch phân khu"]}


# Tin không phải tư liệu nghề: tên công ty trùng chữ "BIM", giá cả, cung ứng, khởi công, lễ hội
NEWS_BAD = re.compile(r"\bBIM (Energy|Land|Group)\b|giá vật liệu|nguồn (cung|vật liệu)|công bố giá|khởi công|khoe sắc|bất động sản", re.I)


def src_news(cat):
    for q in NEWS_Q.get(cat, []):
        xml = get_text("https://news.google.com/rss/search?" + urllib.parse.urlencode({"q": q + " when:7d", "hl": "vi", "gl": "VN", "ceid": "VN:vi"}))
        time.sleep(3)
        for m in re.finditer(r"<item>(.*?)</item>", xml, re.S):
            body = m.group(1)
            g = lambda tag: (re.search(rf"<{tag}[^>]*>(.*?)</{tag}>", body, re.S) or [None, ""])[1]
            title = re.sub(r"<!\[CDATA\[|\]\]>", "", g("title")).strip()
            link, srcn, pub = g("link").strip(), re.sub(r"<.*?>", "", g("source")).strip(), g("pubDate").strip()
            if not link.startswith("https://") or len(title) < 25: continue
            if not re.search(NEWS_REL.get(cat, "."), title, re.I) or NEWS_BAD.search(title): continue
            title = re.sub(r"\s+-\s+[^-]{2,60}$", "", title)
            try: day = datetime.strptime(pub[:16], "%a, %d %b %Y").strftime("%d/%m/%Y")
            except Exception: day = TODAY
            x = f"Tin chuyên ngành từ {srcn or 'báo điện tử'} ngày {day}: {title}."
            yield base(cat, f"tin-{slug(title)[:40]}", title, x, link, f"Google Tin tức – {srcn}".strip(" –"),
                       "Tiêu đề và liên kết tới bài gốc; nội dung thuộc báo nguồn", rt="Tin chuyên ngành", au=srcn, extra={"y": int(day[-4:])})


def src_books(cat):
    for q in ["kiến trúc", "quy hoạch đô thị", "thiết kế kiến trúc", "lịch sử kiến trúc"]:
        try:
            j = get_json("https://www.googleapis.com/books/v1/volumes?" + urllib.parse.urlencode({"q": q, "langRestrict": "vi", "printType": "books", "maxResults": "20", "orderBy": "newest"})) or {}
        except Exception as e:
            print(f"  Google Books lỗi: {e}"); return
        time.sleep(2)
        for v in j.get("items", []):
            b = v.get("volumeInfo", {})
            t = (b.get("title", "") + (": " + b["subtitle"] if b.get("subtitle") else "")).strip()
            if len(t) < 6 or not re.search(r"kiến trúc|xây dựng|quy hoạch|đô thị|nhà ở|công trình|thiết kế", t + " " + b.get("description", ""), re.I): continue
            au, pubr, y = ", ".join(b.get("authors", [])[:3]), b.get("publisher", ""), (b.get("publishedDate") or "")[:4]
            if not (au or pubr): continue
            url = (b.get("infoLink") or "").replace("http://", "https://")
            desc = sentences(re.sub(r"<.*?>", "", b.get("description", "")), 2)
            x = f"Sách {('của ' + au + ', ') if au else ''}{('NXB ' + pubr + ', ') if pubr else ''}{y or 'chưa rõ năm'}." + (" " + desc if desc else "")
            yield base(cat, f"sa-gb-{slug(t)[:40]}", t, x, url, "Google Books", "Thông tin thư mục từ Google Books",
                       rt="Sách", au=au, extra={"y": int(y)} if y.isdigit() else None)


def src_openalex(cat):
    for q in ["Vietnam architecture", "Vietnamese vernacular architecture", "Hanoi urban planning", "Hue heritage architecture", "Vietnam housing design"]:
        j = get_json("https://api.openalex.org/works?" + urllib.parse.urlencode({"filter": "from_publication_date:2022-01-01,type:article,title_and_abstract.search:" + q, "sort": "publication_date:desc", "per-page": "15"})) or {}
        time.sleep(1.5)
        for w in j.get("results", []):
            t = (w.get("title") or "").strip()
            if len(t) < 15: continue
            if not (re.search(r"architect|urban|housing|heritage site|vernacular|dwelling|landscape|built environment|kiến trúc|đô thị|nhà rường|pagoda|temple", t, re.I)
                    and re.search(r"viet|hanoi|ha noi|hue|huế|saigon|ho chi minh|da nang|mekong|hoi an", t, re.I)): continue
            if re.search(r"data|software|network|blockchain|neural|deep learning|integrity|enterprise|cloud|microservice|protein|clinical", t, re.I): continue
            au = ", ".join(a.get("author", {}).get("display_name", "") for a in w.get("authorships", [])[:3])
            venue = ((w.get("primary_location") or {}).get("source") or {}).get("display_name") or "tạp chí khoa học"
            y = w.get("publication_year")
            url = w.get("doi") or (w.get("primary_location") or {}).get("landing_page_url") or ""
            if not url.startswith("https://"): continue
            inv = w.get("abstract_inverted_index") or {}
            ab = " ".join(k for k, _ in sorted(((k, p) for k, ps in inv.items() for p in ps), key=lambda z: z[1]))[:500]
            x = f"Bài báo khoa học ({venue}, {y}) của {au or 'nhóm tác giả'}."
            d = "## Tóm tắt bài báo (tiếng Anh, từ OpenAlex)\n- " + (ab or "Chưa có tóm tắt.")
            yield base(cat, f"bb-oa-{slug(t)[:40]}", t, x, url, f"OpenAlex – {venue}", "Siêu dữ liệu mở (CC0) từ OpenAlex; bài gốc theo giấy phép của tạp chí",
                       rt="Bài báo", au=au, d=d, extra={"y": y} if y else None)


def src_commons(cat):
    parents = ["Category:Buildings in Hanoi", "Category:Buildings in Ho Chi Minh City", "Category:French colonial architecture in Vietnam",
               "Category:Buddhist temples in Vietnam", "Category:Đình in Vietnam", "Category:Architecture of Huế", "Category:Buildings in Da Nang",
               "Category:Churches in Vietnam", "Category:Museums in Vietnam"]
    for par in parents:
        j = get_json("https://commons.wikimedia.org/w/api.php?" + urllib.parse.urlencode({"action": "query", "list": "categorymembers", "cmtitle": par, "cmtype": "subcat", "cmlimit": "60", "format": "json", "formatversion": "2"})) or {}
        time.sleep(1.5)
        for m in j.get("query", {}).get("categorymembers", []):
            t = m["title"]
            if re.search(r"^Category:(Buildings|Interiors|Maps|Views|Streets|People|Videos|Drawings by|Photographs by)|\bby (year|month|decade|street|district)\b", t, re.I): continue
            ci = get_json("https://commons.wikimedia.org/w/api.php?" + urllib.parse.urlencode({"action": "query", "prop": "categoryinfo", "titles": t, "format": "json", "formatversion": "2"})) or {}
            time.sleep(1.2)
            files = ((ci.get("query", {}).get("pages") or [{}])[0]).get("categoryinfo", {}).get("files", 0)
            if files < 15: continue
            name = t.replace("Category:", "")
            url = "https://commons.wikimedia.org/wiki/" + urllib.parse.quote(t.replace(" ", "_"))
            x = f"Bộ sưu tập ảnh mở trên Wikimedia Commons: \"{name}\", khoảng {files} tệp ảnh có giấy phép tự do – dùng tham khảo, làm tư liệu bài tập (ghi nguồn theo giấy phép từng ảnh)."
            yield base(cat, f"tv-cm-{slug(name)[:40]}", "Ảnh: " + name, x, url, "Wikimedia Commons",
                       "Giấy phép tự do theo từng tệp (CC BY-SA, CC BY, PD) – xem trang từng ảnh", rt="Bộ sưu tập ảnh")


SOURCES = {"chuyen-gia": [src_wiki], "du-an": [src_wiki, src_news], "phong-cach": [src_wiki], "vat-lieu": [src_wiki, src_news],
           "cong-nghe": [src_wiki, src_news], "quy-hoach": [src_wiki, src_news], "sach": [src_books, src_openalex], "thu-vien": [src_commons]}
SRC_NAME = {src_wiki: "Wikipedia", src_news: "Google Tin tức", src_books: "Google Books", src_openalex: "OpenAlex", src_commons: "Wikimedia Commons"}


def waiting(have):
    """Mục robot đã đề xuất và còn chờ duyệt (đọc từ các PR auto/tu-lieu* đang mở) – gom chung vào một đề xuất duy nhất."""
    repo, out = os.environ.get("GITHUB_REPOSITORY", "truongsanh/niuphotditnem"), []
    try:
        prs = json.loads(get_text(f"https://api.github.com/repos/{repo}/pulls?state=open&per_page=100") or "[]")
        for p in sorted(prs, key=lambda p: p["number"]):
            if not p["head"]["ref"].startswith("auto/tu-lieu"): continue
            old = json.loads(get_text(f"https://raw.githubusercontent.com/{repo}/{p['head']['sha']}/site/data.json"))
            for x in old.get("res", []):
                if x.get("vs") == "robot" and x["id"] not in have: have.add(x["id"]); out.append(x)
    except Exception as e:
        # Không đọc được danh sách đang chờ thì dừng: chạy tiếp sẽ ghi đè và làm mất các mục đó
        print("Không đọc được đề xuất đang chờ:", e); print("CHANGED=0"); sys.exit(0)
    return out


def main():
    d = json.load(open(DATA, encoding="utf-8"))
    raw_end = open(DATA, encoding="utf-8").read().endswith("\n")
    res = d.setdefault("res", [])
    have_keys = {key(x.get("t", "")) for x in res}
    have_urls = {urllib.parse.unquote(x.get("url", "")).lower() for x in res}
    ids = {x.get("id") for x in res} | {x.get("id") for x in d.get("entries", [])}
    skip = {l.split("|")[0].strip() for l in open(IGNORE, encoding="utf-8") if l.strip() and l[0] != "#"} if os.path.exists(IGNORE) else set()
    ids |= skip
    wait = waiting(set(ids))
    for x in wait: res.append(x); ids.add(x["id"]); have_keys.add(key(x.get("t", ""))); have_urls.add(urllib.parse.unquote(x.get("url", "")).lower())
    print(f"Đang chờ duyệt từ trước: {len(wait)} mục")
    if len(wait) >= MAX_WAIT: print("Đủ nhiều, đợi duyệt bớt rồi tìm tiếp."); print("CHANGED=0"); return
    now = datetime.now(timezone(timedelta(hours=7)))
    if len(sys.argv) > 1:
        todo = [c for c in sys.argv[1:] if c in CATS]
    else:
        n = now.timetuple().tm_yday
        todo = [ORDER[n % len(ORDER)], ORDER[(n + 4) % len(ORDER)]]

    added, used = [], set()
    for cat in todo:
        srcs = SOURCES[cat]
        cap = MAX_PER_CAT if len(srcs) == 1 else max(2, MAX_PER_CAT // len(srcs))
        for fn in srcs:
            got = 0
            try:
                for it in fn(cat):
                    if got >= cap: break
                    k, u = key(it["t"].replace("Ảnh: ", "")), urllib.parse.unquote(it["url"]).lower()
                    if k in have_keys or u in have_urls or it["id"] in ids: continue
                    res.append(it); ids.add(it["id"]); have_keys.add(k); have_urls.add(u)
                    added.append(it); used.add(SRC_NAME[fn]); got += 1
                    print(f"  + [{cat}/{SRC_NAME[fn]}] {it['t']}")
            except Exception as e:
                print(f"[{cat}] {SRC_NAME[fn]} lỗi, bỏ qua: {e}")

    if not added:
        print("Không có tư liệu mới."); print("CHANGED=0"); return

    import datafmt; datafmt.dump(d, DATA)
    names = ", ".join(CATS[c]["name"] for c in todo)
    total = len(wait) + len(added)
    title = f"Tư liệu chờ duyệt: {total} mục (mới {TODAY}: {len(added)} – {names})"
    open("pr_title.txt", "w", encoding="utf-8").write(title)
    lines = [f"- [{CATS[a['cat']]['name']} · {a['rt']}] {a['t']} – {a['url']}" for a in added]
    body = "Robot miễn phí (nguồn: " + ", ".join(sorted(used)) + ") đề xuất các mục sau (nhãn \"Robot đề xuất\").\n\n**Mới hôm nay**\n" + "\n".join(lines)
    if wait: body += "\n\n**Còn chờ từ những ngày trước**\n" + "\n".join(f"- [{CATS[x['cat']]['name']} · {x.get('rt', '')}] {x['t']} – {x.get('url', '')}" for x in wait if x.get("cat") in CATS)
    body += "\n\n---\nDuyệt: xem từng mục, sửa hoặc xóa mục không phù hợp rồi bấm Merge. Muốn robot không đề xuất lại mục nào thì thêm mã của mục đó vào `scripts/bo_qua_tu_lieu.txt`."
    open("pr_body.md", "w", encoding="utf-8").write(body)
    tg = f"📚 {title}\nNguồn: {', '.join(sorted(used))}\n\n" + "\n".join(f"• {a['t'][:110]} ({a['rt']})" for a in added)
    open("tg.txt", "w", encoding="utf-8").write(tg[:3500])
    print("CHANGED=1")


if __name__ == "__main__":
    main()
