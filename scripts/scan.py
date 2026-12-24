#!/usr/bin/env python3
"""Robot MIỄN PHÍ: đọc RSS và trang danh mục văn bản của các cổng chính thức, lọc văn bản mới
liên quan xây dựng – kiến trúc, tự phân loại theo từ khóa, thêm vào site/data.json chờ admin duyệt.
Không dùng AI trả phí, chỉ dùng thư viện chuẩn Python.
Đầu ra: pr_title.txt, pr_body.md, tg.txt; in CHANGED=1/0 và SOURCES_OK=n."""
import json, os, re, sys, datetime, html, urllib.request, xml.etree.ElementTree as ET

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA = os.path.join(ROOT, "site", "data.json")
IGNORE = os.path.join(ROOT, "scripts", "bo_qua.txt")
DAYS = int(os.environ.get("SCAN_DAYS", "30"))
VN = datetime.timezone(datetime.timedelta(hours=7))
TODAY = datetime.datetime.now(VN).date()

# Nguồn: (tên, url, kiểu)  — sửa/thêm tùy ý
import urllib.parse
def gnews(q):
    return "https://news.google.com/rss/search?" + urllib.parse.urlencode({"q": q + " when:14d", "hl": "vi", "gl": "VN", "ceid": "VN:vi"})

