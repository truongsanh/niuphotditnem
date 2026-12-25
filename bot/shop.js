// Thêm / gỡ sản phẩm "Sách & dụng cụ" bằng Telegram (dùng khi Shopee chặn robot đọc gian hàng, và cả lúc bình thường).
// Chủ dự án dán link tiếp thị s.shopee.vn kèm tên -> bot kiểm link -> xếp vào hàng đợi trong Durable Object -> robot shop-sync lấy ra, ghi vào web.
// Hàng đợi chỉ xóa khi robot báo đã làm xong, nên không mất yêu cầu nếu một lượt chạy bị hủy hoặc lỗi.
const AFF_ID = "an_17398410260";                    // mã tiếp thị của chủ gian hàng, có trong địa chỉ chuyển tiếp của link đúng
const BAT_KY = /https?:\/\/[^\s]*(?:shopee\.vn|shope\.ee|shp\.ee)[^\s]*/gi;   // mọi link Shopee
const TIEP_THI = /^https?:\/\/s\.shopee\.vn\/([A-Za-z0-9]{6,20})\/?(?:[?#].*)?$/;  // link tiếp thị rút gọn
const TOI_DA = 20, CHO_TEN = 30 * 60e3;

export const coLink = t => new RegExp(BAT_KY.source, "i").test(t || "");
const sach = t => String(t || "").replace(/^[\s\-–•*·:|,.]+|^\s*\d{1,2}[.)]\s+/g, "").replace(/[\s\-–:|,]+$/g, "").replace(/\s+/g, " ").trim().slice(0, 160);
const tenOk = t => (t.match(/\p{L}/gu) || []).length >= 3;

// "Tên + link" theo mọi kiểu dán: cùng dòng (tên trước hoặc sau), khác dòng, nhiều sản phẩm một lần
export function tachSanPham(text) {
  const dong = String(text || "").replace(/^\/themsp(@\S+)?/i, "").split("\n").map(s => s.trim()).filter(Boolean);
  const chiLink = s => { const m = s.match(BAT_KY); return !!m && m.length === 1 && m[0] === s; };
  if (dong.length > 2 && dong.length % 2 === 0 && dong.every((s, i) => i % 2 === 0 ? chiLink(s) : !coLink(s)))   // link, tên, link, tên…
    return dong.filter((_, i) => i % 2 === 0).map((s, i) => ({ link: s, ten: sach(dong[i * 2 + 1]) }));
  const ra = []; let dem = "";
  for (const s of dong) {
    const L = [...s.matchAll(BAT_KY)];
    if (!L.length) { dem = (dem + " " + s).trim(); continue; }
    let vt = 0;
    for (const m of L) {
      const truoc = sach(s.slice(vt, m.index)); vt = m.index + m[0].length;
      ra.push({ link: m[0], ten: tenOk(truoc) ? truoc : sach(dem) }); dem = "";
    }
    const sau = sach(s.slice(vt)), cuoi = ra[ra.length - 1];
    if (tenOk(sau)) { if (!tenOk(cuoi.ten)) cuoi.ten = sau; else dem = sau; }
  }
  const thieu = ra.filter(x => !tenOk(x.ten));
  if (thieu.length === 1 && tenOk(sach(dem))) thieu[0].ten = sach(dem);
  for (const x of ra) if (!tenOk(x.ten)) x.ten = "";
  return ra;
}

// Mở link (không đi theo) để xem nó trỏ tới sản phẩm nào và hoa hồng về tài khoản nào
export async function kiemLink(link) {
  const m = String(link).match(TIEP_THI);
  if (!m) return { loi: "đây không phải link tiếp thị (link đúng có dạng https://s.shopee.vn/…). Mở Shopee Affiliate, tạo link cho sản phẩm rồi dán lại, nếu không bạn sẽ không có hoa hồng" };
  const chuan = "https://s.shopee.vn/" + m[1];
  let toi = "";                                      // phải khai user-agent: thiếu thì Shopee trả trang lỗi cho cả link đúng
  try { toi = (await fetch(chuan, { redirect: "manual", headers: { "user-agent": "niuphotdietnom-robot" }, signal: AbortSignal.timeout(8000) })).headers.get("location") || ""; } catch { /* mạng lỗi: vẫn nhận, ghi rõ là chưa kiểm được */ }
  if (!toi || /error_page/.test(toi)) return { link: chuan, sid: "", chua: true };   // chưa chắc -> vẫn nhận, robot shop-sync kiểm lại từ mạng khác rồi mới kết luận
  if ((toi.match(/[?&]utm_source=([^&]*)/) || [])[1] !== AFF_ID) return { loi: "link này không thuộc tài khoản tiếp thị của bạn, hoa hồng sẽ về người khác" };
  const sp = toi.match(/\/opaanlp\/(\d+)\/(\d+)/) || toi.match(/-i\.(\d+)\.(\d+)/) || toi.match(/\/product\/(\d+)\/(\d+)/);
  return sp ? { link: chuan, sid: sp[2] } : { loi: "link không trỏ tới một sản phẩm cụ thể (có thể là link shop hoặc trang khuyến mãi)" };
}

export const HUONG_DAN = "➕ Thêm sản phẩm lên web\n\nDán link tiếp thị kèm tên, ví dụ:\nThước cuộn thép 5m https://s.shopee.vn/abcXYZ123\n\n• Dán được nhiều sản phẩm một lần, mỗi sản phẩm một dòng.\n• Chỉ dán link cũng được, bot sẽ hỏi tên.\n• Bot tự kiểm link có đúng tài khoản tiếp thị của bạn không và tự xếp loại.\n• Gỡ sản phẩm: /gosp <mã sau s.shopee.vn/>";

// Trả về câu trả lời (chuỗi) nếu tin nhắn thuộc về phần sản phẩm; null nếu không liên quan. kho(path, body) = gọi Durable Object; chay() = gọi robot.
export async function shopBot(text, kho, chay, laLenh) {
  if (/^\/themsp\b/i.test(text) && !coLink(text) || text === "➕ Thêm sản phẩm") return HUONG_DAN;
  const go = text.match(/^\/gosp\b\s*(.*)$/is);
  if (go) {
    const ma = (go[1].trim().match(/([A-Za-z0-9]{6,20})\/?$/) || [])[1];
    if (!ma) return "Gõ kèm mã sản phẩm: /gosp <phần sau s.shopee.vn/>. Ví dụ: /gosp 30npd17Gut";
    await kho("/s/add", { items: [{ op: "go", link: "https://s.shopee.vn/" + ma }] });
    return ketQua(await chay(), `⏳ Đang gỡ sản phẩm ${ma} khỏi web, khoảng 2 phút nữa xong.`);
  }
  let sp;
  if (coLink(text) && (!text.startsWith("/") || /^\/themsp\b/i.test(text))) sp = tachSanPham(text);
  else if (!laLenh && !text.startsWith("/")) {                 // có thể là câu trả lời "tên sản phẩm" cho link gửi trước đó
    const cho = JSON.parse((await kho("/p/meta", { k: "shop_cho" })).v || "null");
    if (!cho || Date.now() - cho.ts > CHO_TEN || !cho.links.length) return null;
    const ten = text.split("\n").map(sach).filter(tenOk);
    if (cho.links.length === 1 && ten.length) sp = [{ link: cho.links[0], ten: sach(text) }];
    else if (ten.length === cho.links.length) sp = cho.links.map((link, i) => ({ link, ten: ten[i] }));
    else return `✍️ Mình đang chờ tên của ${cho.links.length} sản phẩm. Nhắn ${cho.links.length === 1 ? "tên sản phẩm" : "đủ " + cho.links.length + " tên, mỗi tên một dòng, đúng thứ tự link"}.`;
    await kho("/p/meta", { k: "shop_cho", v: "null" });
  } else return null;
  const du = sp.length > TOI_DA; sp = sp.slice(0, TOI_DA);
  const kq = await Promise.all(sp.map(async x => ({ ...x, ...(await kiemLink(x.link)), goc: x.link })));
  const loi = kq.filter(x => x.loi), dung = kq.filter(x => !x.loi && x.ten), thieu = kq.filter(x => !x.loi && !x.ten), ra = [];
  if (dung.length) {
    await kho("/s/add", { items: dung.map(x => ({ op: "them", link: x.link, ten: x.ten, sid: x.sid })) });
    ra.push(ketQua(await chay(), `⏳ Đã nhận ${dung.length} sản phẩm, khoảng 2 phút nữa lên web:`) + "\n" + dung.map(x => `• ${x.ten}${x.chua ? " (robot sẽ kiểm lại link này)" : ""}`).join("\n"));
  }
  if (thieu.length) {
    await kho("/p/meta", { k: "shop_cho", v: JSON.stringify({ links: thieu.map(x => x.link), ts: Date.now() }) });
    ra.push(thieu.length === 1 ? "✍️ Link đúng rồi, còn thiếu tên. Nhắn tên sản phẩm cho mình, ví dụ: Thước cuộn thép 5m" : `✍️ ${thieu.length} link đúng nhưng thiếu tên. Nhắn đủ ${thieu.length} tên, mỗi tên một dòng, đúng thứ tự:\n` + thieu.map((x, i) => `${i + 1}. ${x.link}`).join("\n"));
  }
  if (loi.length) ra.push(loi.map(x => `❌ ${String(x.goc).slice(0, 80)}\n   ${x.loi}.`).join("\n"));
  if (du) ra.push(`Mỗi lần nhận tối đa ${TOI_DA} sản phẩm, phần còn lại bạn gửi ở tin sau nhé.`);
  return ra.join("\n\n");
}
const ketQua = (loi, ok) => loi ? `📥 Đã ghi lại yêu cầu, nhưng chưa gọi được robot ngay (${loi.slice(0, 120)}). Robot sẽ tự làm trong vòng 30 phút.` : ok;

// Hàng đợi, chạy trong Durable Object (đọc – sửa – ghi liền một mạch nên không giẫm nhau)
export function hangDoi(sql, p, b) {
  const doc = () => JSON.parse(([...sql.exec("SELECT v FROM fmeta WHERE k = 'shopq'")][0] || {}).v || "[]").filter(x => Date.now() - x.ts < 24 * 3600e3);
  const ghi = L => sql.exec("INSERT OR REPLACE INTO fmeta (k, v) VALUES ('shopq', ?)", JSON.stringify(L.slice(-100)));
  if (p === "/s/add") { ghi([...doc(), ...(b.items || []).map(x => ({ ...x, id: crypto.randomUUID().slice(0, 8), ts: Date.now() }))]); return { ok: true, n: doc().length }; }
  if (p === "/s/list") return { ok: true, items: doc() };
  if (p === "/s/ack") { const X = new Set(b.ids || []); ghi(doc().filter(x => !X.has(x.id))); return { ok: true, n: doc().length }; }
  return { ok: false };
}
