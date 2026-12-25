# -*- coding: utf-8 -*-
"""Robot đồng bộ "Sách & dụng cụ" từ gian hàng Shopee Affiliate (collshp.com/noron_store).

- Đọc toàn bộ sản phẩm trong gian hàng (link s.shopee.vn lấy thẳng từ gian hàng = link tiếp thị của chủ gian hàng).
- Sản phẩm MỚI (chưa có trên web) -> tự phân loại theo từ khóa, rút gọn tên, thêm vào site/data.json (mục aff).
- KHÔNG tự xóa gì: sản phẩm đã gỡ khỏi gian hàng chỉ được báo qua Telegram để admin quyết định.
- Muốn robot bỏ qua một sản phẩm: thêm link (hoặc mã ngắn sau s.shopee.vn/) vào scripts/shop_bo_qua.txt.

- Shopee chặn / không đọc được: báo Telegram ĐÚNG 1 LẦN, ghi vào scripts/shop_trang_thai.json, sau đó chỉ thử lại 4 lần/ngày
  (8, 12, 16, 20 giờ Việt Nam); đọc lại được thì báo và chạy bình thường. Bấm nút trên Telegram thì luôn thử ngay và luôn trả lời.
  Không tìm cách lách lớp chặn của Shopee (có thể ảnh hưởng tài khoản tiếp thị của chủ gian hàng).

- Sản phẩm chủ dự án gửi qua Telegram (dán link kèm tên, bot/shop.js) nằm trong hàng đợi của bot: robot lấy ra ĐẦU MỖI LƯỢT, kể cả khi
  Shopee đang chặn, thêm/gỡ trên web rồi báo bot xóa khỏi hàng đợi (ACK=...). Sản phẩm này có tay=1, không bị báo "không còn trong gian hàng".

Kết quả in ra: CHANGED=1/0, STATE=1 (đổi tệp trạng thái), NOTIFY=1 (có tin cần gửi), ACK=<mã yêu cầu đã làm>. Tin Telegram ghi vào shop_tg.txt.
"""
import datetime, json, os, re, sys, time, uuid, urllib.error, urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA = os.path.join(ROOT, "site", "data.json")
IGNORE = os.path.join(ROOT, "scripts", "shop_bo_qua.txt")
TG = os.path.join(ROOT, "shop_tg.txt")
STATE = os.environ.get("SHOP_STATE") or os.path.join(ROOT, "scripts", "shop_trang_thai.json")
VN = datetime.timezone(datetime.timedelta(hours=7))
THU_LAI = (8, 12, 16, 20)   # khi đang bị chặn: giờ Việt Nam được thử lại
STORE = os.environ.get("SHOP_SUFFIX", "noron_store")
AFF_META = {"affiliateId": "17398410260", "userId": "54839841"}
BO = "Dụng cụ, sách & vật liệu khác"   # mục chứa hàng từ gian hàng (khác bộ CSKT 1)
API = "https://collshp.com/api/v3/gql/graphql?q=StorefrontProductListQuery"
QUERY = """query StorefrontProductListQuery($urlSuffix: String, $keyword: String, $sortType: SortType, $groupId: Long, $linkId: Long, $page: LinktreelandingpagePaginationInput, $listType: MyCollectionListType, $affiliateMeta: AffiliateMetaInput, $buyerId: Long, $uuId: String, $deviceId: String, $cid: String, $language: String) {
  storefrontProductList(urlSuffix: $urlSuffix, keyword: $keyword, sortType: $sortType, groupId: $groupId, linkId: $linkId, page: $page, listType: $listType, affiliateMeta: $affiliateMeta, buyerId: $buyerId, uuId: $uuId, deviceId: $deviceId, cid: $cid, language: $language) {
    itemList { linkId link linkName image linkType itemId }
    pagination { offset limit hasMore totalCount }
  }
}"""

