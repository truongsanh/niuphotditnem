# Niu phớt Dịt Nem – ghi chú làm việc cho Claude

Cẩm nang tra cứu dữ liệu Kiến trúc (đề tài NCKH, Khoa Kiến trúc, ĐH Duy Tân). Chủ dự án làm việc với Claude bằng tiếng Việt; trả lời ngắn gọn, dễ hiểu, không dùng thuật ngữ khi không cần.

## Hai bản web
- **Bản public (cho mọi người):** https://niuphotditnem.pages.dev – Cloudflare Pages, tự đăng lại khi nhánh `main` thay đổi trong `site/`, `functions/` hoặc `wrangler.toml` (`.github/workflows/deploy.yml`, mất 1–2 phút). Kiểm tra bản đang chạy: `curl https://niuphotditnem.pages.dev/version.txt` phải ra mã commit mới nhất của `main`.
- **Bản nội bộ trên Claude (chỉ chủ dự án dùng để làm việc với Claude):** https://claude.ai/artifact/HCXsnrMbZbEjLwgG2LZR4m – không chia sẻ công khai. Cập nhật bằng Artifact tool, `url` như trên, `file_path` = `site/index.html`, `files` = `{"data.json": "site/data.json"}` (thêm ảnh trong `site/img/` nếu đổi). Bỏ qua `capabilities` khi đăng lại để giữ nguyên quyền đã khai báo (db pending/approved, sample, user, downloads).

## Quyền
- Chủ dự án đã cho toàn quyền: sửa, commit và **đẩy thẳng lên `main`** để web public cập nhật, rồi cập nhật luôn bản Claude cho khớp.
- Sau khi đẩy lên `main`: kiểm tra lần chạy "Đăng web lên Cloudflare Pages" thành công và `version.txt` khớp commit.

## Cấu trúc
- `site/index.html` – toàn bộ giao diện + JS (một tệp). `site/data.json` – dữ liệu: `groups`, `entries`, `regs` (văn bản pháp luật), `steps`, `aff` (link Shopee), `faq`, `about`.
- Mã dùng chung cho cả hai bản: tính năng chỉ có trên Claude đi qua `claude.use(...)`; tính năng chỉ có trên Cloudflare đi qua `/api/*` (`functions/api/chat.js` – Workers AI, `functions/api/shop.js`). Luôn để trang chạy được khi thiếu một trong hai.
- `scripts/scan.py` – robot quét văn bản Bộ Xây dựng 05:53 hằng ngày (GitHub Actions), mở PR chờ duyệt + báo Telegram. `scripts/bo_qua.txt` – số hiệu không đề xuất lại.
- `scripts/contrib_sync.py`, `tools/duyet_bai_apps_script.gs` – bài đóng góp qua Google Form/Sheet, đăng bài có Duyệt=Có.
- `.github/workflows/claude-scan-telegram.yml` – báo Telegram khi tác vụ Claude 5:53 sáng mở PR từ nhánh `claude/quet-*`.
- `scripts/shop_sync.py` – đồng bộ gian hàng Shopee.
- Hướng dẫn cài đặt cho người: `HUONG_DAN.md`.

## Chạy thử
`cd site && python3 -m http.server 8080` rồi mở http://localhost:8080 (`/api/*` sẽ 404 – bình thường khi chạy cục bộ).

## Môi trường Claude Code
Dùng môi trường **niuphotditnem** (mở mạng tới pages.dev và các trang văn bản nhà nước). `vbpl.vn`, `thuvienphapluat.vn` chặn máy chủ nước ngoài (403), `moc.gov.vn` lỗi chứng chỉ – dùng tìm kiếm web thay thế.
