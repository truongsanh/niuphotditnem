# -*- coding: utf-8 -*-
"""Tóm tắt cuối ngày (17h00) gửi Telegram: tình trạng web, dữ liệu, thay đổi trong ngày, việc chờ duyệt, robot.
So sánh site/data.json đầu ngày (giờ Việt Nam) với hiện tại. Ghi tin vào report_tg.txt.
Cần lịch sử git đầy đủ (actions/checkout với fetch-depth: 0). GITHUB_TOKEN + GITHUB_REPOSITORY để đọc PR và robot."""
import collections, datetime as dt, json, os, subprocess, urllib.parse, urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
VN = dt.timezone(dt.timedelta(hours=7))
NOW = dt.datetime.now(VN)
START = NOW.replace(hour=0, minute=0, second=0, microsecond=0)
SITE = "https://niuphotditnem.pages.dev"
REPO = os.environ.get("GITHUB_REPOSITORY", "truongsanh/niuphotditnem")
TOKEN = os.environ.get("GITHUB_TOKEN", "")
ST = {"hl": "đang hiệu lực", "sap": "sắp hiệu lực", "thay": "sắp bị thay", "kt": "cần kiểm tra", "dt": "dự thảo", "hh": "hết hiệu lực"}
WF = {"deploy.yml": "Đăng web", "shop-sync.yml": "Robot Shopee", "contrib-sync.yml": "Robot duyệt bài đóng góp",
      "daily-scan.yml": "Robot quét văn bản", "claude-scan-telegram.yml": "Báo văn bản của Claude"}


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
        "Accept": "application/vnd.github+json", "User-Agent": "niuphotditnem-report", **({"Authorization": "Bearer " + TOKEN} if TOKEN else {})})
    with urllib.request.urlopen(req, timeout=30) as r:
        return json.loads(r.read().decode())


def get(url):
    with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "niuphotditnem-report"}), timeout=20) as r:
        return r.status, r.read().decode("utf-8", "replace")


