# Niu Phớt Diệt Nôm – Hệ thống tự cập nhật văn bản (bản miễn phí)

Toàn bộ hệ thống chạy trên gói miễn phí của GitHub, Cloudflare Pages và Telegram. Không cần khóa API trả phí.

## Cách hoạt động

1. **05:53 sáng mỗi ngày**, GitHub Actions chạy `scripts/scan.py`. Robot đọc các nguồn sau:
   - RSS "Giới thiệu văn bản mới" của Bộ Xây dựng;
   - trang Văn bản và trang Văn bản QPPL của Bộ Xây dựng;
   - trang Bộ Xây dựng trên Cơ sở dữ liệu quốc gia về văn bản pháp luật (vbpl.vn).

   Nguồn khai báo trong biến `SOURCES` ở đầu file, thêm hoặc bớt được.
2. **Lọc theo từ khóa:**
   - **Giữ:** xây dựng, kiến trúc, quy hoạch, nhà ở, PCCC, vật liệu, cây xanh, QCVN, TCVN…
   - **Bỏ:** hàng hải, hàng không, đăng kiểm, công điện thời tiết, thi đua…
   - Robot chỉ lấy văn bản ban hành trong 10 ngày gần nhất và chưa có trong `site/data.json`.
3. **Tự phân loại:** robot tự gán loại văn bản, chủ đề, nhóm công trình, năm ban hành và ngày hiệu lực (nếu tìm thấy câu "có hiệu lực từ…"). Văn bản nào không rõ trạng thái thì để "Cần kiểm tra".
4. **Khi có văn bản mới:**
   - hệ thống mở một Pull Request (đề xuất chờ duyệt);
   - **Telegram** gửi tin nhắn cho bạn: danh sách văn bản, link nguồn và link duyệt.
5. **Admin duyệt:**
   - bấm link trong tin Telegram;
   - mở từng link nguồn để kiểm tra;
   - nếu cần sửa thì vào tab *Files changed*;
   - bấm **Merge** để đăng, hoặc **Close** để bỏ.
6. **Sau khi Merge**, workflow `deploy.yml` tự đăng thư mục `site/` lên Cloudflare Pages. Web niuphotdietnom.pages.dev cập nhật sau 1–2 phút.

Ngày nào không có văn bản mới thì không có tin nhắn. Nếu không truy cập được nguồn nào, robot vẫn gửi Telegram cảnh báo để bạn biết.

## Cài đặt một lần

### 1. Tạo kho GitHub
Tạo kho tên `niuphotditnem` (để Private cũng được), rồi đưa toàn bộ thư mục này lên.

### 2. Cho phép Actions tạo đề xuất
Vào *Settings → Actions → General → Workflow permissions*:
- chọn **Read and write permissions**;
- tích **Allow GitHub Actions to create and approve pull requests**;
- bấm Save.

### 3. Tạo bot Telegram (miễn phí, khoảng 3 phút)
1. Trong Telegram, tìm **@BotFather**, gửi lệnh `/newbot`, đặt tên bot (ví dụ *NiuPhotDitNem Bot*) và username kết thúc bằng `bot`.
2. BotFather trả về một **token** dạng `123456789:ABC...`. Đây là `TELEGRAM_BOT_TOKEN`.
3. Mở bot vừa tạo và bấm **Start**, gửi một tin bất kỳ, ví dụ "hi".
4. Trên trình duyệt, mở `https://api.telegram.org/bot<TOKEN>/getUpdates` (thay `<TOKEN>` bằng token của bạn). Tìm đoạn `"chat":{"id":123456789`. Con số đó là `TELEGRAM_CHAT_ID`.
   - Muốn gửi vào một nhóm: thêm bot vào nhóm, nhắn một tin trong nhóm, rồi xem lại `getUpdates`. ID của nhóm là số âm.

### 4. Tạo khóa Cloudflare (miễn phí)
- **Token:** vào Cloudflare *My Profile → API Tokens → Create Token → Create Custom Token*, chọn quyền **Account → Cloudflare Pages → Edit**. Đây là `CLOUDFLARE_API_TOKEN`.
- **Account ID:** lấy trong trang *Workers & Pages*. Đây là `CLOUDFLARE_ACCOUNT_ID`.

