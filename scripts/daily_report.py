# -*- coding: utf-8 -*-
"""Tóm tắt cuối ngày (17h00) gửi Telegram: tình trạng web, dữ liệu, thay đổi trong ngày, việc chờ duyệt, robot.
So sánh site/data.json đầu ngày (giờ Việt Nam) với hiện tại. Ghi tin vào report_tg.html (định dạng HTML của Telegram) và report_tg.txt (chữ thường, dự phòng).
Cần lịch sử git đầy đủ (actions/checkout với fetch-depth: 0). GITHUB_TOKEN + GITHUB_REPOSITORY để đọc PR và robot."""
import collections, datetime as dt, html as html_mod, json, os, re, subprocess, unicodedata, urllib.parse, urllib.request
import trang_thai

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
VN = dt.timezone(dt.timedelta(hours=7))
NOW = dt.datetime.now(VN)
START = NOW.replace(hour=0, minute=0, second=0, microsecond=0)
SITE = "https://niuphotdietnom.pages.dev"
REPO = os.environ.get("GITHUB_REPOSITORY", "truongsanh/niuphotditnem")
TOKEN = os.environ.get("GITHUB_TOKEN", "")
ST = {"hl": "đang hiệu lực", "sap": "sắp hiệu lực", "thay": "sắp bị thay", "kt": "cần kiểm tra", "dt": "dự thảo", "hh": "hết hiệu lực"}
# phút mà bot Cloudflare gọi từng robot (khớp jobsFor() trong bot/worker.js); bot gọi qua workflow_dispatch nên GitHub không ghi là "schedule"
GIO_BOT = {"shop-sync.yml": ("08", "38"), "contrib-sync.yml": ("23", "53"), "daily-scan.yml": ("00",), "enrich.yml": ("00",), "daily-report.yml": ("00",), "check-links.yml": ("17",)}
WF = {"deploy.yml": "Đăng web", "shop-sync.yml": "Shopee", "contrib-sync.yml": "Duyệt bài góp",
      "daily-scan.yml": "Quét văn bản", "claude-scan-telegram.yml": "Báo VB Claude", "daily-report.yml": "Tóm tắt 17h"}


def git(*a):
    return subprocess.run(["git", *a], cwd=ROOT, capture_output=True, text=True).stdout.strip()


def up_to_date(live, web_head):
    """Web đang chạy bản dựng từ commit chứa lần đổi web gần nhất (commit đó hoặc mới hơn)."""
    return bool(live) and subprocess.run(["git", "merge-base", "--is-ancestor", web_head, live], cwd=ROOT, capture_output=True).returncode == 0


def data_at(rev):
    try:
        return json.loads(subprocess.run(["git", "show", f"{rev}:site/data.json"], cwd=ROOT, capture_output=True, text=True, check=True).stdout)
    except Exception:
        return None


def gh(path):
    req = urllib.request.Request("https://api.github.com/repos/" + REPO + path, headers={
        "Accept": "application/vnd.github+json", "User-Agent": "niuphotdietnom-report", **({"Authorization": "Bearer " + TOKEN} if TOKEN else {})})
    with urllib.request.urlopen(req, timeout=30) as r:
        return json.loads(r.read().decode())


def get(url):
    with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "niuphotdietnom-report"}), timeout=20) as r:
        return r.status, r.read().decode("utf-8", "replace")