# Nguồn: (tên, url, kiểu). kiểu: rss | html (trang danh sách văn bản). Thêm/bớt tùy ý.
SOURCES = [
    # Cổng chính thức
    ("Bộ Xây dựng – RSS văn bản mới", "http://moc.gov.vn/rss/1196/gioi-thieu-van-ban-moi.rss", "rss"),
    ("Bộ Xây dựng – Văn bản", "https://moc.gov.vn/vn/pages/vanbanphapluat.aspx", "html"),
    ("Cổng Chính phủ – Hệ thống văn bản", "https://vanban.chinhphu.vn/he-thong-van-ban", "html"),
    ("Cổng Chính phủ – Văn bản QPPL", "https://vanban.chinhphu.vn/he-thong-van-ban?classid=1&mode=1", "html"),
    ("CSDL quốc gia VBPL – Bộ Xây dựng", "https://vbpl.vn/boxaydung/Pages/Home.aspx", "html"),
    # Trang pháp luật lớn
    ("LuatVietnam – Xây dựng (mới nhất)", "https://luatvietnam.vn/xay-dung-19-f1.html", "html"),
    ("LuatVietnam – Đất đai, nhà ở", "https://luatvietnam.vn/dat-dai-nha-o-11-f1.html", "html"),
    ("Thư viện Pháp luật – Xây dựng, đô thị", "https://thuvienphapluat.vn/page/searchlegal.aspx?type=0&lan=1&match=True&area=0&bdate=&edate=&field=27&org=0&sort=1", "html"),
    # Tìm kiếm rộng qua Google News (gồm Thư viện Pháp luật, LuatVietnam, Báo Xây dựng, Chính phủ…)
    ("Google News – Thư viện Pháp luật / xây dựng", gnews('site:thuvienphapluat.vn ("Bộ Xây dựng" OR "xây dựng" OR "quy hoạch" OR "nhà ở") (thông tư OR "nghị định" OR "quyết định")'), "rss"),
    ("Google News – Thư viện Pháp luật / PCCC, TCVN", gnews('site:thuvienphapluat.vn ("phòng cháy" OR TCVN OR QCVN)'), "rss"),
    ("Google News – LuatVietnam / xây dựng", gnews('site:luatvietnam.vn ("xây dựng" OR "quy hoạch" OR "nhà ở" OR "phòng cháy")'), "rss"),
    ("Google News – Báo Xây dựng", gnews('site:baoxaydung.vn (thông tư OR "nghị định" OR QCVN OR TCVN)'), "rss"),
    ("Google News – Chính phủ", gnews('site:chinhphu.vn ("nghị định" OR "thông tư") ("xây dựng" OR "quy hoạch" OR "nhà ở" OR "phòng cháy")'), "rss"),
    ("Google News – Thông tư Bộ Xây dựng", gnews('"TT-BXD"'), "rss"),
    ("Google News – Nghị định xây dựng", gnews('"NĐ-CP" ("xây dựng" OR "quy hoạch" OR "nhà ở" OR "kiến trúc" OR "phòng cháy")'), "rss"),
    ("Google News – Quy chuẩn, tiêu chuẩn", gnews('("QCVN" OR "TCVN") ("xây dựng" OR "công trình" OR "kiến trúc")'), "rss"),
]
INCLUDE = r"xây dựng|kiến trúc|quy hoạch|nhà ở|đô thị|bất động sản|phòng cháy|chữa cháy|PCCC|vật liệu|công trình|hạ tầng kỹ thuật|quy chuẩn|tiêu chuẩn|QCVN|TCVN|cây xanh|công viên|chiếu sáng|thoát nước|cấp nước|đất đai|di sản|di tích|nội thất|cảnh quan|thiết kế|giấy phép"
EXCLUDE = r"hàng hải|đường thủy|hàng không|đăng kiểm|thuyền viên|tàu biển|cảng biển|cảng hàng không|xe cơ giới|mô tô|thi đua|khen thưởng|tuyển dụng|nhân sự|ngân sách|công điện|mưa lớn|bão|nạo vét|đường sắt|Văn bản hợp nhất|VBHN|UBND|HĐND|Ủy ban nhân dân tỉnh"
# --- Bộ lọc liên quan (chặt) ---
# Cơ quan "lõi" của ngành: Bộ Xây dựng, Chính phủ, Thủ tướng, Quốc hội, Sở Xây dựng
CORE = re.compile(r"BXD|NĐ-CP|NQ-CP|QĐ-TTg|CT-TTg|QH1\d|UBTVQH|SXD", re.I)
# Từ khóa chuyên ngành rõ ràng — bắt buộc với văn bản của bộ, ngành khác và với TCVN/QCVN không phải của BXD
STRONG = r"kiến trúc|quy hoạch (?:đô thị|xây dựng|chung|phân khu|chi tiết|nông thôn)|phòng cháy|chữa cháy|PCCC|an toàn cháy|công trình xây dựng|nhà ở|chung cư|giấy phép xây dựng|cấp phép xây dựng|di tích|di sản|vật liệu xây dựng|thiết kế xây dựng|thiết kế công trình|đô thị|bất động sản|đất đai|kết cấu|nền móng|chiếu sáng|cấp thoát nước|thoát nước|hạ tầng kỹ thuật|cây xanh|công viên"
# "xây dựng" theo nghĩa "soạn thảo / lập" — không phải ngành xây dựng
GENERIC = re.compile(r"xây dựng(?:,| và)?(?: [^ ,]+){0,3}? (?:văn bản|thông tư|luật|nghị định|nghị quyết|dự thảo|cơ sở dữ liệu|dữ liệu|kế hoạch|chương trình|đội ngũ|hương ước|quy ước|nông thôn mới|chính sách|đề án|báo cáo|chiến lược|nhiệm vụ|lực lượng|Đảng|chính quyền|pháp luật)", re.I)
NOISE = r"giá ca máy|giá nhân công|đơn giá|chỉ số giá|giá vật liệu xây dựng|giá xây dựng công trình|suất vốn đầu tư|định mức dự toán|kiến trúc dữ liệu|kiến trúc số|kiến trúc Chính phủ|kiến trúc tổng thể|lái xe|xe quá|tải trọng|khổ giới hạn|sát hạch|vận tải|biên chế|vị trí việc làm|chuyển đổi vị trí công tác|Ban Chỉ đạo|công chứng|thực phẩm|sữa|bánh|dầu thực vật|xăng dầu|khí thiên nhiên|thuốc trừ sâu|mống mắt|quân sự|khoán chi|trợ cấp|lưu trữ|khoa học quân sự"

def clean_n(n, num):
    n = re.split(r"Tài liệu đính kèm|Tổng quan VB|Lược đồ|Tiếng Anh|Tải về", n)[0]
    n = re.sub(r"\s+-\s+(?:LuatVietnam|Thư Viện Pháp Luật|THƯ VIỆN PHÁP LUẬT|Cổng Thông tin điện tử Chính phủ|Báo Xây dựng|VietQ)[^|]*$", "", n, flags=re.I)
    n = re.sub(r"^(?:(?:Luật|Nghị quyết|Nghị định|Thông tư|Quyết định|Công văn)\s+(?:số\s+)?)?" + re.escape(num) + r"(?:\s+(?:19|20)\d\d)?(?:\s+của\s+[^:]{2,40}:)?", "", n.strip())
    n = re.sub(r"^(?:\s*\d{1,2}/\d{1,2}/\d{4})+", "", n)
    n = re.sub(r"(?:\s*\d{1,2}/\d{1,2}/\d{4})+\s*$", "", n)
    n = re.sub(r"\s+", " ", n).strip(" :-–,.")
    n = tidy_n(n)
    return (n[:1].upper() + n[1:])[:200]