# Thứ tự quan trọng: nhóm đứng trước được ưu tiên
CATS = [
    ("Luyện thi vẽ (khối V, H)", r"tượng|thạch cao|khối (?:trụ|hộp|chóp|cầu|tròn|mắt|mũi|thập)|ngũ quan|vạt mảng|phạt mảng|phát mảng|que đo|dây dọi|luyện thi"),
    ("Túi – phụ kiện", r"\btúi\b|ống nhựa đựng|ống đựng|cặp đựng|balo|ba lô|giá đỡ|lưới.*treo|hộp đựng bút"),
    ("Sách", r"(?:^|\W)sách\b|artbook|giáo trình|book\b|neufert"),
    ("Mô hình kiến trúc", r"mô hình|sa bàn|fomex|formex|foam|balsa|mica|bìa kính|bột cỏ|cây xanh mini|tiểu cảnh|diorama|figure|\bkeo\b|dao (?:rọc|cắt)|lưỡi dao|que kem|que tre|tăm tre|thanh gỗ|cột nhựa"),
    ("Bút – chì – gôm", r"bút|chì|gôm|\btẩy\b|di chì|tán chì|găng tay vẽ|than vẽ"),
    ("Thước – bảng", r"thước|bảng vẽ|bảng t\b|bảng hắt|bảng kê|bảng led|compa|ê ke|eke|bộ hình học"),
    ("Giấy", r"giấy|canson|sổ vẽ|sketchbook"),
    ("Màu – cọ", r"màu|mực|\bcọ\b|cõ vẽ|palet|khay pha|bút lông"),
]


RUN_UUID = str(uuid.uuid4())   # dùng chung 1 uuid cho cả lượt đọc (API phân trang theo phiên)