CF_TOKEN = (os.environ.get("CF_ANALYTICS_TOKEN") or os.environ.get("CF_TOKEN") or "").strip()
import re as _re
_acc = "".join((os.environ.get("CF_ACCOUNT") or "").split())
# giống deploy.yml: secret Account ID từng bị dán sai -> chỉ dùng khi đúng dạng 32 ký tự hex, nếu không dùng ID của tài khoản
CF_ACC_LIST = [a for a in dict.fromkeys([_acc if _re.fullmatch(r"[0-9a-f]{32}", _acc) else "", "17857943c1eb6bf8a77b8e42ac9f5fea"]) if a]
HOST = "niuphotdietnom.pages.dev"
CTRY = {"VN": "Việt Nam", "US": "Mỹ", "SG": "Singapore", "JP": "Nhật", "KR": "Hàn Quốc", "CN": "Trung Quốc", "TW": "Đài Loan", "TH": "Thái Lan", "AU": "Úc", "DE": "Đức", "FR": "Pháp", "GB": "Anh", "CA": "Canada", "IN": "Ấn Độ", "HK": "Hồng Kông", "MY": "Malaysia", "ID": "Indonesia", "LA": "Lào", "KH": "Campuchia", "RU": "Nga", "NL": "Hà Lan"}
DEV = {"desktop": "máy tính", "mobile": "điện thoại", "tablet": "máy tính bảng"}
PAGE = {"home": "Trang chủ", "group": "Nhóm công trình", "regs": "Văn bản", "steps": "Quy trình", "doan": "Đồ án",
        "tools": "Sách & dụng cụ", "mine": "Tài liệu của tôi", "contrib": "Đóng góp", "about": "Giới thiệu & ủng hộ", "search": "Tìm kiếm"}


def cf_gql(q, v):
    req = urllib.request.Request("https://api.cloudflare.com/client/v4/graphql", method="POST",
                                 data=json.dumps({"query": q, "variables": v}).encode(),
                                 headers={"Authorization": "Bearer " + CF_TOKEN, "Content-Type": "application/json"})
    with urllib.request.urlopen(req, timeout=30) as r:
        j = json.loads(r.read().decode())
    if j.get("errors") and "not authorized" in str(j["errors"]) and v.get("acc") != CF_ACC_LIST[-1] and len(CF_ACC_LIST) > 1:
        return cf_gql(q, {**v, "acc": CF_ACC_LIST[-1]})          # thử ID tài khoản dự phòng
    if j.get("errors"):
        raise RuntimeError("; ".join(e.get("message", "") for e in j["errors"])[:160])
    return j["data"]["viewer"]["accounts"][0]


Q = """query($acc:String!,$f:AccountRumPageloadEventsAdaptiveGroupsFilter_InputObject){viewer{accounts(filter:{accountTag:$acc}){
 tot:rumPageloadEventsAdaptiveGroups(limit:1,filter:$f){count sum{visits}}
 pages:rumPageloadEventsAdaptiveGroups(limit:6,filter:$f,orderBy:[count_DESC]){count dimensions{requestPath}}
 ctry:rumPageloadEventsAdaptiveGroups(limit:5,filter:$f,orderBy:[sum_visits_DESC]){count sum{visits} dimensions{countryName}}
 dev:rumPageloadEventsAdaptiveGroups(limit:4,filter:$f,orderBy:[sum_visits_DESC]){count sum{visits} dimensions{deviceType}}
 ref:rumPageloadEventsAdaptiveGroups(limit:4,filter:$f,orderBy:[sum_visits_DESC]){sum{visits} dimensions{refererHost}}}}}"""