# Chữ Kirin trông giống chữ Latin (lọt vào từ một số trang nguồn, làm hỏng tìm kiếm số hiệu)
HOMO = str.maketrans("АВЕКМНОРСТХаеорсх", "ABEKMHOPCTXaeopcx")
def tidy_n(n):
    """Làm sạch tên lấy từ tiêu đề báo: bỏ câu hỏi kiểu báo, tên trang nguồn, chữ bị cắt cụt. Không thêm nội dung mới."""
    n = n.translate(HOMO)
    n = re.sub(r"\s+-\s+(?:Cổng Thông tin|Cổng TTĐT|Báo |Tạp chí )[^|]*$", "", n, flags=re.I)
    n = re.sub(r"\s+(?:theo\s+(?:Luật|Nghị quyết|Nghị định|Thông tư|Quyết định|Công văn)\s+\S+\s*)?(?:gồm những gì|ra sao|chi tiết thế nào|như thế nào|thế nào|là gì|có gì mới|có điểm gì mới)\s*\??\s*$", "", n, flags=re.I)
    n = re.sub(r"\s+theo\s+(?:Luật|Nghị quyết|Nghị định|Thông tư|Quyết định|Công văn)\s+\S+\s*$", "", n, flags=re.I)
    n = re.sub(r"\s+đã được (?:Thủ tướng|Chính phủ|Bộ trưởng)[^.()]*$", "", n)
    n = re.sub(r"\s*\([^)]*$", "", n)                       # ngoặc mở bị cắt cụt ở cuối
    return re.sub(r"\s+", " ", n).strip(" :-–,.?")

def relevant(kind, code, t):
    """Trả về True nếu văn bản đáng đề xuất cho KTS."""
    if re.search(NOISE, t, re.I): return False
    clean = GENERIC.sub(" ", t)
    if not re.search(INCLUDE, clean, re.I): return False
    has_year = re.search(r"(?:19|20)\d\d", code)
    core = bool(CORE.search(code))
    if not has_year:
        # Quyết định / Công văn / Nghị quyết CP / Chỉ thị vốn không ghi năm trong số hiệu: chỉ nhận của cơ quan lõi.
        # Luật, Nghị định, Thông tư không có năm = văn bản rất cũ (vd 60/CP) → bỏ.
        return kind in ("Công văn", "Quyết định", "Nghị quyết", "Chỉ thị") and core
    if kind in ("TCVN", "QCVN"):
        return (kind == "QCVN" and "BXD" in code) or bool(re.search(STRONG, clean, re.I))
    return (core and bool(re.search(INCLUDE, clean, re.I))) or bool(re.search(STRONG, clean, re.I))

DOC = re.compile(r"(Luật|Nghị quyết|Nghị định|Thông tư|Quyết định|Chỉ thị|Công văn)\s+(?:số\s+)?([0-9][0-9A-Za-zĐđ\.\-]*(?:/[0-9A-Za-zĐđ\.\-]+)+)")
STD = re.compile(r"\b(QCVN|TCVN)\s+([0-9][0-9\-\.]*:\d{4}(?:/[A-ZĐ]+)?)")
BARE = re.compile(r"(?<![\w/])(\d{1,5}/(?:(?:19|20)\d\d/)?(NĐ-CP|NQ-CP|QĐ-TTg|QĐ-BXD|TT-BXD|TT-BCA|TT-BKHCN|TT-BTNMT|TT-BNNMT|TT-BVHTTDL|TTLT-[A-ZĐ\-]+|QH1[5-9]|UBTVQH1[5-9]))(?![\w])")
BARE_T = {"NĐ-CP": "Nghị định", "NQ-CP": "Nghị quyết", "QĐ-TTg": "Quyết định", "QĐ-BXD": "Quyết định"}
class _M:
    def __init__(s, kind, num, a, b): s._g = (None, kind, num); s._a, s._b = a, b
    def group(s, i): return s._g[i]
    def start(s): return s._a
    def end(s): return s._b