### 5. Thêm 4 khóa bí mật vào GitHub
Vào *Settings → Secrets and variables → Actions → New repository secret* và lần lượt thêm:
- `TELEGRAM_BOT_TOKEN`
- `TELEGRAM_CHAT_ID`
- `CLOUDFLARE_API_TOKEN`
- `CLOUDFLARE_ACCOUNT_ID`

### 6. Chạy thử
Vào tab *Actions → Quét văn bản mới hằng ngày (miễn phí) → Run workflow*. Mở lần chạy để xem log:
- dòng `SOURCES_OK=` cho biết đọc được bao nhiêu nguồn;
- dòng `LỖI NGUỒN` (nếu có) cho biết nguồn nào bị lỗi.

## Hạn mức miễn phí

- **GitHub Actions:** kho Public dùng không giới hạn phút; kho Private có 2.000 phút mỗi tháng, robot chỉ dùng khoảng 1 phút mỗi ngày.
- **Cloudflare Pages:** gói miễn phí đủ cho web tĩnh này.
- **Telegram Bot:** miễn phí.

## Giới hạn cần biết

- **Phân loại theo từ khóa, không dùng AI:** đôi khi gán sai chủ đề hoặc nhóm công trình, hoặc lọt văn bản không liên quan. Admin sửa khi duyệt. Văn bản muốn robot không đề xuất lại thì thêm số hiệu vào `scripts/bo_qua.txt`.
- **Nguồn có thể chặn truy cập:** các cổng nhà nước có thể chặn máy chủ GitHub (đặt ở nước ngoài) hoặc đổi giao diện. Khi đó log và Telegram sẽ báo "LỖI NGUỒN"; cần sửa `SOURCES` hoặc cách đọc trang.
- **Nguồn hiện mới tập trung vào Bộ Xây dựng:** văn bản của Chính phủ, Bộ Công an (PCCC) và Bộ KH&CN (TCVN) chưa có nguồn đọc tự động ổn định. Phần này đang do tác vụ định kỳ của Claude bù (xem dưới).

## Kết hợp với tác vụ hằng ngày của Claude (nằm trong gói Pro)

Tác vụ "Quét văn bản xây dựng mới hằng ngày" trong Claude chạy lúc 5:53 sáng:
- tìm rộng hơn, gồm văn bản Chính phủ, PCCC và TCVN;
- báo qua thông báo của app Claude, không qua Telegram;
- lưu báo cáo vào Project "NCKH - SV".

Hai lớp này bổ sung cho nhau: robot GitHub báo nhanh qua Telegram, còn Claude tìm rộng và thông minh hơn.

## Sửa web thủ công

Sửa file trong `site/`, rồi commit lên nhánh `main`. Web tự đăng lại, không cần kéo file zip.

## Trợ lý AI (khung chat góc phải màn hình)

- **Cách trả lời:** trợ lý tìm trong dữ liệu của cẩm nang (văn bản, mục tra cứu, quy trình) trước, rồi nhờ AI viết câu trả lời dựa trên đúng các tài liệu đó, kèm nút dẫn tới mục liên quan.
- **Bản trên Cloudflare dùng Workers AI** (file `functions/api/chat.js`), gói miễn phí 10.000 neurons mỗi ngày. Không cần khóa API: quyền dùng AI khai báo sẵn trong `wrangler.toml` (`[ai] binding = "AI"`).
- **Điều kiện để AI chạy:** web phải được đăng bằng GitHub Actions (`deploy.yml`). Cách kéo thả file zip trên trang Cloudflare không chạy được thư mục `functions/`, nên khi đó trợ lý chỉ ở chế độ tra cứu (liệt kê các mục liên quan, không có AI viết câu trả lời).
- **Khi hết hạn mức miễn phí trong ngày:** trợ lý tự chuyển về chế độ tra cứu, sang ngày hôm sau lại chạy bình thường.
- **Đổi mô hình AI:** đặt biến môi trường `AI_MODEL` trong phần cài đặt dự án Pages trên Cloudflare. Mặc định dùng `@cf/google/gemma-4-26b-a4b-it`, dự phòng `@cf/zai-org/glm-4.7-flash`.
