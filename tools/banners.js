// Sinh 12 ảnh banner 1500×500 (tỉ lệ 3:1) cho ô quảng cáo: 1 poster giới thiệu web + 11 danh mục.
// Chạy: node tools/banners.js  → ghi ra site/img/qc/*.jpg  (cần Playwright + Chromium có sẵn trong môi trường).
// Vùng an toàn để không bị cắt ở mọi khung (trang chủ 4:1, trang danh mục 5:1, điện thoại 2:1): x 270–1230, y 100–400.
const { chromium } = require("playwright");
const path = require("path");
const OUT = path.join(__dirname, "..", "site", "img", "qc");

const S = (d) => `<svg viewBox="0 0 360 360" xmlns="http://www.w3.org/2000/svg" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
const M = {
  poster: S(`<path d="M30 320h300"/><rect x="50" y="170" width="70" height="150"/><rect x="135" y="90" width="90" height="230"/><rect x="240" y="140" width="70" height="180"/>
    <path d="M150 120h60M150 150h60M150 180h60M150 210h60M150 240h60M65 200h40M65 230h40M65 260h40M255 170h40M255 200h40M255 230h40"/><path d="M180 90V45l20-15" stroke="#f3c969"/><circle cx="300" cy="70" r="22" stroke="#f3c969"/>`),
  "the-loai": S(`<path d="M20 320h320"/><path d="M40 320V200l50-40 50 40v120"/><rect x="72" y="250" width="36" height="70"/><path d="M160 320V150h90v170"/><path d="M175 175h60M175 205h60M175 235h60M175 265h60"/>
    <path d="M265 320V230h65v90"/><path d="M297 245v30M282 260h30" stroke="#f3c969"/>`),
  "van-ban": S(`<rect x="70" y="40" width="170" height="230" rx="8"/><path d="M100 90h110M100 120h110M100 150h80M100 180h110M100 210h70"/><rect x="120" y="90" width="170" height="230" rx="8" fill="rgba(255,255,255,.08)"/>
    <path d="M150 140h110M150 170h110M150 200h90M150 230h110"/><circle cx="250" cy="280" r="34" stroke="#f3c969"/><path d="M236 280l10 10 20-22" stroke="#f3c969"/>`),
  sach: S(`<path d="M30 90c50-25 100-25 150 0v220c-50-25-100-25-150 0z"/><path d="M180 90c50-25 100-25 150 0v220c-50-25-100-25-150 0z"/><path d="M60 130c30-10 60-10 90 0M60 170c30-10 60-10 90 0M60 210c30-10 60-10 90 0M210 130c30-10 60-10 90 0M210 170c30-10 60-10 90 0"/>
    <path d="M250 200v60l18-14 18 14v-60" stroke="#f3c969"/>`),
  "do-an": S(`<path d="M40 300l60-220h160l60 220z"/><path d="M110 250h140M120 210h120M130 170h100" stroke-dasharray="10 10"/><path d="M60 330l240-240" stroke="#f3c969"/><path d="M285 75l30 30"/><path d="M150 300v-60h60v60"/>`),
  "cong-nghe": S(`<path d="M120 110l70-40 70 40v80l-70 40-70-40z"/><path d="M120 110l70 40 70-40M190 150v80"/><circle cx="110" cy="260" r="42"/><path d="M110 205v14M110 301v14M55 260h14M151 260h14M71 221l10 10M139 289l10 10M71 299l10-10M139 231l10-10"/>
    <circle cx="110" cy="260" r="14" stroke="#f3c969"/><path d="M240 260h70M275 225v70" stroke="#f3c969"/>`),
  "vat-lieu": S(`<path d="M40 80h280M40 140h280M40 200h280M40 260h280M40 320h280"/><path d="M100 80v60M200 80v60M300 80v60M60 140v60M160 140v60M260 140v60M100 200v60M200 200v60M300 200v60M60 260v60M160 260v60M260 260v60"/>
    <path d="M40 80h280v240H40z" stroke="#f3c969"/>`),
  "du-an": S(`<path d="M20 320h320"/><path d="M60 320V230c0-60 60-100 120-100s120 40 120 100v90"/><path d="M100 320v-70M140 320v-80M180 320v-90M220 320v-80M260 320v-70"/><path d="M180 130V60" stroke="#f3c969"/><path d="M165 60h30" stroke="#f3c969"/>`),
  "phong-cach": S(`<path d="M30 110h140l-70-50z"/><path d="M40 110v190M80 110v190M120 110v190M160 110v190"/><path d="M25 300h150M30 320h140"/><path d="M200 320V130h120v190" stroke="#f3c969"/>
    <path d="M200 170h120M200 210h120M200 250h120M240 130v190M280 130v190"/>`),
  "chuyen-gia": S(`<circle cx="140" cy="110" r="50"/><path d="M50 320c0-80 40-130 90-130s90 50 90 130"/><path d="M230 120h90v70h-50l-25 25v-25h-15z" stroke="#f3c969"/><path d="M250 145h50M250 165h35"/>`),
  "thu-vien": S(`<rect x="30" y="60" width="140" height="110" rx="6"/><path d="M45 150l40-45 30 30 20-20 25 35"/><rect x="190" y="60" width="140" height="110" rx="6"/><path d="M210 150V90h40v60M260 150v-40h50v40"/>
    <rect x="30" y="190" width="140" height="110" rx="6"/><path d="M55 280l45-70 45 70z"/><rect x="190" y="190" width="140" height="110" rx="6" stroke="#f3c969"/><circle cx="260" cy="245" r="28" stroke="#f3c969"/>`),
  "quy-hoach": S(`<rect x="30" y="40" width="300" height="280" rx="10"/><path d="M30 150h300M30 230h300M130 40v280M230 40v280"/><path d="M40 300c60-40 120-20 180-80s90-60 100-60" stroke="#f3c969" stroke-width="3.6"/>
    <rect x="145" y="165" width="70" height="50" fill="rgba(255,255,255,.18)"/><circle cx="80" cy="95" r="22" fill="rgba(120,220,150,.35)"/><circle cx="280" cy="275" r="18" fill="rgba(120,220,150,.35)"/>`),
};

const B = [
  { f: "00-niu-phot-diet-nom", m: "poster", chip: "CẨM NANG KIẾN TRÚC ONLINE · MIỄN PHÍ", t: "Niu Phớt Diệt Nôm", x: "Cẩm nang tra cứu dữ liệu Kiến trúc online", y: "11 danh mục · 1.000+ văn bản · Trợ lý AI", c: ["#0b2a26", "#14574f", "#2c9a88"], poster: 1 },
  { f: "01-the-loai", id: "the-loai", n: "01", t: "Thể loại công trình", x: "18 nhóm công trình: nguyên lý, quy chuẩn, số liệu, giáo trình", c: ["#0e3f39", "#14574f", "#2c9a88"] },
  { f: "02-van-ban", id: "van-ban", n: "02", t: "Văn bản & quy chuẩn", x: "Luật, nghị định, QCVN, TCVN – có trạng thái hiệu lực", c: ["#132748", "#1f3a68", "#3c6fb4"] },
  { f: "03-sach", id: "sach", n: "03", t: "Sách & bài báo", x: "Giáo trình, tạp chí, bài báo khoa học chuyên ngành", c: ["#2f1d4d", "#5a3a8a", "#8b6cc4"] },
  { f: "04-do-an", id: "do-an", n: "04", t: "Đồ án & học liệu", x: "Đồ án môn học, tốt nghiệp, bài tập, hồ sơ trình bày", c: ["#5c2c14", "#a0522d", "#d98a4b"] },
  { f: "05-cong-nghe", id: "cong-nghe", n: "05", t: "Công nghệ & kỹ thuật", x: "Kết cấu, cơ điện, PCCC, BIM và công cụ tính có hình vẽ", c: ["#141e28", "#22313f", "#4a6a85"] },
  { f: "06-vat-lieu", id: "vat-lieu", n: "06", t: "Vật liệu & cấu tạo", x: "Vật liệu xây dựng, hoàn thiện, chi tiết cấu tạo", c: ["#4a2119", "#7a3b2e", "#c0674c"] },
  { f: "07-du-an", id: "du-an", n: "07", t: "Công trình tiêu biểu", x: "Dự án đã xây dựng, công trình điển hình, nghiên cứu", c: ["#082d37", "#0f4c5c", "#2a8fa0"] },
  { f: "08-phong-cach", id: "phong-cach", n: "08", t: "Phong cách & trào lưu", x: "Kiến trúc Việt Nam và thế giới qua các thời kỳ", c: ["#3d1735", "#6b2d5c", "#b05a8f"] },
  { f: "09-chuyen-gia", id: "chuyen-gia", n: "09", t: "Chuyên gia & tác giả", x: "Kiến trúc sư, giảng viên, nhà nghiên cứu", c: ["#232b17", "#3d4a2a", "#7a8f4c"] },
  { f: "10-thu-vien", id: "thu-vien", n: "10", t: "Thư viện hình ảnh", x: "Ảnh, bản vẽ, sơ đồ, mô hình 2D/3D", c: ["#1a1a30", "#2f2f4f", "#5b5b9a"] },
  { f: "11-quy-hoach", id: "quy-hoach", n: "11", t: "Quy hoạch & đô thị", x: "Quy hoạch, thiết kế đô thị, cảnh quan, bản đồ", c: ["#0f3520", "#1e5c3a", "#4aa36b"] },
];

const html = (b) => `<!doctype html><html><head><meta charset="utf-8">
<link href="https://fonts.googleapis.com/css2?family=Be+Vietnam+Pro:wght@400;500;600;700&family=Source+Serif+4:opsz,wght@8..60,600;8..60,700&display=block" rel="stylesheet">
<style>*{margin:0;box-sizing:border-box}html,body{width:1500px;height:500px;overflow:hidden}
body{position:relative;font-family:"Be Vietnam Pro",sans-serif;color:#fff;background:linear-gradient(115deg,${b.c[0]} 0%,${b.c[1]} 48%,${b.c[2]} 100%)}
.grid{position:absolute;inset:0;background-image:linear-gradient(rgba(255,255,255,.06) 1px,transparent 1px),linear-gradient(90deg,rgba(255,255,255,.06) 1px,transparent 1px);background-size:50px 50px}
.glow{position:absolute;right:120px;top:50%;width:520px;height:520px;margin-top:-260px;border-radius:50%;background:radial-gradient(circle,rgba(255,255,255,.16),transparent 65%)}
.txt{position:absolute;left:280px;top:${b.poster ? 108 : 112}px;width:${b.poster ? 640 : 600}px}
.chip{display:inline-block;font-size:${b.poster ? 18 : 20}px;font-weight:600;letter-spacing:.12em;padding:8px 16px;border-radius:999px;background:rgba(255,255,255,.14);border:1px solid rgba(255,255,255,.3)}
h1{font-family:"Source Serif 4",serif;font-weight:700;font-size:${b.poster ? 74 : 62}px;line-height:1.05;margin:20px 0 14px;letter-spacing:-.01em;text-shadow:0 2px 18px rgba(0,0,0,.18)}
p{font-size:${b.poster ? 27 : 25}px;line-height:1.35;opacity:.94;font-weight:500}
.y{margin-top:14px;font-size:20px;font-weight:600;color:#f3c969;letter-spacing:.02em}
.cta{display:inline-block;margin-top:20px;font-size:19px;font-weight:700;padding:10px 20px;border-radius:999px;background:#f3c969;color:#1d1d1d}
.art{position:absolute;left:${b.poster ? 950 : 920}px;top:110px;width:280px;height:280px;opacity:.88}
.mark{position:absolute;left:1000px;bottom:${b.poster ? 360 : 360}px;display:none}
.brand{position:absolute;right:270px;bottom:104px;display:flex;align-items:center;gap:10px;font-size:17px;font-weight:600;opacity:.9}
.brand i{font-style:normal;width:34px;height:34px;border-radius:9px;background:#fff;color:${b.c[1]};display:flex;align-items:center;justify-content:center;font-family:"Source Serif 4",serif;font-weight:700;font-size:21px}
${b.poster ? ".brand{display:none}" : ""}
</style></head><body><div class="grid"></div><div class="glow"></div>
<div class="txt"><span class="chip">${b.poster ? b.chip : "DANH MỤC " + b.n}</span><h1>${b.t}</h1><p>${b.x}</p>${b.y ? `<div class="y">${b.y}</div>` : `<span class="cta">Khám phá ngay →</span>`}</div>
<div class="art">${M[b.m || b.id]}</div></body></html>`;

(async () => {
  const br = await chromium.launch();
  const pg = await br.newPage({ viewport: { width: 1500, height: 500 }, deviceScaleFactor: 1 });
  for (const b of B) {
    await pg.setContent(html(b), { waitUntil: "networkidle" });
    await pg.evaluate(() => document.fonts.ready);
    await pg.screenshot({ path: path.join(OUT, b.f + ".jpg"), type: "jpeg", quality: 86 });
    console.log("✓", b.f);
  }
  await br.close();
})();
