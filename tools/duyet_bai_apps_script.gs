/**
 * Niu Phớt Diệt Nôm – cổng đọc các bài "Đóng góp" ĐÃ DUYỆT cho robot.
 * Cách dùng: mở Google Sheet chứa câu trả lời của Form "Đóng góp tài liệu"
 *   → Tiện ích mở rộng → Apps Script → xóa hết, dán toàn bộ đoạn này → Lưu
 *   → Triển khai → Tùy chọn triển khai mới → Loại: Ứng dụng web
 *   → Thực thi dưới dạng: Tôi; Người có quyền truy cập: Bất kỳ ai → Triển khai → copy URL.
 * Chỉ trả về các dòng có cột "Duyệt" = Có (không trả email hay dữ liệu khác).
 */
function doGet() {
  var sh = SpreadsheetApp.getActiveSpreadsheet().getSheets()[0];
  var v = sh.getDataRange().getDisplayValues();
  var H = v[0].map(function (h) { return String(h).toLowerCase(); });
  function col() {
    for (var a = 0; a < arguments.length; a++)
      for (var i = 0; i < H.length; i++) if (H[i].indexOf(arguments[a]) >= 0) return i;
    return -1;
  }
  var c = { ts: col('dấu thời gian', 'timestamp'), g: col('nhóm'), k: col('loại'), t: col('tiêu đề'),
            x: col('mô tả'), s: col('nguồn'), l: col('liên kết', 'link'), by: col('người gửi'), ok: col('duyệt') };
  var out = [];
  for (var r = 1; r < v.length && c.ok >= 0; r++) {
    var row = v[r];
    var ok = String(row[c.ok]).trim().toLowerCase();
    if (!/^(có|co|x|ok|duyệt|đã duyệt|yes|✓|true)/.test(ok)) continue;
    var g = function (k) { return c[k] >= 0 ? String(row[c[k]]).trim() : ''; };
    out.push({ id: g('ts') + '|' + g('t'), g: g('g'), k: g('k'), t: g('t'), x: g('x'), s: g('s'), l: g('l'), by: g('by') });
  }
  return ContentService.createTextOutput(JSON.stringify({ ok: true, hasApproveColumn: c.ok >= 0, rows: out }))
    .setMimeType(ContentService.MimeType.JSON);
}
