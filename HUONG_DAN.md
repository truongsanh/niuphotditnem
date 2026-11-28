# Niu phớt Dịt Nem – Hệ thống tự cập nhật văn bản

## Cách hoạt động

1. **05:53 sáng mỗi ngày**, GitHub Actions chạy `scripts/scan.py`. Script nhờ Claude (có công cụ tìm kiếm web, chỉ trong các trang chính thức như moc.gov.vn, vbpl.vn, chinhphu.vn, tieuchuan.vsqi.gov.vn…) tìm văn bản mới về xây dựng, kiến trúc, quy hoạch, PCCC, nhà ở, cảnh quan, nội thất.
2. Script so với `site/data.json`, chỉ giữ văn bản chưa có hoặc vừa đổi trạng thái. Văn bản cũ bị thay thế được tự chuyển sang "Hết hiệu lực" hoặc "Sắp bị thay thế".
3. Nếu có thay đổi, hệ thống mở một **Pull Request** (một đề xuất chờ duyệt). GitHub gửi thông báo qua email và app điện thoại. Nếu đã cài thì có thêm tin Telegram.
4. **Admin duyệt:**
   - mở Pull Request;
   - xem bảng văn bản và link nguồn;
   - nếu cần sửa thì vào tab *Files changed*;
   - bấm **Merge** để đăng, hoặc **Close** để bỏ.
5. Khi Merge, workflow `deploy.yml` tự đăng thư mục `site/` lên Cloudflare Pages (dự án `niuphotditnem`). Web cập nhật sau 1–2 phút. Không cần kéo file zip nữa.

Ngày nào không có văn bản mới thì không có đề xuất và không có thông báo.

## Cài đặt một lần

1. **Tạo kho GitHub.** Tạo kho trống tên `niuphotditnem` (để Private cũng được), rồi đưa toàn bộ thư mục này lên.
2. **Cho phép Actions tạo đề xuất.** Vào *Settings → Actions → General → Workflow permissions*:
   - chọn **Read and write permissions**;
   - tích **Allow GitHub Actions to create and approve pull requests**.
3. **Thêm khóa bí mật.** Vào *Settings → Secrets and variables → Actions → New repository secret* và thêm:
   - `ANTHROPIC_API_KEY`: tạo tại console.anthropic.com (*API Keys*) và nạp credit.
   - `CLOUDFLARE_API_TOKEN`: vào Cloudflare *My Profile → API Tokens → Create Token*, chọn quyền **Account → Cloudflare Pages → Edit**.
   - `CLOUDFLARE_ACCOUNT_ID`: Account ID hiển thị trong trang *Workers & Pages* của Cloudflare.
   - (Tùy chọn) `TELEGRAM_BOT_TOKEN` và `TELEGRAM_CHAT_ID`, nếu muốn nhận tin qua Telegram.
4. **Bật thông báo.** Bấm **Watch → All Activity** ở kho, và cài app GitHub trên điện thoại để nhận thông báo đề xuất mới.
5. **Chạy thử.** Vào tab *Actions → Quét văn bản mới hằng ngày → Run workflow*.

## Chi phí ước tính

- **Tìm kiếm web:** khoảng 12 lượt tìm mỗi ngày, giá 10 USD / 1.000 lượt.
- **Token xử lý:** tính thêm theo lượng dùng.
- **Tổng ước tính:** vài USD đến khoảng 10 USD mỗi tháng. Đây là ước tính, chi phí thực tùy lượng văn bản.
- **GitHub Actions và Cloudflare Pages:** dùng gói miễn phí.

## Tùy chỉnh

- **Mô hình AI:** biến `CLAUDE_MODEL`, mặc định `claude-sonnet-5-5`.
- **Số ngày quét lùi:** biến `SCAN_DAYS`, mặc định 3.
- **Chạy thử không tốn phí:** đặt biến `SCAN_INPUT=file.json` với một danh sách văn bản mẫu.
- **Sửa web thủ công:** sửa file trong `site/`, rồi commit lên nhánh `main`. Web sẽ tự đăng lại.

## Lưu ý

Robot chỉ đề xuất. Mỗi văn bản mới được ghi chú *"Tự động phát hiện…, admin đã duyệt"* và có link nguồn. Admin vẫn cần mở link kiểm tra trước khi Merge, vì AI có thể đọc nhầm số hiệu hoặc ngày hiệu lực.