def find_code(t):
    m = DOC.search(t) or STD.search(t)
    if m: return m
    b = BARE.search(t)
    if not b: return None
    suf = b.group(2)
    if suf.startswith("QH"):          # luật và nghị quyết của Quốc hội dùng chung đuôi QHxx: chỉ gọi là "Luật" khi tiêu đề ghi rõ
        kind = "Luật" if re.search(r"(?<!pháp )\bluật\b", t, re.I) and not re.search(r"\bnghị quyết\b", t, re.I) else "Nghị quyết"
    else: kind = BARE_T.get(suf) or ("Thông tư" if suf.startswith("TT") else "Nghị quyết" if "UBTVQH" in suf else "Luật" if suf.startswith("QH") else "Quyết định")
    m = _M(kind, b.group(1), b.start(), b.end()); m.doan = suf.startswith("QH")   # loại văn bản do đoán
    return m

DATE = re.compile(r"(\d{1,2})/(\d{1,2})/(\d{4})")
LOAI = {"Luật": "luat", "Nghị quyết": "nq", "Nghị định": "nd", "Thông tư": "tt", "Quyết định": "qd", "Chỉ thị": "qd", "Công văn": "cv", "QCVN": "qcvn", "TCVN": "tcvn"}
CD = [(r"phòng cháy|chữa cháy|PCCC|an toàn cháy", "pccc"), (r"cây xanh|công viên|cảnh quan", "canh-quan"), (r"quy hoạch|đô thị|phân loại đô thị", "quy-hoach"), (r"kiến trúc", "kien-truc"),
      (r"nhà ở|chung cư|bất động sản", "nha-o"), (r"đất đai", "dat-dai"), (r"cây xanh|công viên|cảnh quan", "canh-quan"),
      (r"di sản|di tích", "di-san"), (r"vật liệu", "vat-lieu"), (r"chi phí|định mức|đơn giá|hợp đồng|quyết toán", "xay-dung"),
      (r"chất lượng|thi công|nghiệm thu|bảo trì|kiểm định", "thi-cong"), (r"năng lượng", "nang-luong"),
      (r"hạ tầng kỹ thuật|cấp nước|thoát nước|chiếu sáng", "ha-tang"), (r"tiêu chuẩn|quy chuẩn", "tieu-chuan")]
GK = [(r"trường|giáo dục", "giao-duc"), (r"bệnh viện|y tế", "y-te"), (r"khách sạn|du lịch|lưu trú", "luu-tru"), (r"thể thao", "the-thao"),
      (r"văn hóa|bảo tàng|nhà hát|rạp", "van-hoa"), (r"chợ|thương mại|siêu thị", "thuong-mai"), (r"trụ sở|công sở|văn phòng", "van-phong"),
      (r"nhà ở|chung cư|bất động sản", "nha-o"), (r"công nghiệp|nhà xưởng", "cong-nghiep"), (r"nông thôn|nông nghiệp", "nong-nghiep"),
      (r"đường bộ|giao thông|bãi đỗ xe|gara", "giao-thong"), (r"hạ tầng|cấp nước|thoát nước|chiếu sáng", "ha-tang"),
      (r"cây xanh|công viên|cảnh quan", "ngoai-that"), (r"di sản|di tích|bảo tồn", "bao-ton"), (r"tôn giáo|tín ngưỡng", "ton-giao")]

def norm(s):
    s = s.lower().replace("đ", "d").replace(" số ", " ")
    return re.sub(r"[^0-9a-z]", "", s)

def get(url):
    import time, urllib.error
    if "news.google.com" in url: time.sleep(4)            # giãn cách để Google không chặn (503)
    for i in range(3):
        try: return _get(url)
        except urllib.error.HTTPError as e:
            if e.code in (429, 503) and i < 2: time.sleep(20 * (i + 1)); continue
            raise

def _get(url):
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36",
        "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8", "Accept-Language": "vi-VN,vi;q=0.9,en;q=0.5"})
    with urllib.request.urlopen(req, timeout=40) as r:
        return r.read().decode("utf-8", "replace")

