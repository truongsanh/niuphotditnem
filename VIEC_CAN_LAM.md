# Việc cần làm – Niu Phớt Diệt Nôm

Lập ngày 02/12/2026. Nguyên tắc: **miễn phí là chính**, một người vận hành được, phục vụ sinh viên và kiến trúc sư Việt Nam.
Độ khó: ⭐ dễ … ⭐⭐⭐⭐⭐ rất khó. Đánh dấu `[x]` khi xong.

---

## Giai đoạn 1 – Ngay (1–2 tuần)

- [x] **10. Ứng dụng cài trên điện thoại, dùng được khi mất mạng** – ⭐ – miễn phí – nửa buổi – mô hình: Sonnet
  - Lý do: ở công trường, khi khảo sát hay mất sóng.
  - Cách làm: web cài được như ứng dụng (không qua kho ứng dụng); văn bản đã xem tự lưu để đọc khi mất mạng.
  - Giá trị: có biểu tượng trên màn hình chính, cảm giác như ứng dụng thật.
  - Tương lai: nền cho thông báo (mục 7); sau này có thể đưa lên kho ứng dụng.
  - ✅ Xong 02/12/2026: `site/manifest.webmanifest`, `site/sw.js` (lưu trang + data.json để dùng khi mất mạng), thẻ mời cài ở trang chủ (Android/máy tính: nút Cài đặt; iPhone: hướng dẫn Chia sẻ → Thêm vào MH chính).

- [~] ~~**1. Cửa vào "Tôi đang thiết kế gì?"**~~ – **KHÔNG LÀM** (chủ dự án quyết định 02/12/2026: làm thay đổi ý đồ tổ chức 11 danh mục) – ⭐⭐ – miễn phí – 1–2 buổi – mô hình: Sonnet
  - Lý do: người dùng mất nhiều bước mới gom đủ tài liệu cho một công trình.
  - Cách làm: chọn loại công trình + quy mô + tỉnh → ghép sẵn văn bản bắt buộc, nguyên lý, công trình mẫu, sách (dữ liệu đã có).
  - Giá trị: tiết kiệm thời gian rõ nhất.
  - Tương lai: nền cho "Đồ án của tôi" (mục 4); xuất PDF "căn cứ thiết kế" nộp kèm đồ án.

