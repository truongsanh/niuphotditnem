"""Robot MIỄN PHÍ bổ sung tư liệu cho các hạng mục (chạy trên GitHub Actions, gọi bởi bot Cloudflare lúc 6:00 sáng).

Nguồn: Wikipedia tiếng Việt (API công khai, giấy phép CC BY-SA). Mỗi ngày xoay vòng 2 hạng mục, mỗi hạng mục tối đa
MAX_PER_CAT mục mới chưa có trong site/data.json. Mục mới có vs="robot" (nhãn "Robot đề xuất") và chỉ được đăng khi
chủ dự án duyệt Pull Request. Không lấy thông tin liên lạc cá nhân – chỉ phần tóm tắt bách khoa của Wikipedia.

Đầu ra: sửa site/data.json, ghi pr_title.txt, pr_body.md, tg.txt; in CHANGED=1 khi có mục mới.
Chạy tay: python scripts/enrich.py [hạng-mục ...]   (ví dụ: python scripts/enrich.py du-an vat-lieu)
"""
import json, re, sys, time, unicodedata, urllib.parse, urllib.request, urllib.error
from datetime import datetime, timedelta, timezone

DATA = "site/data.json"
API = "https://vi.wikipedia.org/w/api.php"
SUMMARY = "https://vi.wikipedia.org/api/rest_v1/page/summary/"
UA = "Mozilla/5.0 (compatible; tu-lieu-kien-truc-bot/1.0; doc Wikipedia de tom tat tu lieu kien truc)"
MAX_PER_CAT = 4

# Hạng mục -> thể loại Wikipedia + từ khóa tìm dự phòng. sach, thu-vien: Wikipedia ít dữ liệu phù hợp nên chưa làm.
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
# Trang quá chung chung (không phải một tư liệu cụ thể) – bỏ qua
GENERIC = {"kien-truc", "kien-truc-su", "kien-truc-viet-nam", "kien-truc-co-viet-nam", "hoi-kien-truc-su-viet-nam",
           "xay-dung", "quy-hoach-do-thi", "vat-lieu-xay-dung", "do-thi", "do-thi-hoa"}
ORDER = ["chuyen-gia", "du-an", "phong-cach", "vat-lieu", "cong-nghe", "quy-hoach"]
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


def main():
    d = json.load(open(DATA, encoding="utf-8"))
    raw_end = open(DATA, encoding="utf-8").read().endswith("\n")
    res = d.setdefault("res", [])
    have_keys = {key(x.get("t", "")) for x in res}
    have_urls = {urllib.parse.unquote(x.get("url", "")).lower() for x in res}
    ids = {x.get("id") for x in res} | {x.get("id") for x in d.get("entries", [])}

    now = datetime.now(timezone(timedelta(hours=7)))
    today = now.strftime("%d/%m/%Y")
    if len(sys.argv) > 1:
        todo = [c for c in sys.argv[1:] if c in CATS]
    else:
        n = now.timetuple().tm_yday
        todo = [ORDER[n % len(ORDER)], ORDER[(n + 3) % len(ORDER)]]

    added = []
    for cat in todo:
        spec, got = CATS[cat], 0
        try:
            titles = candidates(spec)
        except Exception as e:
            print(f"[{cat}] không đọc được Wikipedia: {e}"); continue
        print(f"[{cat}] {len(titles)} trang ứng viên")
        for t in titles:
            if got >= MAX_PER_CAT: break
            if key(t) in have_keys or key(t) in GENERIC: continue
            try:
                s = get_json(SUMMARY + urllib.parse.quote(t.replace(" ", "_"), safe=""))
            except Exception as e:
                print(f"  bỏ {t}: {e}"); continue
            time.sleep(1.2)
            if not s or s.get("type") == "disambiguation": continue
            ext = (s.get("extract") or "").strip()
            url = (s.get("content_urls", {}).get("desktop", {}) or {}).get("page", "")
            if len(ext) < 160 or not url.startswith("https://"): continue
            if not re.search(spec["must"], ext[:600], re.I): continue
            if urllib.parse.unquote(url).lower() in have_urls: continue
            rid = f"{spec['pre']}-wp-{slug(t)}"
            if rid in ids: continue
            x = sentences(ext, 2)[:320]
            rest = ext[len(sentences(ext, 2)):].strip()
            d_txt = "## Tóm tắt (theo Wikipedia tiếng Việt)\n- " + (sentences(rest, 3)[:700] if rest else x)
            d_txt += "\n## Lưu ý\n- Robot tự động lấy từ Wikipedia ngày " + today + ", chưa có người đối chiếu. Kiểm tra nguồn gốc trước khi trích dẫn."
            item = {"id": rid, "cat": cat, "rt": spec["rt"], "t": s.get("title") or t}
            if s.get("description"): item["au"] = s["description"][:120]
            item.update({"x": x, "d": d_txt, "kw": [spec["name"]], "src": "Wikipedia tiếng Việt", "url": url,
                         "rights": "Wikipedia tiếng Việt (CC BY-SA); tóm tắt tự động", "vs": "robot", "lv": today})
            res.append(item); ids.add(rid); have_keys.add(key(t)); have_urls.add(urllib.parse.unquote(url).lower())
            added.append(item); got += 1
            print(f"  + {item['t']}")

    if not added:
        print("Không có tư liệu mới."); print("CHANGED=0"); return

    with open(DATA, "w", encoding="utf-8") as f:
        f.write(json.dumps(d, ensure_ascii=False, separators=(",", ":")) + ("\n" if raw_end else ""))
    names = ", ".join(CATS[c]["name"] for c in todo)
    title = f"Tư liệu mới {today}: {len(added)} mục ({names})"
    open("pr_title.txt", "w", encoding="utf-8").write(title)
    lines = [f"- [{CATS[a['cat']]['name']}] {a['t']} – {a['url']}" for a in added]
    body = "Robot miễn phí đọc Wikipedia tiếng Việt và đề xuất các mục sau (nhãn \"Robot đề xuất\").\n\n" + "\n".join(lines)
    body += "\n\n---\nDuyệt: xem từng mục, sửa hoặc xóa mục không phù hợp rồi bấm Merge. Nguồn: Wikipedia (CC BY-SA)."
    open("pr_body.md", "w", encoding="utf-8").write(body)
    tg = f"📚 {title}\n\n" + "\n".join(f"• {a['t']} ({CATS[a['cat']]['name']})" for a in added)
    open("tg.txt", "w", encoding="utf-8").write(tg[:3500])
    print("CHANGED=1")


if __name__ == "__main__":
    main()