def items_from(kind, text, base):
    out = []
    if kind == "rss":
        root = ET.fromstring(text.encode("utf-8"))
        for it in root.iter("item"):
            t = (it.findtext("title") or "") + " || " + re.sub(r"<[^>]+>", " ", it.findtext("description") or "")
            out.append((html.unescape(t), (it.findtext("link") or base).strip(), it.findtext("pubDate") or ""))
    else:
        text = re.sub(r"(?is)<(script|style).*?</\1>", " ", text)
        root = re.match(r"https?://[^/]+", base).group(0)
        # mỗi văn bản: lấy cửa sổ chữ quanh số hiệu (để có ngày ban hành) + link gần nhất trước nó
        links = [(m.start(), m.group(1)) for m in re.finditer(r'(?is)<a[^>]+href="([^"#]+)"', text)]
        plain_parts, pos_map, last = [], [], 0
        for m in re.finditer(r"<[^>]+>", text):
            plain_parts.append(text[last:m.start()]); pos_map.append((sum(len(x) for x in plain_parts), m.start())); plain_parts.append(" "); last = m.end()
        plain_parts.append(text[last:])
        plain = html.unescape(re.sub(r"[ \t\r\n]+", " ", "".join(plain_parts)))
        ms = sorted(list(DOC.finditer(plain)) + list(STD.finditer(plain)) + list(BARE.finditer(plain)), key=lambda x: x.start())
        starts = [x.start() for x in ms]
        for idx, m in enumerate(ms):
            nxt = next((st for st in starts[idx + 1:] if st >= m.end()), len(plain))   # cắt ở văn bản kế tiếp
            win = plain[m.start(): min(nxt, m.end() + 320)]
            out.append((win.strip(), base, ""))
        # link chi tiết: nếu trong HTML có thẻ <a> chứa số hiệu thì dùng link đó
        for i, (t, b, p) in enumerate(out):
            mm = find_code(t)
            if not mm: continue
            code = re.escape(mm.group(2))
            a = re.search(r'(?is)<a[^>]+href="([^"#]+)"[^>]*>[^<]*' + code, text)
            if a:
                href = a.group(1)
                out[i] = (t, href if href.startswith("http") else root + ("" if href.startswith("/") else "/") + href, p)
    return out

def parse_date(s):
    m = DATE.search(s or "")
    if not m: return None
    try: return datetime.date(int(m.group(3)), int(m.group(2)), int(m.group(1)))
    except ValueError: return None

def spec_link(link, base):
    """Chỉ giữ link trỏ tới chính văn bản; bỏ link trang danh mục nguồn (bấm vào chỉ thấy danh sách chung)."""
    if not link or not link.startswith("https://"): return ""
    norm_u = lambda u: u.split("#")[0].rstrip("/")
    if norm_u(link) == norm_u(base) or any(norm_u(link) == norm_u(s[1]) for s in SOURCES): return ""
    if re.search(r"vanban\.chinhphu\.vn/he-thong-van-ban/?(\?.*)?$", link): return ""
    return link


# ---- Công báo Chính phủ (congbao.chinhphu.vn): nguồn chính thống nhất, mở được từ máy chủ nước ngoài ----
# Đọc danh sách văn bản theo cơ quan ban hành, chỉ mở trang chi tiết của văn bản mới để lấy ngày ban hành, ngày hiệu lực.
CB = "https://congbao.chinhphu.vn"
CB_AGENCIES = [("bo-xay-dung-c16", 2, "Bộ Xây dựng"), ("chinh-phu-c1", 1, "Chính phủ"), ("thu-tuong-chinh-phu-c2", 1, "Thủ tướng Chính phủ"),
               ("quoc-hoi-c31", 1, "Quốc hội"), ("uy-ban-thuong-vu-quoc-hoi-c28", 1, "Ủy ban Thường vụ Quốc hội"), ("bo-cong-an-c26", 1, "Bộ Công an"),
               ("bo-van-hoa-the-thao-va-du-loch-c23", 1, "Bộ Văn hóa, Thể thao và Du lịch"), ("bo-khoa-hoc-va-cong-nghe-c13", 1, "Bộ Khoa học và Công nghệ"),
               ("bo-nong-nghiep-va-moi-truong-c167", 1, "Bộ Nông nghiệp và Môi trường")]
def cb_list():
    """Trả về [(tiêu đề, link chi tiết, cơ quan)] từ các trang danh sách; và số trang đọc được / lỗi."""
    out, seen, ok, failed = [], set(), 0, []
    for slug, pages, cq in CB_AGENCIES:
        for pg in range(1, pages + 1):
            url = f"{CB}/van-ban-dang-cong-bao/{slug}.htm" if pg == 1 else f"{CB}/van-ban-dang-cong-bao/{slug}/trang-{pg}.htm"
            try: text = get(url); ok += 1
            except Exception as e: failed.append(f"Công báo {cq}: {e}"); continue
            for m in re.finditer(r'(?is)<a[^>]+href="(/van-ban/[^"#]+\.htm)"[^>]*>(.*?)</a>', text):
                t = html.unescape(re.sub(r"<[^>]+>|\s+", " ", m.group(2))).strip()
                if len(t) < 12 or m.group(1) in seen: continue
                seen.add(m.group(1)); out.append((t, CB + m.group(1), cq))
    return out, ok, failed
