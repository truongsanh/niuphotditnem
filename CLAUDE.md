# Niu Phớt Diệt Nôm – ghi chú làm việc cho Claude

Niu Phớt Diệt Nôm – Cẩm nang tra cứu dữ liệu Kiến trúc Việt Nam (Công ty Noron Group phát triển; nền tảng ứng dụng của luận văn thạc sĩ Kiến trúc của chủ dự án – mô hình 11 hạng mục cấp 1). Chủ dự án làm việc với Claude bằng tiếng Việt; trả lời ngắn gọn, dễ hiểu, không dùng thuật ngữ khi không cần. Trên web chỉ ghi Noron Group + thông tin người sáng lập (KHÔNG ghi Duy Tân, NCKH).

## Hai bản web
- **Bản public (cho mọi người):** https://niuphotditnem.pages.dev – Cloudflare Pages, tự đăng lại khi nhánh `main` thay đổi trong `site/`, `functions/` hoặc `wrangler.toml` (`.github/workflows/deploy.yml`, mất 1–2 phút). Kiểm tra bản đang chạy: `curl https://niuphotditnem.pages.dev/version.txt` phải ra mã commit mới nhất của `main`.
- **Bản nội bộ trên Claude (chỉ chủ dự án dùng để làm việc với Claude):** https://claude.ai/artifact/HCXsnrMbZbEjLwgG2LZR4m – không chia sẻ công khai. Cập nhật bằng Artifact tool, `url` như trên, `file_path` = `site/index.html`, `files` = `{"app.css": "site/app.css", "app.js": "site/app.js", "data.json": "site/data.json"}` (thêm ảnh trong `site/img/` nếu đổi; không gửi `_headers`). Bỏ qua `capabilities` khi đăng lại để giữ nguyên quyền đã khai báo (db pending/approved, sample, user, downloads).

## Quyền
- Chủ dự án đã cho toàn quyền: sửa, commit và **đẩy thẳng lên `main`** để web public cập nhật, rồi cập nhật luôn bản Claude cho khớp.
- Trước khi đẩy: `python3 scripts/check_data.py` phải ra "ĐẠT" (deploy và các robot cũng tự chạy bước này, lỗi thì không đăng).
- Sau khi đẩy lên `main`: kiểm tra lần chạy "Đăng web lên Cloudflare Pages" thành công và `version.txt` khớp commit.