- [x] **8. Công cụ tính và mô phỏng trực quan** – ⭐⭐ – miễn phí – khoảng 1 buổi mỗi công cụ – mô hình: Sonnet
  - Lý do: sinh viên hay tính sai kích thước cơ bản.
  - Cách làm: máy tính cầu thang (có hình vẽ), ram dốc, bán kính quay xe, khoảng cách công trình, chiếu sáng tự nhiên – chạy trên trình duyệt.
  - Giá trị: dùng hằng ngày, dễ lan truyền trong lớp học.
  - Tương lai: "hộp đồ nghề kiến trúc sư", xuất hình vào bản vẽ.
  - ✅ Xong 02/12/2026 (đặt trong danh mục 5 – Công nghệ và giải pháp kỹ thuật, view `calc`, #/calc): cầu thang, ram dốc, bán kính quay xe, mật độ xây dựng & hệ số sử dụng đất, chiếu sáng tự nhiên. Còn có thể thêm: khoảng cách PCCC, thoát nạn, thang cuốn, bãi đỗ xe.

## Giai đoạn 2 – Tiếp theo (1–2 tháng)

- [ ] **5. Bản đồ kiến trúc và quy chế địa phương** – ⭐⭐ – miễn phí (OpenStreetMap, Wikidata) – mô hình: Sonnet
  - Lý do: dữ liệu công trình, di sản, văn bản theo tỉnh đang rải rác thành danh sách.
  - Cách làm: bấm tỉnh → quy chế kiến trúc, quy hoạch của tỉnh; bấm chấm → công trình, di sản + ảnh tự do Wikimedia; tọa độ lấy từ Wikidata.
  - Giá trị: dễ hiểu ngay, hợp khảo sát thực địa và học lịch sử kiến trúc, dễ được chia sẻ.
  - Tương lai: lớp quy hoạch, ranh giới di sản, "tour kiến trúc" đi bộ.

- [x] **7. Theo dõi và thông báo cá nhân** – ⭐⭐ – thông báo trình duyệt miễn phí, email có gói free giới hạn – mô hình: Sonnet
  - Lý do: robot phát hiện văn bản mới mỗi ngày nhưng mới chỉ báo cho chủ dự án.
  - Cách làm: người dùng bấm "Theo dõi" văn bản / nhóm công trình / tỉnh → nhận thông báo trình duyệt hoặc email tóm tắt mỗi tuần.
  - Giá trị: người dùng quay lại đều đặn.
  - Tương lai: kết nối **Zalo** – kênh phát triển người dùng mạnh nhất ở Việt Nam.
  - ✅ Xong 02/12/2026 (bản miễn phí, lưu trong trình duyệt, không cần đăng nhập): nút ☆ Theo dõi trên văn bản / nhóm công trình / tỉnh, chuông 🔔 "Có gì mới" ở đầu trang (đổi trạng thái, đổi ngày hiệu lực, văn bản mới), thông báo trình duyệt khi mở web. CHƯA làm: đồng bộ danh sách theo dõi theo tài khoản, email tóm tắt hằng tuần, Zalo.
  - ✅ Xong 04/12/2026: **thông báo đẩy khi đã đóng web** (Web Push miễn phí, bot Cloudflare gửi): văn bản mới, sự kiện mới + nhắc trước giờ, tin nhắn diễn đàn. Bước tiếp (tốn phí, để sau): đưa app lên Google Play (TWA, 25 USD một lần) và App Store (99 USD/năm).

- [ ] **6. Sơ đồ quan hệ văn bản và dòng thời gian hiệu lực** – ⭐⭐⭐ – miễn phí – mô hình: Sonnet
  - Lý do: câu hỏi hay gặp nhất là "văn bản này còn dùng được không, bị cái nào thay?"
  - Cách làm: thêm trường "thay thế cho" vào dữ liệu văn bản (robot gợi ý); vẽ sơ đồ thay thế/sửa đổi/hướng dẫn + thanh thời gian, tô màu văn bản sắp hết hiệu lực.
  - Giá trị: nhìn một lần là hiểu.
  - Tương lai: cảnh báo "đồ án của bạn đang dùng văn bản sắp hết hiệu lực".

## Giai đoạn 3 – Dài hạn (3–6 tháng)

- [ ] **3. AI trích đúng điều khoản (đọc toàn văn)** – ⭐⭐⭐ – miễn phí nếu nằm trong hạn mức Cloudflare (cần kiểm tra hạn mức trước) – mô hình: Opus lên kế hoạch, Sonnet làm
  - Lý do: AI hiện chỉ đọc phần tóm tắt nên hay phải nói "chưa có số chính thức".
  - Cách làm: đưa toàn văn QCVN, TCVN cốt lõi vào, cắt theo từng điều; khi hỏi, AI tìm đúng điều rồi trả lời kèm "Theo mục … QCVN …". vbpl.vn chặn máy chủ nước ngoài nên có thể phải tải tay văn bản cốt lõi.
  - Giá trị: độ tin cậy tăng hẳn.
  - Tương lai: so sánh hai phiên bản quy chuẩn ("bản 2022 khác bản 2021 ở đâu?").

- [ ] **4. "Đồ án của tôi" – không gian làm việc cá nhân** – ⭐⭐⭐ – miễn phí (kho dữ liệu của bot đang có) – mô hình: Opus lên kế hoạch, Sonnet làm
  - Lý do: biến người ghé thăm thành người dùng thường xuyên.
  - Cách làm: đăng nhập → tạo đồ án (loại công trình, khu đất, giai đoạn); lưu mục đã xem, checklist tiến độ, câu hỏi AI; AI trả lời theo bối cảnh đồ án.
  - Giá trị: web thành người đồng hành, là lý do để đăng nhập.
  - Tương lai: giảng viên được mời xem và góp ý → công cụ dạy học của khoa.

- [ ] **2. Bộ kiểm tra nhanh quy chuẩn** – ⭐⭐⭐⭐ – miễn phí về máy, tốn công soạn quy tắc (nên có giảng viên rà) – mô hình: Opus
  - Lý do: người dùng cần biết thiết kế của mình có đạt không, không chỉ luật nói gì.
  - Cách làm: nhập số tầng, diện tích, số người, chiều dài hành lang… → ✅ đạt / ⚠️ cần xem lại, kèm điều khoản gốc. Bắt đầu với 10–15 quy tắc hay gặp (thoát nạn, cầu thang, mật độ, khoảng lùi). Luôn ghi "công cụ tham khảo, không thay thẩm định".
  - Giá trị: khác biệt lớn nhất so với mọi web cùng lĩnh vực.
  - Tương lai: "máy soát hồ sơ", về lâu dài đọc được bản vẽ, mặt bằng.

- [ ] **9. Hỏi đáp cộng đồng có chuyên gia duyệt** – ⭐⭐⭐ – miễn phí về máy, tốn công kết nối con người – mô hình: Sonnet
  - Lý do: AI có thể sai; người dùng tin chuyên gia thật hơn.
  - Cách làm: AI soạn nháp câu hỏi hay → giảng viên/KTS kiểm tra → gắn nhãn xanh "Đã đối chiếu" → thành kho tri thức để AI dùng lại.
  - Giá trị: kho tri thức tự lớn lên; chuyên gia có chỗ thể hiện (gắn với danh mục Chuyên gia).
  - Tương lai: mạng lưới cố vấn, hợp tác chính thức với các khoa kiến trúc.
  - 🔶 Một phần 03/12/2026: đã có Diễn đàn (Hỏi – Đáp có duyệt + Sự kiện/Talk/Workshop). CHƯA: nhãn "Chuyên gia đã trả lời", AI soạn nháp, đưa câu trả lời đã duyệt vào kho tri thức của AI.

---

## Định hướng chung (luôn ghi nhớ)

- [~] ~~Đổi cửa vào chính của web từ "11 danh mục" sang "việc người dùng đang làm": **Tôi đang thiết kế gì? / Tôi cần kiểm tra gì? / Tôi muốn học, tham khảo gì?** (giữ 11 danh mục làm lớp dữ liệu bên dưới).~~ – **KHÔNG LÀM**: giữ nguyên ý đồ 11 danh mục là cửa vào chính.
- [ ] Làm nổi bật **lớp tin cậy**: robot đề xuất → chờ đối chiếu → giảng viên đã duyệt.
- [ ] Tìm **người duyệt chuyên môn** (giảng viên, KTS) và **kênh tiếp cận người dùng Việt** (Zalo, các khoa kiến trúc) – yếu tố quyết định thành bại.

## Việc của chủ dự án (còn tồn từ trước)

- [~] (03/12/2026: đã tạo app, đã dán khóa, đăng nhập chạy với tài khoản chủ app, đã gửi xác minh doanh nghiệp – CHỜ Facebook duyệt rồi bấm Đăng/Live) Tạo app Facebook (FB_APP_ID, FB_APP_SECRET), chuyển sang Live, dán vào GitHub secrets → bật đăng nhập Facebook.
- [x] (đã chạy – báo cáo 17:00 có mục 📈 TRUY CẬP, kiểm tra 03/12/2026) Đăng ký Cloudflare Web Analytics cho niuphotdietnom.pages.dev (để báo cáo 17:00 có số lượt truy cập).
- [ ] Nhờ luật sư rà soát chính sách bảo mật và điều khoản sử dụng (đã có trang /chinh-sach-bao-mat/ và /xoa-du-lieu/; web chưa có trang điều khoản riêng).
- [ ] Xác nhận nội dung và ảnh mục "Về tôi" (chỉ tên + người sáng lập, không học vấn).
- [ ] Chọn tên mới cho mục "Dụng cụ học tập" (nếu muốn đổi).
- [ ] Bảng giá quảng cáo.
- [ ] Xóa bot Telegram cũ (/deletebot trong @BotFather).
- [ ] Để sau: đăng nhập bằng số điện thoại (tốn tiền SMS); nếu cần giấu tuyệt đối lịch sử kho GitHub thì tạo kho mới sạch.