_cbd = {}
def cb_detail(url):
    """Ngày ban hành, ngày hiệu lực ghi trên trang chi tiết Công báo ("Ban hành: dd/mm/yyyy - Hiệu lực: dd/mm/yyyy")."""
    if url in _cbd: return _cbd[url]
    info = {}
    try:
        t = html.unescape(re.sub(r"<[^>]+>", " ", re.sub(r"(?is)<(script|style).*?</\1>", " ", get(url))))
        for k, lab in (("bh", "Ban hành"), ("ef", "Hiệu lực")):
            m = re.search(lab + r"\s*:\s*(\d{1,2}/\d{1,2}/\d{4})", t)
            if m: info[k] = "%02d/%02d/%s" % tuple([int(x) for x in m.group(1).split("/")[:2]] + [m.group(1).split("/")[2]])
    except Exception:
        pass
    _cbd[url] = info
    return info

def lawgical_check(cands):
    """Nhờ bot Cloudflare tra Lawgical (tài khoản miễn phí của chủ dự án, bot tự giới hạn 1 lượt/ngày).
    Ưu tiên Luật, Nghị định, Thông tư lấy từ tin tức. Ghi kết quả vào ghi chú văn bản + PR."""
    key = os.environ.get("RS_KEY", "")
    if not key or not cands: return []
    order = {"luat": 0, "nd": 1, "tt": 2, "qcvn": 3}
    cands = sorted(cands, key=lambda r: order.get(r.get("loai"), 9))
    try:
        req = urllib.request.Request("https://niuphotdietnom-bot.truongsanh1610.workers.dev/c/lawgical/check", method="POST",
            data=json.dumps({"codes": [r["c"] for r in cands[:3]]}).encode(), headers={"content-type": "application/json", "x-rs-key": key})
        res = json.load(urllib.request.urlopen(req, timeout=60)).get("results", [])
    except Exception as e:
        print("LAWGICAL: lỗi", e); return []
    by = {r["c"]: r for r in cands}
    for x in res:
        r = by.get(x["code"])
        if r and x.get("ok"):
            r["note"] += " Đối chiếu Lawgical: " + ("có trong kho." if x["found"] else "không thấy trong kho – cần kiểm tra.")
    print("LAWGICAL:", [(x["code"], x["found"]) for x in res])
    return res

def classify(text):
    cd = next((v for k, v in CD if re.search(k, text, re.I)), "phap-ly")
    cd = {"nha-o": "phap-ly", "dat-dai": "phap-ly", "xay-dung": "phap-ly", "tieu-chuan": "phap-ly"}.get(cd, cd)   # lĩnh vực theo bộ lọc mới (site/app.js var CD)
    g = []
    for k, v in GK:
        if re.search(k, text, re.I) and v not in g: g.append(v)
    return cd, (g or ["thiet-ke-chung"])

