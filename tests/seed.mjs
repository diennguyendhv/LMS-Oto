// Nạp dữ liệu mẫu vào TRÌNH GIẢ LẬP (không bao giờ chạm dữ liệu thật). Chạy: npm run dev (cửa sổ khác) rồi npm run seed
// Tài khoản mẫu (chỉ dùng trên giả lập):
//   Giảng viên:            giangvien@demo.test      / DemoGiangVien2026
//   SV đang học:           sv.danghoc@demo.test     / DemoSinhVien2026
//   SV chờ duyệt:          sv.choduyet@demo.test    / DemoSinhVien2026
//   SV đã duyệt, chưa trả: sv.chuatra@demo.test     / DemoSinhVien2026
//   SV hết hạn:            sv.hethan@demo.test      / DemoSinhVien2026
import { readFileSync } from "node:fs";
import { deflateSync } from "node:zlib";
import { initializeTestEnvironment } from "@firebase/rules-unit-testing";
import { doc, setDoc, Timestamp, serverTimestamp, Bytes } from "firebase/firestore";

const PROJECT = "demo-lms-oto", AUTH = "http://127.0.0.1:9299", DAY = 86400000;
const ts = ms => Timestamp.fromMillis(ms);

// ---------- Auth giả lập
async function call(path, body, admin) {
  const r = await fetch(`${AUTH}/identitytoolkit.googleapis.com/v1/${path}${admin ? "" : "?key=demo-key"}`, {
    method: "POST", headers: { "Content-Type": "application/json", ...(admin ? { Authorization: "Bearer owner" } : {}) }, body: JSON.stringify(body) });
  const j = await r.json();
  if (!r.ok) throw new Error(path + ": " + JSON.stringify(j));
  return j;
}
async function user(email, password, verified = true) {
  const { localId } = await call("accounts:signUp", { email, password, returnSecureToken: true });
  if (verified) await call(`projects/${PROJECT}/accounts:update`, { localId, emailVerified: true }, true);
  return localId;
}