def get_page(offset, limit=20):
    body = json.dumps({"operationName": "StorefrontProductListQuery", "query": QUERY, "variables": {
        "urlSuffix": STORE, "affiliateMeta": AFF_META, "cid": "vn", "language": "vi", "uuId": RUN_UUID,
        "deviceId": "", "page": {"offset": str(offset), "limit": str(limit)}, "sortType": "ITEM_POPULAR"}}).encode()
    req = urllib.request.Request(API, data=body, method="POST", headers={
        "Content-Type": "application/json;charset=utf-8", "Accept": "application/json, text/plain, */*",
        "Origin": "https://collshp.com", "Referer": f"https://collshp.com/{STORE}?view=storefront",
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36"})
    with urllib.request.urlopen(req, timeout=40) as r:
        j = json.loads(r.read().decode("utf-8"))
    if j.get("errors"):
        raise RuntimeError(str(j["errors"])[:200])
    return j["data"]["storefrontProductList"]


def fetch_all():
    if os.environ.get("SHOP_INPUT"):          # chạy thử offline
        return json.load(open(os.environ["SHOP_INPUT"], encoding="utf-8"))
    items, seen, off, total = [], set(), 0, None
    while off < 2000:                       # API phân trang 20 sp/lần (limit lớn hơn trả về sai)
        s = get_page(off)
        L = s.get("itemList") or []
        pg = s.get("pagination") or {}
        if total is None:
            try: total = int(pg.get("totalCount") or 0)
            except ValueError: total = 0
        new = [i for i in L if i.get("link") not in seen]
        for i in new: seen.add(i.get("link"))
        items += new
        off += 20
        if not L or not new or (total and off >= total):
            break
    return items


def read_state():
    try: return json.load(open(STATE, encoding="utf-8"))
    except (OSError, ValueError): return {}


def write_state(st):
    with open(STATE, "w", encoding="utf-8") as f: f.write(json.dumps(st, ensure_ascii=False) + "\n")
    print("STATE=1")


def now_vn():
    t = os.environ.get("SHOP_NOW")            # chạy thử: giả giờ
    return datetime.datetime.fromisoformat(t) if t else datetime.datetime.now(VN)


def read_store():
    """Lỗi mạng thoáng qua thì thử lại 1 lần; bị từ chối (401/403/429) thì dừng ngay, không gọi dồn."""
    try: return fetch_all()
    except Exception as e:
        if isinstance(e, urllib.error.HTTPError) and e.code in (401, 403, 429): raise
        time.sleep(15); return fetch_all()


def hang_doi():
    """Yêu cầu thêm/gỡ sản phẩm chủ dự án gửi qua Telegram, đang chờ trong kho của bot Cloudflare."""
    if os.environ.get("SHOP_QUEUE"):          # chạy thử offline
        return json.load(open(os.environ["SHOP_QUEUE"], encoding="utf-8"))
    key = os.environ.get("RS_KEY", "")
    if not key: return []
    try:
        req = urllib.request.Request("https://niuphotdietnom-bot.truongsanh1610.workers.dev/c/shopq", headers={"x-rs-key": key, "User-Agent": "niuphotdietnom-robot"})
        with urllib.request.urlopen(req, timeout=30) as r: return json.load(r).get("items") or []
    except Exception as e:
        print("HANG_DOI: lỗi", e); return []


class _KhongDiTheo(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *a): return None


def kiem_link(link):
    """Xem link tiếp thị trỏ tới đâu (cùng quy tắc với kiemLink() trong bot/shop.js). Trả về (mã sản phẩm, lỗi)."""
    toi = ""
    try:
        urllib.request.build_opener(_KhongDiTheo).open(urllib.request.Request(link, headers={"User-Agent": "niuphotdietnom-robot"}), timeout=20)
    except urllib.error.HTTPError as e: toi = e.headers.get("Location") or ""
    except Exception as e: print("KIEM_LINK: lỗi mạng", e)
    if not toi: return "", ""                                    # không kiểm được: vẫn cho qua, chủ dự án tự chịu trách nhiệm link mình gửi
    if "error_page" in toi: return "", "link không tồn tại hoặc đã hết hạn"
    if f"utm_source=an_{AFF_META['affiliateId']}" not in toi: return "", "link không thuộc tài khoản tiếp thị của bạn"
    m = re.search(r"/opaanlp/\d+/(\d+)|-i\.\d+\.(\d+)|/product/\d+/(\d+)", toi)
    return (next(x for x in m.groups() if x), "") if m else ("", "link không trỏ tới một sản phẩm cụ thể")


def bo_qua_doc():
    return open(IGNORE, encoding="utf-8").read().splitlines() if os.path.exists(IGNORE) else []


def lam_hang_doi(d, items):
    """Trả về (đã đổi dữ liệu?, tin nhắn). Yêu cầu sai hoặc trùng thì trả lời rõ, không làm hỏng lượt chạy."""
    aff, them, tin, bo_qua, doi = d["aff"], [], [], bo_qua_doc(), False
    for q in items:
        link, c = str(q.get("link") or ""), code(q.get("link"))
        if not re.fullmatch(r"https://s\.shopee\.vn/[A-Za-z0-9]{6,20}", link):
            tin.append(f"❌ Link không hợp lệ, đã bỏ qua: {link[:80]}"); continue
        if q.get("op") == "go":
            gone = [a for a in aff if code(a.get("link")) == c]
            if not gone:
                tin.append(f"❌ Không thấy sản phẩm nào có mã {c} trên web."); continue
            aff[:] = [a for a in aff if code(a.get("link")) != c]
            if not any(code(l.strip()) == c for l in bo_qua if not l.startswith("#")):
                bo_qua += [f"# {gone[0].get('ten')} (gỡ qua Telegram {now_vn():%d/%m/%Y})", link]
            tin.append(f"🗑 Đã gỡ khỏi web: {gone[0].get('ten')}\n  Muốn đưa lại thì dán link kèm tên."); doi = True; continue
        ten, sid = short_name(str(q.get("ten") or "")), str(q.get("sid") or "")
        if not sid:                                                # bot chưa kiểm được link: kiểm lại ở đây
            sid, loi = kiem_link(link)
            if loi:
                tin.append(f"❌ {ten or link}: {loi}.\n  {link}"); continue
        cu = next((a for a in aff if code(a.get("link")) == c or (sid and a.get("sid") == sid)), None)
        if cu:
            tin.append(f"ℹ️ Đã có trên web rồi: {cu['ten']}\n  {cu['link']}"); continue
        if not ten:
            tin.append(f"❌ Thiếu tên sản phẩm: {link}"); continue
        a = {"nhom": "chung", "bo": BO, "loai": classify(str(q["ten"])), "ten": ten, "mota": "", "link": link, "sid": sid, "goc": str(q["ten"])[:200], "auto": 1, "tay": 1}
        aff.append(a); them.append(a); doi = True
        bo_qua = [l for l in bo_qua if l.startswith("#") or code(l.strip()) != c]      # gửi lại thứ từng bỏ qua = muốn đưa lên
    if bo_qua != bo_qua_doc():
        with open(IGNORE, "w", encoding="utf-8") as f: f.write("\n".join(bo_qua) + "\n")
    if them:
        tin.insert(0, f"✅ Đã đưa lên web {len(them)} sản phẩm:\n" + "\n".join(f"• [{a['loai']}] {a['ten']}\n  Gỡ: /gosp {code(a['link'])}" for a in them))
    return doi, tin


def norm(t):
    return re.sub(r"\W+", "", (t or "").lower())


def code(link):
    return (link or "").rstrip("/").split("/")[-1]


def short_name(n):
    n = re.sub(r"\[[^\]]*\]|\{[^}]*\}|\([^)]*(?:mua|tặng|giao|combo)[^)]*\)", " ", n, flags=re.I)
    n = re.sub(r"^[\s:;\-–|]+", "", n)
    n = re.sub(r"\s+-\s+(?:Họa ?cụ|Hoạ ?cụ|Shop|Store|BAOBIONLINE|BEYOU|Rafaleen)[^-]*$", "", n, flags=re.I)
    n = re.sub(r"\s+", " ", n).strip(" -–|,.")
    if len(n) > 72:
        cut = n[:72]
        for sep in [" – ", " - ", ", ", " | "]:
            if sep in cut[25:]:
                cut = cut[:cut.rindex(sep)]
                break
        else:
            cut = cut[:cut.rindex(" ")]
        n = cut.strip(" -–|,.")
    return n[:1].upper() + n[1:]


def classify(name):
    for cat, pat in CATS:
        if re.search(pat, name, re.I):
            return cat
    return "Khác"


def main():
    d = json.load(open(DATA, encoding="utf-8"))
    d.setdefault("aff", [])
    q = hang_doi()
    doi, tin = lam_hang_doi(d, q) if q else (False, [])
    ignore = {code(l.strip()) for l in bo_qua_doc() if l.strip() and not l.startswith("#")}
    if sorted(ignore) != sorted(d.get("shopIgnore", [])):      # để web (đọc gian hàng trực tiếp) cũng bỏ qua các mục này
        d["shopIgnore"] = sorted(ignore); doi = True
    doi2, tin2 = dong_bo(d, ignore)
    if doi or doi2:
        import datafmt; datafmt.dump(d, DATA)
    if tin or tin2:
        open(TG, "w", encoding="utf-8").write("\n\n".join(tin + tin2)[:3900])
    if q: print("ACK=" + ",".join(str(x.get("id")) for x in q))
    print("CHANGED=1" if (doi or doi2) else "CHANGED=0")
    print("NOTIFY=1" if (tin or tin2) else "NOTIFY=0")


def dong_bo(d, ignore):
    """Đọc gian hàng Shopee và thêm sản phẩm mới. Trả về (đã đổi dữ liệu?, tin nhắn)."""
    aff = d["aff"]
    st, now, tay = read_state(), now_vn(), os.environ.get("THU_TELEGRAM") == "1"
    if st.get("loi_tu") and not tay and not (now.hour in THU_LAI and now.minute < 30):
        print(f"NGHI: Shopee đang chặn từ {st['loi_tu']}, chờ giờ thử lại {THU_LAI}"); return False, []
    try:
        items = read_store()
        if not items: raise RuntimeError("gian hàng trả về danh sách rỗng")
    except Exception as e:
        chan = isinstance(e, urllib.error.HTTPError) and e.code in (401, 403, 429)
        print(f"LOI_DOC: {e}")
        moi = not st.get("loi_tu")
        if moi:
            st = {"loi_tu": now.strftime("%H:%M %d/%m/%Y"), "loi": str(e)[:120]}; write_state(st)
        if moi or tay:
            n = sum(1 for a in aff if a.get("bo") == BO)
            return False, [
                ("⚠️ Shopee đang chặn robot đọc gian hàng" if chan else "⚠️ Robot chưa đọc được gian hàng Shopee") + f" (từ {st['loi_tu']}).\n"
                f"• {n} sản phẩm đang có trên web vẫn hiện bình thường.\n"
                "• Sản phẩm mới trong gian hàng CHƯA tự lên web. Muốn đưa lên ngay: dán link tiếp thị kèm tên vào đây.\n"
                "• Robot tự thử lại lúc 8, 12, 16, 20 giờ; đọc lại được sẽ báo bạn. Trong lúc đó robot không nhắn thêm.\n"
                f"Mã lỗi: {str(e)[:120]}"]
        return False, []
    print(f"SHOP_ITEMS={len(items)}")
    khoi_phuc = st.get("loi_tu")
    if khoi_phuc: write_state({})
    by_code = {code(a.get("link")): a for a in aff}
    changed = False
    # 1) ghi itemId cho sản phẩm đã có (để nhận ra link trùng của cùng 1 sản phẩm)
    for it in items:
        a = by_code.get(code(it.get("link")))
        if a is not None and it.get("itemId") and a.get("sid") != str(it["itemId"]):
            a["sid"] = str(it["itemId"]); changed = True
        if a is not None and it.get("linkName") and a.get("goc") != it["linkName"]:
            a["goc"] = it["linkName"]; changed = True          # tên gốc trên Shopee, để nhận ra sản phẩm đăng trùng
    known_sid = {a.get("sid") for a in aff if a.get("sid")}
    known_name = {norm(a.get("goc")) for a in aff if a.get("goc")}
    added = []
    for it in items:
        c, sid = code(it.get("link")), str(it.get("itemId") or "")
        if not c or not str(it.get("link", "")).startswith("https://") or c in by_code or c in ignore or (sid and sid in known_sid):
            continue
        if norm(it.get("linkName")) in known_name:            # cùng tên = cùng sản phẩm đăng 2 lần
            continue
        name = short_name(it.get("linkName") or "")
        if not name:
            continue
        a = {"nhom": "chung", "bo": BO, "loai": classify(it.get("linkName") or name), "ten": name, "mota": "",
             "link": it["link"], "sid": sid, "goc": it.get("linkName") or "", "auto": 1}
        known_name.add(norm(a["goc"]))
        aff.append(a); added.append(a); by_code[c] = a
        if sid: known_sid.add(sid)
    live = {code(i.get("link")) for i in items} | {str(i.get("itemId")) for i in items}
    gone = []
    mine = [a for a in aff if a.get("bo") == BO]
    if mine and len(items) < 0.5 * len(mine):              # gian hàng trả về thiếu bất thường -> không kết luận "đã gỡ"
        print("WARN: gian hàng trả về ít bất thường, bỏ qua kiểm tra sản phẩm đã gỡ")
        aff_check = []
    else:
        aff_check = aff
    for a in aff_check:
        if a.get("bo") != BO or a.get("tay"): continue        # hàng chủ dự án tự thêm không cần có trong gian hàng
        missing = code(a.get("link")) not in live and (a.get("sid") or "") not in live
        if missing and not a.get("vang"):
            a["vang"] = 1; gone.append(a); changed = True        # chỉ đánh dấu + báo 1 lần, KHÔNG xóa
        elif not missing and a.get("vang"):
            a.pop("vang"); changed = True
    msg = []
    if khoi_phuc:
        msg.append(f"✅ Robot đã đọc lại được gian hàng Shopee ({len(items)} sản phẩm; mất kết nối từ {khoi_phuc}).")
    if added:
        msg.append(f"🛍 Sách & dụng cụ: đã tự thêm {len(added)} sản phẩm mới từ gian hàng lên web")
        msg += [f"• [{a['loai']}] {a['ten']}\n  {a['link']}" for a in added[:20]]
        if len(added) > 20: msg.append(f"… và {len(added) - 20} sản phẩm khác")
    if gone:
        msg.append(("\n" if msg else "") + f"ℹ️ {len(gone)} sản phẩm trên web không còn trong gian hàng (robot KHÔNG tự xóa, nhắn Claude nếu muốn gỡ):")
        msg += [f"• {a['ten']}" for a in gone[:10]]
    if added and not gone:
        msg.append("\nTên được rút gọn và phân loại tự động; muốn sửa thì nhắn Claude.")
    if not msg and os.environ.get("THU_TELEGRAM") == "1":    # chạy tay với "Gửi tin thử": xem mẫu tin dù không có gì mới
        last = [a for a in aff if a.get("bo") == BO][-3:]
        msg.append(f"🧪 TIN THỬ – Robot Sách & dụng cụ đang hoạt động: gian hàng có {len(items)} sản phẩm, web đã có đủ, không có sản phẩm mới.")
        msg.append("Khi có sản phẩm mới, tin sẽ trông như sau:\n")
        msg.append(f"🛍 Sách & dụng cụ: đã tự thêm {len(last)} sản phẩm mới từ gian hàng lên web")
        msg += [f"• [{a['loai']}] {a['ten']}\n  {a['link']}" for a in last]
    print(f"ADDED={len(added)} GONE={len(gone)}")
    return bool(added or changed), ["\n".join(msg)] if msg else []


if __name__ == "__main__":
    main()