def main():
    data = json.load(open(DATA, encoding="utf-8"))
    have = {norm(r["c"]) for r in data["regs"]}
    # "Luật Đất đai 2026" ghi số hiệu ở dòng tên ("Luật số 47/2026/QH16 …") – vẫn phải nhận ra để không đề xuất lại
    have |= {norm("Luật " + m.group(1)) for r in data["regs"] if (m := re.match(r"Luật số (\d+/\d{4}/QH\d+)", r.get("n") or ""))}
    ignore = set()
    if os.path.exists(IGNORE):
        ignore = {norm(l) for l in open(IGNORE, encoding="utf-8") if l.strip() and not l.startswith("#")}
    if os.environ.get("SCAN_INPUT"):                       # chạy thử offline
        fake = json.load(open(os.environ["SCAN_INPUT"], encoding="utf-8"))
        raw = [(s["kind"], s["text"], s["url"]) for s in fake]; ok = len(raw); failed = []
    else:
        raw, ok, failed = [], 0, []
        for name, url, kind in SOURCES:
            try:
                raw.append((kind, get(url), url)); ok += 1
            except Exception as e:
                failed.append(f"{name}: {e}")
    cb_items, cb_upd = [], []
    if not os.environ.get("SCAN_INPUT"):
        lst, cbok, cbfail = cb_list(); ok += 1 if cbok else 0; failed += cbfail
        cb_items = lst
        print(f"CONGBAO: {cbok} trang, {len(lst)} văn bản")
    # Văn bản đã có trên web: dùng Công báo sửa link (thay link tin tức) và bổ sung ngày hiệu lực còn thiếu (tối đa 20/lần)
    byk = {norm(r["c"]): r for r in data["regs"]}
    for t, link, cq in cb_items:
        m = find_code(t)
        if not m: continue
        r = byk.get(norm(f"{m.group(1)} {m.group(2)}"))
        if not r or len(cb_upd) >= 20: continue
        bad_url = not r.get("url") or "news.google.com" in r.get("url", "")
        if not bad_url and (r.get("ef") or r.get("st") not in ("kt", "")): continue
        info = cb_detail(link); ch = []
        if bad_url: r["url"] = link; ch.append("link Công báo")
        if info.get("ef") and not r.get("ef"):
            r["ef"] = info["ef"]; ch.append("hiệu lực " + info["ef"])
            efd = parse_date(info["ef"])
            if r.get("st") in ("kt", "", None) and efd: r["st"] = "sap" if efd > TODAY else "hl"
        if ch: cb_upd.append((r["c"], ", ".join(ch)))
    added, seen = [], set()
    cbq_of = {link: cq for t, link, cq in cb_items}
    raw = [("cb", t, link) for t, link, cq in cb_items] + raw
    for kind, text, base in raw:
        if kind == "cb":                       # Công báo: 1 văn bản đã tách sẵn
            lst = [(text, base, "")]
        else:
            lst = None
        if lst is None:
            try: lst = items_from(kind, text, base)
            except Exception as e:
                failed.append(f"{base}: không đọc được ({e})"); continue
        for t, link, pub in lst:
            if not re.search(INCLUDE, t, re.I) or re.search(EXCLUDE, t, re.I):
                continue
            m = find_code(t)
            if not m: continue
            code = f"{m.group(1)} {m.group(2)}".strip().rstrip(".")
            k = norm(code)
            num = norm(m.group(2))
            if k in have or k in seen or k in ignore or num in seen: continue
            if getattr(m, "doan", False) and {norm("Luật " + m.group(2)), norm("Nghị quyết " + m.group(2))} & (have | ignore): continue   # đoán loại mà số hiệu đã có: bỏ
            if not re.search(r"\d{4}/\D", code) and "/" in code and any(h.startswith(k) for h in have | ignore | seen): continue   # tin ghi tắt "Nghị định 105/2025" cho văn bản đã có
            if not relevant(m.group(1), code, t): continue
            yrs = re.findall(r"(?:19|20)\d\d", code)
            if yrs and int(yrs[0]) < TODAY.year - 1: continue           # văn bản cũ được nhắc lại trong tin tức
            cbi = cb_detail(link) if kind == "cb" else {}
            if kind == "cb":
                if not cbi.get("bh"): continue                          # không đọc được ngày ban hành: bỏ, tránh lấy văn bản cũ
                t = t + (f" || có hiệu lực từ ngày {cbi['ef']}" if cbi.get("ef") else "")
                pub = cbi["bh"]
            d = parse_date(pub) if kind == "cb" else (parse_date(t[m.end():m.end() + 40]) or parse_date(pub) or parse_date(t))
            if d and (TODAY - d).days > DAYS: continue
            if not d and kind == "html": continue          # trang danh mục: bắt buộc có ngày để tránh lấy văn bản cũ
            seen.add(k); seen.add(num)
            # trích yếu: phần sau "về việc"/"về"/"quy định" nếu có
            head = t.split(" || ")[0]
            cbq = cbq_of.get(link, "") if kind == "cb" else ""
            n = re.split(r"\b(?:về việc|về|ban hành)\b", head[m.end():] if m.end() < len(head) else head, maxsplit=1)
            n = clean_n((n[1] if len(n) > 1 else head), m.group(2))
            t = t.replace(" || ", " ")
            cd, g = classify(t)
            ef_m = re.search(r"hiệu lực (?:thi hành )?(?:kể )?từ (?:ngày )?(\d{1,2}/\d{1,2}/\d{4})", t)
            ef = ef_m.group(1) if ef_m else ""
            efd = parse_date(ef)
            st = ("sap" if efd > TODAY else "hl") if efd else "kt"
            y = d.year if d else None
            cq = cbq or ("Bộ Xây dựng" if "BXD" in code else "Chính phủ" if "NĐ-CP" in code or "NQ-CP" in code else "Quốc hội" if m.group(1) == "Luật" else "Bộ KH&CN công bố" if m.group(1) == "TCVN" else "")
            r = {"id": "r-auto-" + k[:40], "c": code, "n": n, "g": g, "st": st, "ef": ef,
                 "note": f"[Robot phát hiện {TODAY:%d/%m/%Y}, admin đã duyệt] Phân loại tự động theo từ khóa." + (f" Ban hành {d:%d/%m/%Y}." if d else "") + (" Nguồn: Công báo Chính phủ (bản chính thức)." if kind == "cb" else ""),
                 "loai": LOAI.get(m.group(1), "tt"), "cd": cd, "url": spec_link(link, base), "cq": cq, "auto": f"{TODAY:%d/%m/%Y}"}
            if y: r["y"] = y
            added.append(r)
    print(f"SOURCES_OK={ok}/{len(SOURCES) if not os.environ.get('SCAN_INPUT') else ok}")
    for f in failed: print("LỖI NGUỒN:", f)
    if failed and ok == 0:
        open(os.path.join(ROOT, "tg.txt"), "w", encoding="utf-8").write("⚠️ Robot Niu Phớt Diệt Nôm: không truy cập được nguồn nào hôm nay.\n" + "\n".join(failed[:5]))
        print("ALERT=1")
    if not added and not cb_upd:
        print("CHANGED=0"); return
    lg = lawgical_check([r for r in added if "congbao.chinhphu.vn" not in (r.get("url") or "")])
    data["regs"].extend(added)
    import datafmt; datafmt.dump(data, DATA)
    title = f"Văn bản mới {TODAY:%d/%m/%Y}: {len(added)} đề xuất" + (f", {len(cb_upd)} văn bản bổ sung từ Công báo" if cb_upd else "")
    body = [f"## {title}", "", "Robot phân loại tự động theo từ khóa. **Mở link nguồn kiểm tra từng dòng**; sửa trạng thái, ngày hiệu lực, nhóm công trình trong tab *Files changed* nếu cần; bấm **Merge** để đăng lên web, **Close** để bỏ. Muốn robot không đề xuất lại văn bản nào thì thêm số hiệu vào `scripts/bo_qua.txt`.", "",
            "| Số hiệu | Trích yếu | Trạng thái | Chủ đề | Nhóm | Nguồn |", "|---|---|---|---|---|---|"]
    body += [f"| {r['c']} | {r['n']} | {r['st']} | {r['cd']} | {', '.join(r['g'])} | [link]({r['url']}) |" for r in added]
    if lg: body += ["", "### Đối chiếu Lawgical (kho văn bản pháp luật, 1 lượt miễn phí/ngày)", ""] + [f"- {x['code']}: " + ("✅ có trong kho Lawgical" if x["found"] else "⚠️ không thấy trong kho Lawgical – kiểm tra kỹ trước khi duyệt" if x["ok"] else "chưa đối chiếu được (" + x["text"][:120] + ")") for x in lg]
    if cb_upd: body += ["", "### Bổ sung từ Công báo cho văn bản đã có", ""] + [f"- {c}: {x}" for c, x in cb_upd]
    if failed: body += ["", "Nguồn lỗi hôm nay: " + "; ".join(failed)]
    open(os.path.join(ROOT, "pr_title.txt"), "w", encoding="utf-8").write(title)
    open(os.path.join(ROOT, "pr_body.md"), "w", encoding="utf-8").write("\n".join(body) + "\n")
    tg = [f"📐 Niu Phớt Diệt Nôm – {len(added)} văn bản mới cần duyệt" + (f" (+{len(cb_upd)} văn bản được bổ sung link/hiệu lực từ Công báo)" if cb_upd else "")] + [f"• {r['c']}: {r['n'][:100]}\n  {r['url']}" for r in added[:15]]
    if len(added) > 15: tg.append(f"… và {len(added) - 15} văn bản khác")
    msg = "\n".join(tg)
    if len(msg) > 3900: msg = msg[:3800].rsplit("\n•", 1)[0] + f"\n… xem đủ {len(added)} văn bản trong Pull request trên GitHub"
    open(os.path.join(ROOT, "tg.txt"), "w", encoding="utf-8").write(msg)
    print("CHANGED=1")

if __name__ == "__main__":
    main()