// ---------- Tệp mẫu: PDF nhiều trang + ảnh PNG (tự tạo, không tải từ mạng)
function pdf(title, pages) {
  const objs = [];
  const add = s => (objs.push(s), objs.length);
  const font = add("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>");
  const pagesId = objs.length + 1 + pages.length * 2; // đặt sau các trang
  const kids = pages.map((lines, i) => {
    const text = [`BT /F1 22 Tf 56 770 Td (${title} - Trang ${i + 1}) Tj ET`,
      ...lines.map((l, k) => `BT /F1 13 Tf 56 ${720 - k * 24} Td (${l.replace(/[()\\]/g, "")}) Tj ET`),
      "0.08 0.49 0.57 RG 3 w 56 745 m 540 745 l S"].join("\n");
    const content = add(`<< /Length ${text.length} >>\nstream\n${text}\nendstream`);
    return add(`<< /Type /Page /Parent ${pagesId} 0 R /MediaBox [0 0 595 842] /Contents ${content} 0 R /Resources << /Font << /F1 ${font} 0 R >> >> >>`);
  });
  add(`<< /Type /Pages /Kids [${kids.map(k => k + " 0 R").join(" ")}] /Count ${kids.length} >>`);
  const cat = add(`<< /Type /Catalog /Pages ${pagesId} 0 R >>`);
  let out = "%PDF-1.4\n";
  const off = objs.map((o, i) => { const at = out.length; out += `${i + 1} 0 obj\n${o}\nendobj\n`; return at; });
  const xref = out.length;
  out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n` + off.map(o => String(o).padStart(10, "0") + " 00000 n \n").join("");
  out += `trailer\n<< /Size ${objs.length + 1} /Root ${cat} 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return new TextEncoder().encode(out);
}
function png(w, h) {
  const crcT = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
  const crc = b => { let c = 0xffffffff; for (const x of b) c = crcT[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  const chunk = (type, data) => { const t = Buffer.from(type), len = Buffer.alloc(4), cr = Buffer.alloc(4);
    len.writeUInt32BE(data.length); cr.writeUInt32BE(crc(Buffer.concat([t, data]))); return Buffer.concat([len, t, data, cr]); };
  const raw = Buffer.alloc((w * 3 + 1) * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * (w * 3 + 1) + 1 + x * 3, grid = x % 40 < 2 || y % 40 < 2, wheel = (x - w / 2) ** 2 + (y - h / 2) ** 2 < (h / 4) ** 2;
    const [r, g, b] = grid ? [215, 224, 232] : wheel ? [20, 125, 146] : [247, 249, 251];
    raw[i] = r; raw[i + 1] = g; raw[i + 2] = b;
  }
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 2;
  return new Uint8Array(Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", ihdr), chunk("IDAT", deflateSync(raw)), chunk("IEND", Buffer.alloc(0))]));
}

// ---------- Chạy
const env = await initializeTestEnvironment({
  projectId: PROJECT,
  firestore: { rules: readFileSync("firestore.rules", "utf8"), host: "127.0.0.1", port: 8195 },
});
await env.clearFirestore();
await fetch(`${AUTH}/emulator/v1/projects/${PROJECT}/accounts`, { method: "DELETE" });

const gv = await user("giangvien@demo.test", "DemoGiangVien2026");
const PW = "DemoSinhVien2026";
const sv = {
  ok: await user("sv.danghoc@demo.test", PW), pend: await user("sv.choduyet@demo.test", PW),
  unpaid: await user("sv.chuatra@demo.test", PW), exp: await user("sv.hethan@demo.test", PW),
};

await env.withSecurityRulesDisabled(async ctx => {
  const f = ctx.firestore(), now = Date.now(), set = (p, v) => setDoc(doc(f, p), v);
  await set(`admins/${gv}`, { email: "giangvien@demo.test" });
  await set("settings/public", {
    siteName: "Tài liệu Công nghệ Ô tô", teacherName: "ThS. Giảng viên Mẫu", school: "Khoa Công nghệ Ô tô — Trường ĐH Công nghệ Kỹ thuật Vinh",
    intro: "Bài giảng, slide, sơ đồ hệ thống của các học phần Công nghệ Ô tô. Đọc ngay trên điện thoại, mọi lúc.",
    free: true, price: 30000, days: 365, bankName: "Vietcombank", bankBin: "970436", bankAccount: "0000000000", bankHolder: "TAI KHOAN MAU",
    contactPhone: "0900000000", contactEmail: "lienhe@demo.test", updatedAt: serverTimestamp(),
  });

  const prof = (uid, email, code, name, extra) => Promise.all([
    set(`profiles/${uid}`, { fullName: name, studentCode: code, className: "DHOTO18A", cohort: "K18", phone: "0912345678", email,
      status: "approved", expiresAt: null, emailVerified: true, consentVersion: "1.0", consentAt: ts(now - 30 * DAY), createdAt: ts(now - 30 * DAY), ...extra }),
    set(`studentCodes/${code}`, { uid }),
  ]);
  await prof(sv.ok, "sv.danghoc@demo.test", "18573001", "Nguyễn Văn An", { expiresAt: ts(now + 200 * DAY) });
  await prof(sv.pend, "sv.choduyet@demo.test", "18573002", "Trần Thị Bình", { status: "pending", createdAt: ts(now - 2 * 3600000) });
  await prof(sv.unpaid, "sv.chuatra@demo.test", "18573003", "Lê Minh Cường", {});
  await prof(sv.exp, "sv.hethan@demo.test", "18573004", "Phạm Thu Dung", { expiresAt: ts(now - 3 * DAY) });
  await set("orders/OTOAB23CD45", { uid: sv.unpaid, code: "OTOAB23CD45", amount: 30000, days: 365, status: "pending", createdAt: ts(now - 3600000), studentCode: "18573003", fullName: "Lê Minh Cường" });
  await set("orders/OTOPQ78RS92", { uid: sv.ok, code: "OTOPQ78RS92", amount: 30000, days: 365, status: "paid", createdAt: ts(now - 165 * DAY), closedAt: ts(now - 165 * DAY),
    amountReceived: 30000, txRef: "FT2406", reason: "Đã đối chiếu sao kê ngân hàng", decidedBy: gv, newExpiresAt: ts(now + 200 * DAY), studentCode: "18573001", fullName: "Nguyễn Văn An" });

  const courses = [
    ["dong-co", "Động cơ đốt trong", "Cấu tạo, nguyên lý làm việc và chẩn đoán động cơ xăng, diesel.", [
      ["Chương 1. Tổng quan động cơ", [["Bài 1. Phân loại động cơ", "pdf"], ["Bài 2. Chu trình 4 kỳ", "pdf"]]],
      ["Chương 2. Cơ cấu trục khuỷu – thanh truyền", [["Bài 3. Piston và xéc măng", "pdf"], ["Bài 4. Sơ đồ bố trí xi lanh", "png"]]]]],
    ["khung-gam", "Hệ thống khung gầm", "Ly hợp, hộp số, hệ thống lái, phanh và treo.", [
      ["Chương 1. Hệ thống phanh", [["Bài 1. Phanh thủy lực", "pdf"], ["Bài 2. Phanh ABS", "pdf"]]]]],
    ["dien-o-to", "Điện – điện tử ô tô", "Hệ thống điện thân xe, cảm biến và ECU (đang soạn).", []],
  ];
  let lessonNo = 0;
  for (const [ci, [cid, title, desc, chs]] of courses.entries()) {
    let count = 0;
    for (const [hi, [chTitle, ls]] of chs.entries()) {
      const chId = `${cid}-c${hi + 1}`;
      await set(`courses/${cid}/chapters/${chId}`, { title: chTitle, order: (hi + 1) * 10, published: true, updatedAt: serverTimestamp() });
      for (const [li, [lTitle, kind]] of ls.entries()) {
        const id = `bai${String(++lessonNo).padStart(2, "0")}`, name = kind === "png" ? "so-do.png" : "bai-giang.pdf";
        const bytes = kind === "png" ? png(800, 560) : pdf(lTitle.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/g, "d").replace(/Đ/g, "D"),
          [["Muc tieu bai hoc", "- Nam duoc cau tao chinh", "- Giai thich nguyen ly lam viec", "- Nhan biet hu hong thuong gap"], ["Noi dung chi tiet", "Day la tai lieu mau de thu trinh xem.", "Giang vien thay bang PDF that trong trang quan tri."], ["Cau hoi on tap", "1. Trinh bay cau tao.", "2. Phan tich nguyen ly.", "3. Neu cac hu hong va cach khac phuc."]]);
        const ver = "mau" + id + "v1", CH = 900000, n = Math.ceil(bytes.length / CH);
        for (let p = 0; p < n; p++) await set(`lessons/${id}/chunks/${ver}-${p}`, { data: Bytes.fromUint8Array(bytes.subarray(p * CH, (p + 1) * CH)) });
        await set(`lessons/${id}`, { courseId: cid, chapterId: chId, title: lTitle, summary: `Tài liệu ${lTitle.toLowerCase()} — học phần ${title}.`, order: (li + 1) * 10,
          published: true, minutes: 15, file: { ver, name, size: bytes.length, type: kind === "png" ? "image/png" : "application/pdf", chunks: n }, updatedAt: serverTimestamp() });
        count++;
      }
    }
    await set(`courses/${cid}`, { title, slug: cid, description: desc, order: (ci + 1) * 10, published: ci < 2, lessonCount: count, updatedAt: serverTimestamp() });
  }
  await set(`progress/${sv.ok}/items/bai01`, { done: true, courseId: "dong-co", title: "Bài 1. Phân loại động cơ", updatedAt: serverTimestamp() });
  await set("announcements/a1", { title: "Chào mừng các bạn K18", body: "Tài liệu học phần Động cơ đốt trong và Khung gầm đã sẵn sàng.\nCó thắc mắc hãy liên hệ giảng viên.", published: true, createdAt: ts(now - DAY) });
});
await env.cleanup();
console.log("Đã nạp dữ liệu mẫu. Mở http://localhost:5520 — tài khoản mẫu ở đầu tệp tests/seed.mjs");