CF_TOKEN = (os.environ.get("CF_ANALYTICS_TOKEN") or os.environ.get("CF_TOKEN") or "").strip()
import re as _re
_acc = "".join((os.environ.get("CF_ACCOUNT") or "").split())
# giống deploy.yml: secret Account ID từng bị dán sai -> chỉ dùng khi đúng dạng 32 ký tự hex, nếu không dùng ID của tài khoản
CF_ACC_LIST = [a for a in dict.fromkeys([_acc if _re.fullmatch(r"[0-9a-f]{32}", _acc) else "", "17857943c1eb6bf8a77b8e42ac9f5fea"]) if a]
HOST = "niuphotditnem.pages.dev"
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
    """Số liệu Cloudflare Web Analytics hôm nay (từ 0h giờ VN) và 7 ngày qua."""
    if not CF_TOKEN:
        return ["📈 Truy cập: chưa có khóa Cloudflare để đọc số liệu."]
    out = []
    try:
        f = lambda s: {"AND": [{"datetime_geq": s.astimezone(dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")},
                               {"datetime_leq": NOW.astimezone(dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")},
                               {"requestHost": HOST}, {"bot": 0}]}
        d = cf_gql(Q, {"acc": CF_ACC_LIST[0], "f": f(START)})
        w = cf_gql(Q, {"acc": CF_ACC_LIST[0], "f": f(START - dt.timedelta(days=6))})
        tv = lambda a: ((a["tot"] or [{}])[0].get("count", 0), (a["tot"] or [{}])[0].get("sum", {}).get("visits", 0))
        dv, dvis = tv(d); wv, wvis = tv(w)
        out.append(f"📈 Truy cập hôm nay: {dvis} lượt truy cập (≈ số người) · {dv} lượt xem trang")
        out.append(f"   7 ngày qua: {wvis} lượt truy cập · {wv} lượt xem trang")
        src = d if dvis else w
        lab = "" if dvis else " (7 ngày, vì hôm nay chưa có)"
        if src["pages"]:
            out.append("   Trang xem nhiều" + lab + ": " + " · ".join(f"{page_name(x['dimensions']['requestPath'])} {x['count']}" for x in src["pages"][:5]))
        if src["ctry"]:
            out.append("   Quốc gia" + lab + ": " + " · ".join(f"{CTRY.get(x['dimensions']['countryName'], x['dimensions']['countryName'] or '?')} {x['sum']['visits']}" for x in src["ctry"]))
        if src["dev"]:
            out.append("   Thiết bị" + lab + ": " + " · ".join(f"{DEV.get(x['dimensions']['deviceType'], x['dimensions']['deviceType'] or '?')} {x['sum']['visits']}" for x in src["dev"]))
        refs = [x for x in src["ref"] if x["dimensions"]["refererHost"] and x["dimensions"]["refererHost"] != HOST]
        if refs:
            out.append("   Đến từ" + lab + ": " + " · ".join(f"{x['dimensions']['refererHost']} {x['sum']['visits']}" for x in refs))
        if not wvis:
            out.append("   (Chưa có số liệu: kiểm tra Web Analytics đã bật trong Cloudflare chưa.)")
    except Exception as e:
        msg = str(e)
        low = msg.lower()
        hint = " – khóa Cloudflare cần thêm quyền Account Analytics: Read" if (getattr(e, "code", 0) in (401, 403) or "authoriz" in low or "permission" in low or "authentication" in low) else ""
        out.append(f"📈 Truy cập: không đọc được số liệu Cloudflare ({cut(msg, 120)}){hint}")
        out.append("   Chẩn đoán: " + cf_diag())
    return out


def cut(s, n=70):
    s = " ".join(str(s or "").split())
    return s if len(s) <= n else s[:n - 1].rstrip() + "…"


def lst(title, items, fmt, limit=8):
    if not items: return []
    out = [f"• {title} ({len(items)}):"] + ["   – " + fmt(x) for x in items[:limit]]
    if len(items) > limit: out.append(f"   … và {len(items) - limit} mục khác")
    return out


def main():
    head = git("rev-parse", "HEAD")
    web_head = git("log", "-1", "--format=%H", "--", "site", "functions", "wrangler.toml") or head   # lần đổi gần nhất của chính web
    base = git("rev-list", "-1", "--before=" + START.isoformat(), "HEAD") or git("rev-list", "--max-parents=0", "HEAD").split("\n")[0]
    now_d, old_d = data_at("HEAD"), data_at(base) or {}
    m = [f"📊 Tóm tắt cuối ngày – Niu phớt Dịt Nem – {NOW:%d/%m/%Y}", ""]

    # 1) web có đang chạy đúng bản mới nhất không
    try:
        code, html = get(SITE + "/")
        _, ver = get(SITE + "/version.txt?t=" + str(int(NOW.timestamp())))
        ok = code == 200 and "Niu phớt Dịt Nem" in html
        m.append("🌐 Web: " + ("đang chạy bình thường" if ok else f"⚠️ trả về mã {code}") +
                 (", đúng bản mới nhất ✅" if up_to_date(ver.strip(), web_head) else f" – ⚠️ chưa phải bản mới nhất (web {ver.strip()[:7]}, kho {web_head[:7]})"))
    except Exception as e:
        m.append(f"🌐 Web: ⚠️ không mở được ({cut(e, 80)})")

    # 2) tổng quan dữ liệu
    R = now_d["regs"]; c = collections.Counter(r["st"] for r in R)
    m.append(f"📚 Dữ liệu: {len(R)} văn bản · {len(now_d['entries'])} mục tra cứu · {len(now_d['aff'])} sản phẩm · {len(now_d.get('faq', []))} câu hỏi gợi ý")
    m.append("   Văn bản: " + " · ".join(f"{c[k]} {v}" for k, v in ST.items() if c[k]))
    m += analytics()
    m.append("")

    # 3) thay đổi trong ngày
    oR = {r["id"]: r for r in old_d.get("regs", [])}
    new_r = [r for r in R if r["id"] not in oR]
    chg_r = [(oR[r["id"]], r) for r in R if r["id"] in oR and oR[r["id"]].get("st") != r.get("st")]
    oE = {e["id"] for e in old_d.get("entries", [])}
    new_e = [e for e in now_d["entries"] if e["id"] not in oE]
    oA = {a.get("link") for a in old_d.get("aff", [])}
    new_a = [a for a in now_d["aff"] if a.get("link") not in oA]
    gone_a = [a for a in now_d["aff"] if a.get("vang") and not any(o.get("link") == a.get("link") and o.get("vang") for o in old_d.get("aff", []))]
    commits = [l for l in git("log", f"--since={START.isoformat()}", "--format=%s", "HEAD").split("\n") if l]
    day = []
    day += lst("Văn bản mới", new_r, lambda r: f"{r['c']} – {cut(r['n'], 60)} ({ST.get(r['st'], r['st'])})")
    day += lst("Văn bản đổi trạng thái", chg_r, lambda p: f"{p[1]['c']}: {ST.get(p[0].get('st'), '?')} → {ST.get(p[1]['st'], '?')}")
    day += lst("Mục tra cứu / bài đóng góp mới", new_e, lambda e: cut(e.get("t"), 70))
    day += lst("Sản phẩm mới trong Sách & dụng cụ", new_a, lambda a: f"[{a.get('loai', '')}] {cut(a.get('ten'), 60)}")
    day += lst("Sản phẩm không còn trong gian hàng (chưa gỡ khỏi web)", gone_a, lambda a: cut(a.get("ten"), 60))
    m.append(f"🆕 Hôm nay ({len(commits)} lần cập nhật kho):")
    m += day or ["• Không có thay đổi dữ liệu."]
    m.append("")

    # 4) việc chờ duyệt + 5) robot trong ngày
    try:
        prs = [p for p in gh("/pulls?state=open&per_page=30")]
        if prs:
            m.append(f"⏳ Chờ bạn duyệt ({len(prs)} Pull Request):")
            m += [f"   – {cut(p['title'], 70)}\n     {p['html_url']}" for p in prs[:6]]
        else:
            m.append("⏳ Không có đề xuất nào chờ duyệt.")
    except Exception as e:
        m.append(f"⏳ Không đọc được danh sách chờ duyệt ({cut(e, 60)})")
    try:
        since = START.astimezone(dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
        runs = gh(f"/actions/runs?created=%3E%3D{since}&per_page=100").get("workflow_runs", [])
        by = collections.defaultdict(lambda: collections.Counter())
        for r in runs:
            name = WF.get(os.path.basename(r.get("path", "")), r.get("name"))
            if name == "Tóm tắt cuối ngày": continue
            by[name]["lịch" if r.get("event") == "schedule" else "tay/khác"] += 1
            by[name]["lỗi" if r.get("conclusion") == "failure" else ("ok" if r.get("conclusion") == "success" else "khác")] += 1
        if by:
            m.append("🤖 Robot hôm nay:")
            for name, k in sorted(by.items(), key=lambda x: x[0] or ""):
                tot = k["lịch"] + k["tay/khác"]
                m.append(f"   – {name}: {tot} lần ({k['lịch']} tự chạy theo lịch)" + (f" · ❌ {k['lỗi']} lỗi" if k["lỗi"] else " · ✅"))
            if not any(k["lịch"] for k in by.values()):
                m.append("   ⚠️ Chưa robot nào tự chạy theo lịch hôm nay – nhắn Claude kiểm tra.")
        else:
            m.append("🤖 Hôm nay không có robot nào chạy.")
    except Exception as e:
        m.append(f"🤖 Không đọc được lịch sử robot ({cut(e, 60)})")
    m += ["", SITE]
    txt = "\n".join(m)
    if len(txt) > 4000: txt = txt[:3990] + "\n…"
    open(os.path.join(ROOT, "report_tg.txt"), "w", encoding="utf-8").write(txt)
    print(txt)


if __name__ == "__main__":
    main()