## Cấu trúc
- `site/index.html` – khung trang; giao diện ở `site/app.css`, mã ở `site/app.js` (`__BUILD__` được thay bằng mã commit lúc đăng web). `site/data.json` – dữ liệu: `groups`, `entries`, `regs` (văn bản pháp luật), `steps`, `aff` (link Shopee), `faq`, `about`.
- Mã dùng chung cho cả hai bản: tính năng chỉ có trên Claude đi qua `claude.use(...)`; tính năng chỉ có trên Cloudflare đi qua `/api/*` (`functions/api/chat.js` – Workers AI, `functions/api/shop.js`). Luôn để trang chạy được khi thiếu một trong hai.
- `scripts/scan.py` – robot quét văn bản Bộ Xây dựng 05:53 hằng ngày (GitHub Actions), mở PR chờ duyệt + báo Telegram. `scripts/bo_qua.txt` – số hiệu không đề xuất lại.
- `scripts/contrib_sync.py`, `tools/duyet_bai_apps_script.gs` – bài đóng góp qua Google Form/Sheet, đăng bài có Duyệt=Có.
- `.github/workflows/claude-scan-telegram.yml` – báo Telegram khi tác vụ Claude 5:53 sáng mở PR từ nhánh `claude/quet-*`. Tác vụ Claude 5:53 = scheduled task `trig_01G3PhvUQmCu7R5cRr9uEBX9`, chạy trong phiên cố định `session_01JWjhSm8uhvYMp3jms8JwJA` (có sẵn repo, đẩy được nhánh). Tác vụ cũ `trig_0154r9erHYZxyvDtYgdpDAts` đã tắt vì phiên mới mỗi lần không có quyền push (403).
- `scripts/shop_sync.py` – đồng bộ gian hàng Shopee (chạy tay có ô "Gửi tin thử" Telegram).
- `scripts/daily_report.py` + `.github/workflows/daily-report.yml` – tóm tắt cuối ngày gửi Telegram 17h00 (web, dữ liệu, truy cập Cloudflare Web Analytics, thay đổi trong ngày, PR chờ duyệt, robot). Số liệu truy cập cần secret CLOUDFLARE_ANALYTICS_TOKEN (Account Analytics: Read) hoặc thêm quyền đó cho CLOUDFLARE_API_TOKEN.
- `scripts/build_static.py` – sinh trang tĩnh cho Google lúc đăng web (/nhom/<id>/, /van-ban/<slug>/, /van-ban/, /quy-trinh/, sitemap.xml, robots.txt). Không commit các tệp sinh ra. Chỉ văn bản "dùng được" (isCore) có trang riêng.
- Bộ lọc văn bản (tab Văn bản): Phạm vi (Toàn quốc / tỉnh – trường `tinh` trong regs, văn bản địa phương bắt buộc có) · Loại văn bản (nhóm Pháp luật / Quy chuẩn / Tiêu chuẩn) · Lĩnh vực chuyên môn (14 mã trong `var CD` app.js – KHÔNG dùng mã loại công trình như nha-o, giao-duc… vì đã có Nhóm công trình) · Nhóm công trình · Trạng thái · Năm. Văn bản địa phương: c = "Quyết định xx/yyyy/QĐ-UBND (Tỉnh)", cq = "UBND tỉnh/TP …", loai = "qd".
- Mục tra cứu không gắn nhãn "AI tổng hợp" (chủ dự án yêu cầu bỏ); chỉ hiện nhãn xanh khi có `rv`.
- Kho tham khảo: `isCore()` trong app.js (trùng `is_core()` trong build_static.py) – văn bản cũ chưa rà soát/hết hiệu lực ẩn khỏi danh sách mặc định; KHÔNG có nút hiện/ẩn kho (chủ dự án bỏ), chỉ một dòng "Đang hiện x/y văn bản có hiệu lực"; tìm kiếm hoặc lọc Trạng thái thì tự tìm trong toàn bộ.
- Nguyên lý thiết kế (k="ly"): mỗi nhóm có mục tổng quan `e-<nhóm>-0` + mục chuyên đề. Trường `x` = tóm tắt (luôn hiện); `d` = chi tiết, bấm "Xem chi tiết nguyên lý" mới mở (dòng `## ` là tiêu đề, `- ` gạch đầu dòng, `**đậm**` – fmtD() trong app.js, fmt_d() trong build_static.py); `rf` = id văn bản liên quan; `bk` = id giáo trình (k="gt") liên quan. Chỉ dẫn nguồn có thật, không bịa số liệu.
- Câu hỏi gợi ý Trợ lý AI (`faq`) là ma trận: `t` chủ đề (hàng) × `y` dạng (Nguyên lý / Quy chuẩn / Thủ tục / Tài liệu / Địa phương – cột); `r` = id tài liệu gắn sẵn (id mục, id văn bản, hoặc "s<n>" bước quy trình) – được đưa vào ngữ cảnh AI và hiện thành nút "Xem thêm" (mở mục/văn bản gốc/sách).
- **Mô hình 11 hạng mục cấp 1 (luận văn thạc sĩ của chủ dự án)**: `cats` trong data.json (the-loai, van-ban, sach, do-an, cong-nghe, vat-lieu, du-an, phong-cach, chuyen-gia, thu-vien, quy-hoach). Hạng mục 1 = 18 nhóm `groups` (chỉ hiện khi bấm vào hạng mục 1, #/cat/the-loai – KHÔNG hiện lưới 18 nhóm ở trang chủ, chủ dự án yêu cầu); 2 = tab Văn bản; 4 = tab Đồ án; còn lại là view `cat` (#/cat/<id>) hiển thị `res`. `res` = tài nguyên có siêu dữ liệu theo mục 3.4 luận văn: id, cat, t, rt (loại tài nguyên), au, y/era, loc, g[], mat, tech, x, d, kw[], src, url, rights, lv (kiểm chứng gần nhất), vs (cho = chờ đối chiếu / xt = đã xác thực / robot), rf[] (văn bản), bk[] (giáo trình), rel[] (tài nguyên liên quan). Chỉ dùng thông tin công khai có nguồn (Wikipedia, trang chính thức), không dùng ảnh có bản quyền, không bịa hồ sơ chuyên gia.
- Văn bản có `auto` (robot thu thập) / `vf` ("dd/mm/yyyy – người xác minh" = đã xác thực) → nhãn + bộ lọc "Nguồn & kiểm chứng" (vfKey trong app.js).
- **Công cụ nghiên cứu**: #/khao-sat (Phụ lục 1), #/thuc-nghiem (nhiệm vụ trong `tasks` của data.json, Phụ lục 3–4; khung nhiệm vụ tự ghi thời gian, lượt tìm, lượt xem, câu hỏi AI), chấm 0–3 dưới mỗi câu trả lời AI. Gửi về bot Cloudflare `POST https://niuphotditnem-bot.truongsanh1610.workers.dev/research` → Durable Object `ResearchStore` (SQLite, trong bot/worker.js; xuất bằng `/research/export?key=TG_SECRET`). Dự phòng: `functions/api/research.js` → kho KV `niuphotditnem-research` (binding RESEARCH, gắn bởi `scripts/cf_kv_bind.sh` trong 3 workflow đăng web; cần khóa Cloudflare có quyền Workers KV Storage: Edit). Không có KV thì lưu tạm localStorage (`rs_queue`) và tự gửi lại. Xuất CSV: workflow `research-export.yml` (nút Telegram "📥 Dữ liệu nghiên cứu").
- Mục tra cứu có trường `rv` (người đối chiếu, ví dụ "ThS. KTS. Nguyễn Văn A – 12/2026") thì hiện nhãn xanh "Đã đối chiếu".
- `site/_headers` – header bảo mật + bộ nhớ đệm của Cloudflare Pages.
- `scripts/check_data.py` – kiểm tra data.json (trạng thái, nhóm, link https, id trùng…); chủ đề hợp lệ lấy từ `var CD` trong index.html.
- `functions/api/chat.js` có giới hạn lượt hỏi theo IP (8/phút, 40/giờ, 120/ngày) và chỉ nhận yêu cầu từ chính trang web.
- Giao diện điện thoại (≤700px): thanh điều hướng cố định ở đáy (icon `NAVI`); 3 nút nổi một hàng ngay trên thanh: Ủng hộ + Gợi ý dụng cụ (tròn, chỉ biểu tượng) bên trái, Trợ lý AI bên phải; tự ẩn khi đang cuộn. Chủ dự án muốn GIỮ 2 nút nổi này (không chuyển xuống cuối trang).
- `bot/` – Cloudflare Worker `niuphotditnem-bot` (đăng bằng `.github/workflows/bot-deploy.yml`): (1) **đồng hồ hẹn giờ thay GitHub** – lịch `schedule:` của GitHub Actions KHÔNG chạy với repo này (đã kiểm chứng 29/11/2026), nên Worker gọi workflow_dispatch theo cron trong `bot/wrangler.toml` (Shopee phút 8/38, duyệt bài 23/53, quét văn bản 5:54, tóm tắt 17:01, kiểm tra link 8:17 thứ Hai); (2) **nút bấm Telegram** (📊 Báo cáo ngay, 🔗 Kiểm tra link, 🛍 Cập nhật Shopee, 📜 Quét văn bản) chỉ nhận lệnh từ TELEGRAM_CHAT_ID. Cần secret CLOUDFLARE_WORKERS_TOKEN + GH_DISPATCH_TOKEN. Thêm robot mới thì thêm cron vào wrangler.toml và jobsFor() trong worker.js.
- Hướng dẫn cài đặt cho người: `HUONG_DAN.md`.

## Chạy thử
`cd site && python3 -m http.server 8080` rồi mở http://localhost:8080 (`/api/*` sẽ 404 – bình thường khi chạy cục bộ).

## Môi trường Claude Code
Dùng môi trường **niuphotditnem** (mở mạng tới pages.dev và các trang văn bản nhà nước). `vbpl.vn`, `thuvienphapluat.vn` chặn máy chủ nước ngoài (403), `moc.gov.vn` lỗi chứng chỉ – dùng tìm kiếm web thay thế.