def cf_diag():
    """Khóa còn hiệu lực không, có thấy tài khoản nào không – để biết lỗi do khóa hay do mã tài khoản."""
    try:
        req = urllib.request.Request("https://api.cloudflare.com/client/v4/user/tokens/verify", headers={"Authorization": "Bearer " + CF_TOKEN})
        with urllib.request.urlopen(req, timeout=20) as r:
            st = json.loads(r.read().decode()).get("result", {}).get("status", "?")
    except Exception as e:
        st = f"không kiểm tra được ({getattr(e, 'code', '')})"
    try:
        req = urllib.request.Request("https://api.cloudflare.com/client/v4/graphql", method="POST", headers={"Authorization": "Bearer " + CF_TOKEN, "Content-Type": "application/json"},
                                     data=json.dumps({"query": "{viewer{accounts(filter:{accountTag:\"" + CF_ACC_LIST[-1] + "\"}){rumPageloadEventsAdaptiveGroups(limit:1,filter:{datetime_geq:\"" + (NOW - dt.timedelta(days=1)).astimezone(dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ") + "\"}){count}}}}"}).encode())
        with urllib.request.urlopen(req, timeout=20) as r:
            j = json.loads(r.read().decode())
        acc = "đọc được tài khoản" if not j.get("errors") else "không có quyền đọc Analytics của tài khoản " + CF_ACC_LIST[-1][:6] + "…"
    except Exception as e:
        acc = f"lỗi {getattr(e, 'code', '')}"
    using = "khóa riêng CLOUDFLARE_ANALYTICS_TOKEN" if os.environ.get("CF_ANALYTICS_TOKEN") else "khóa đăng web"
    return f"dùng {using}; khóa {st}; {acc}"


def page_name(p):
    p = (p or "/").strip()
    k = p.strip("/#").split("/")[0] or "home"
    rest = "/".join(p.strip("/#").split("/")[1:])
    return PAGE.get(k, p) + (f" – {urllib.parse.unquote(rest)}" if rest else "")


def analytics():
    """Số liệu Cloudflare Web Analytics hôm nay (từ 0h giờ VN) và 7 ngày qua -> dict, hoặc {'err': ...}."""
    if not CF_TOKEN:
        return {"err": "chưa có khóa Cloudflare để đọc số liệu"}
    try:
        f = lambda s, e=None: {"AND": [{"datetime_geq": s.astimezone(dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")},
                               {"datetime_leq": (e or NOW).astimezone(dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")},
                               {"requestHost_in": [HOST, "niuphotditnem.pages.dev"]}, {"bot": 0}]}
        d = cf_gql(Q, {"acc": CF_ACC_LIST[0], "f": f(START)})
        w = cf_gql(Q, {"acc": CF_ACC_LIST[0], "f": f(START - dt.timedelta(days=6))})
        tv = lambda a: ((a["tot"] or [{}])[0].get("count", 0), (a["tot"] or [{}])[0].get("sum", {}).get("visits", 0))
        dv, dvis = tv(d); wv, wvis = tv(w)
        m0 = START.replace(day=1)                                    # đầu tháng này (0h giờ VN)
        p0 = (m0 - dt.timedelta(days=1)).replace(day=1)              # đầu tháng trước
        mv, mvis = tv(cf_gql(Q, {"acc": CF_ACC_LIST[0], "f": f(m0)}))
        try: pv, pvis = tv(cf_gql(Q, {"acc": CF_ACC_LIST[0], "f": f(p0, m0 - dt.timedelta(seconds=1))}))
        except Exception: pv = pvis = None                           # dữ liệu cũ có thể vượt thời hạn lưu của gói miễn phí
        try: sv, svis = tv(cf_gql(Q, {"acc": CF_ACC_LIST[0], "f": f(p0, min(p0 + (NOW - m0), m0 - dt.timedelta(seconds=1)))}))  # cùng kỳ tháng trước
        except Exception: sv = svis = None
        src = d if dvis else w
        return {"dv": dv, "dvis": dvis, "wv": wv, "wvis": wvis, "mv": mv, "mvis": mvis, "pv": pv, "pvis": pvis,
                "mname": f"T{m0.month}", "pname": f"T{p0.month}", "svis": svis, "sday": (p0 + (NOW - m0)).day, "week_only": not dvis,
                "pages": [(page_name(x["dimensions"]["requestPath"]), x["count"]) for x in src["pages"][:5]],
                "ctry": [(CTRY.get(x["dimensions"]["countryName"], x["dimensions"]["countryName"] or "?"), x["sum"]["visits"]) for x in src["ctry"]],
                "dev": [(DEV.get(x["dimensions"]["deviceType"], x["dimensions"]["deviceType"] or "?"), x["sum"]["visits"]) for x in src["dev"]],
                "ref": [(x["dimensions"]["refererHost"], x["sum"]["visits"]) for x in src["ref"] if x["dimensions"]["refererHost"] and x["dimensions"]["refererHost"] != HOST]}
    except Exception as e:
        msg, low = str(e), str(e).lower()
        hint = "khóa Cloudflare cần quyền Account Analytics: Read. " if (getattr(e, "code", 0) in (401, 403) or "authoriz" in low or "permission" in low or "authentication" in low) else ""
        return {"err": f"không đọc được ({cut(msg, 90)}). {hint}Chẩn đoán: {cf_diag()}"}


def cut(s, n=70):
    s = " ".join(str(s or "").split())
    return s if len(s) <= n else s[:n - 1].rstrip() + "…"


# ---------- trình bày: HTML của Telegram (đậm, bảng chữ đều cột trong <pre>, khối thu gọn) ----------
W = 30            # bề rộng bảng (vừa màn hình điện thoại)
def h(s): return html_mod.escape(unicodedata.normalize("NFC", str(s)), quote=False)
def row(label, *vals, widths=None):
    """Một dòng bảng: nhãn bên trái, các số canh phải."""
    widths = widths or [6] * len(vals)
    lab_w = W - sum(widths)
    if len(label) > lab_w - 1: label = label[:lab_w - 2] + "…"      # giữ khoảng thụt đầu dòng, không gộp dấu cách
    return label.ljust(lab_w) + "".join(str(v).rjust(w) for v, w in zip(vals, widths))
def table(lines): return "<pre>" + h("\n".join(lines)) + "</pre>"
def sec(icon, title): return f"\n<b>{icon} {h(title.upper())}</b>"
def num(n): return f"{n:,}".replace(",", ".")
LIMIT = [12]      # số dòng tối đa mỗi danh sách; tự giảm nếu tin quá dài
def quote_list(title, items, fmt):
    """Danh sách chi tiết trong khối thu gọn – Telegram hiện vài dòng đầu, bấm để mở hết."""
    if not items: return ""
    limit = LIMIT[0]
    if limit <= 0: return f"<b>{h(title)} ({len(items)})</b> <i>– danh sách dài, xem trên GitHub</i>"
    body = f"<b>{h(title)} ({len(items)})</b>\n" + "\n".join("• " + fmt(x) for x in items[:limit])
    if len(items) > limit: body += f"\n… và {len(items) - limit} mục khác"
    return "<blockquote expandable>" + body + "</blockquote>"


def main():
    head = git("rev-parse", "HEAD")
    web_head = git("log", "-1", "--format=%H", "--", "site", "functions", "wrangler.toml") or head   # lần đổi gần nhất của chính web
    base = git("rev-list", "-1", "--before=" + START.isoformat(), "HEAD") or git("rev-list", "--max-parents=0", "HEAD").split("\n")[0]
    now_d, old_d = data_at("HEAD"), data_at(base) or {}
    if now_d: trang_thai.ap_dung(now_d)                  # văn bản tới ngày hiệu lực thì tự đổi trạng thái…
    trang_thai.ap_dung(old_d, trang_thai.hom_nay() - dt.timedelta(days=1))   # …và hiện trong "thay đổi trong ngày"
    out = [f"📊 <b>NIU PHỚT DỊT NEM</b>\n<i>{"Báo cáo theo yêu cầu" if os.environ.get("REPORT_KIND") == "theo-yeu-cau" else "Tóm tắt cuối ngày"} · {NOW:%d/%m/%Y} · {NOW:%H:%M}</i>"]
    warn = []

    # ---- tình trạng web
    try:
        code, html = get(SITE + "/")
        _, ver = get(SITE + "/version.txt?t=" + str(int(NOW.timestamp())))
        ok, fresh = code == 200 and "Niu Phớt Diệt Nôm" in html, up_to_date(ver.strip(), web_head)
        web = "✅ Hoạt động bình thường · bản mới nhất" if ok and fresh else ("⚠️ Chưa phải bản mới nhất" if ok else f"❌ Lỗi (mã {code})")
        if ok and not fresh: warn.append(f"Web đang chạy bản {ver.strip()[:7]}, kho đã có {web_head[:7]}.")
    except Exception as e:
        web = "❌ Không mở được"; warn.append(f"Web không mở được: {cut(e, 60)}")
    out.append(f"🌐 Web: {h(web)}")

    # ---- truy cập
    a = analytics()
    out.append(sec("📈", "Truy cập"))
    if "err" in a:
        out.append("<i>" + h(a["err"]) + "</i>")
    else:
        hp = a["pvis"] is not None
        WD = [9, 10]
        rows_t = [row("", "Truy cập", "Xem trang", widths=WD), row("Hôm nay", num(a["dvis"]), num(a["dv"]), widths=WD),
                  row("7 ngày", num(a["wvis"]), num(a["wv"]), widths=WD), row(a["mname"].replace("T", "Tháng ") + "*", num(a["mvis"]), num(a["mv"]), widths=WD)]
        if hp: rows_t.append(row(a["pname"].replace("T", "Tháng "), num(a["pvis"]), num(a["pv"]), widths=WD))
        out.append(table(rows_t))
        out.append("<i>* tính từ đầu tháng đến hôm nay.</i>")
        if a.get("svis"):
            ch = (a["mvis"] - a["svis"]) / a["svis"] * 100
            out.append(f"<i>So với cùng kỳ tháng trước (1–{a['sday']}/{a['pname'][1:]}: {num(a['svis'])} lượt): {'+' if ch >= 0 else ''}{ch:.0f}%.</i>")
        note = " <i>(7 ngày qua)</i>" if a["week_only"] else ""
        for title, key in [("Trang xem nhiều", "pages"), ("Quốc gia", "ctry"), ("Thiết bị", "dev"), ("Đến từ", "ref")]:
            if a[key]:
                out.append(f"<b>{title}</b>{note}")
                out.append(table([row(n, num(v), widths=[6]) for n, v in a[key]]))
        out.append("<i>Lượt truy cập ≈ số người (Cloudflare không dùng cookie).</i>")
        if not a["wvis"]: warn.append("Chưa có số liệu truy cập – kiểm tra Web Analytics đã bật chưa.")

    # ---- dữ liệu
    R = now_d["regs"]; c = collections.Counter(r["st"] for r in R)
    out.append(sec("📚", "Dữ liệu trên web"))
    rows = [row("Văn bản", num(len(R)), widths=[6])] + [row("  · " + v.capitalize(), num(c[k]), widths=[6]) for k, v in ST.items() if c[k]]
    rows += [row("Mục tra cứu", num(len(now_d["entries"])), widths=[6]), row("Sách & dụng cụ", num(len(now_d["aff"])), widths=[6]),
             row("Câu hỏi gợi ý AI", num(len(now_d.get("faq", []))), widths=[6])]
    out.append(table(rows))

    # ---- thay đổi trong ngày
    oR = {r["id"]: r for r in old_d.get("regs", [])}
    new_r = [r for r in R if r["id"] not in oR]
    chg_r = [(oR[r["id"]], r) for r in R if r["id"] in oR and oR[r["id"]].get("st") != r.get("st")]
    oE = {e["id"] for e in old_d.get("entries", [])}
    new_e = [e for e in now_d["entries"] if e["id"] not in oE]
    oA = {x.get("link") for x in old_d.get("aff", [])}
    new_a = [x for x in now_d["aff"] if x.get("link") not in oA]
    gone_a = [x for x in now_d["aff"] if x.get("vang") and not any(o.get("link") == x.get("link") and o.get("vang") for o in old_d.get("aff", []))]
    commits = [l for l in git("log", f"--since={START.isoformat()}", "--format=%s", "HEAD").split("\n") if l]
    out.append(sec("🆕", "Hôm nay"))
    groups = [("Văn bản mới", new_r, lambda r: f"<b>{h(r['c'])}</b> – {h(cut(r['n'], 70))} <i>({h(ST.get(r['st'], r['st']))})</i>"),
              ("Đổi trạng thái", chg_r, lambda p: f"<b>{h(p[1]['c'])}</b>: {h(ST.get(p[0].get('st'), '?'))} → {h(ST.get(p[1]['st'], '?'))}"),
              ("Mục / bài mới", new_e, lambda e: h(cut(e.get("t"), 80))),
              ("Sản phẩm mới", new_a, lambda x: f"{h(cut(x.get('ten'), 60))} <i>({h(x.get('loai', ''))})</i>"),
              ("Hết trong gian hàng", gone_a, lambda x: h(cut(x.get("ten"), 60)))]
    rows = [row(t, num(len(L)), widths=[6]) for t, L, _ in groups if L]
    if rows:
        out.append(table(rows + [row("Lần cập nhật kho", num(len(commits)), widths=[6])]))
        out.append("\x00LISTS\x00")                       # chỗ đặt các danh sách chi tiết (dựng sau để vừa giới hạn độ dài)
    else:
        out.append(f"<i>Không có thay đổi dữ liệu ({len(commits)} lần cập nhật kho).</i>")
    if gone_a: warn.append(f"{len(gone_a)} sản phẩm không còn trong gian hàng – robot không tự gỡ, nhắn Claude nếu muốn gỡ.")

    # ---- chờ duyệt
    out.append(sec("⏳", "Chờ bạn duyệt"))
    try:
        prs = gh("/pulls?state=open&per_page=30")
        out.append("\n".join(f"• <a href=\"{h(p['html_url'])}\">{h(cut(p['title'], 70))}</a>" for p in prs[:6]) if prs else "<i>Không có đề xuất nào.</i>")
    except Exception as e:
        out.append(f"<i>Không đọc được ({h(cut(e, 60))})</i>")

    # ---- robot
    out.append(sec("🤖", "Robot hôm nay"))
    try:
        since = START.astimezone(dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
        runs = gh(f"/actions/runs?created=%3E%3D{since}&per_page=100").get("workflow_runs", [])
        by = collections.defaultdict(collections.Counter)
        for r in runs:
            name = WF.get(os.path.basename(r.get("path", "")))
            if not name: continue
            by[name]["lần"] += 1
            by[name]["lịch"] += r.get("event") == "schedule" or r.get("created_at", "")[14:16] in GIO_BOT.get(os.path.basename(r.get("path", "")), ())
            by[name]["lỗi"] += r.get("conclusion") == "failure"
        if by:
            rows = [row("", "Lần", "Lịch", "Lỗi", widths=[5, 5, 5])]
            rows += [row(n, k["lần"], k["lịch"], k["lỗi"] or "–", widths=[5, 5, 5]) for n, k in sorted(by.items())]
            out.append(table(rows))
            if not any(k["lịch"] for k in by.values()): warn.append("Chưa robot nào tự chạy theo lịch hôm nay – nhắn Claude kiểm tra.")
            bad = [n for n, k in by.items() if k["lỗi"]]
            if bad: warn.append("Có lần chạy lỗi: " + ", ".join(bad) + ".")
        else:
            out.append("<i>Hôm nay không có robot nào chạy.</i>")
    except Exception as e:
        out.append(f"<i>Không đọc được ({h(cut(e, 60))})</i>")

    # ---- gian hàng Shopee: robot vẫn "chạy xong" khi bị chặn, nên phải nói rõ tình trạng thật
    try:
        loi_tu = json.load(open(os.path.join(ROOT, "scripts", "shop_trang_thai.json"), encoding="utf-8")).get("loi_tu")
        if loi_tu: warn.append(f"Shopee chưa cho robot đọc gian hàng từ {loi_tu}: sản phẩm mới chưa tự lên web (sản phẩm cũ vẫn hiện).")
    except (OSError, ValueError):
        pass

    # ---- cần chú ý
    if warn:
        out.append(sec("⚠️", "Cần chú ý"))
        out.append("\n".join("• " + h(w) for w in warn))
    out.append(f"\n🔗 <a href=\"{SITE}\">niuphotdietnom.pages.dev</a>")
    skel = "\n".join(x for x in out if x != "")
    plain_len = lambda s: len(html_mod.unescape(re.sub(r"<[^>]+>", "", s)))   # Telegram đếm chữ hiển thị, không đếm thẻ
    for lim in (12, 8, 5, 3, 0):                        # giới hạn Telegram 4096 ký tự: rút ngắn danh sách cho vừa
        LIMIT[0] = lim
        lists = "\n".join(q for q in (quote_list(t_, L, fmt) for t_, L, fmt in groups) if q)
        txt = skel.replace("\x00LISTS\x00", lists)
        if plain_len(txt) <= 3900: break
    open(os.path.join(ROOT, "report_tg.html"), "w", encoding="utf-8").write(txt)
    plain = html_mod.unescape(re.sub(r"<[^>]+>", "", txt))
    open(os.path.join(ROOT, "report_tg.txt"), "w", encoding="utf-8").write(plain[:4000])
    print(plain)


if __name__ == "__main__":
    main()
