// Cài đặt chung: thông tin trang, học phí, tài khoản nhận tiền (lưu ở dữ liệu, KHÔNG trong mã nguồn).
import { F, d, db, now, audit } from "../../fb.js";
import { store } from "../../store.js";
import { icon } from "../../lib/icons.js";
import { $, esc, money, toast, errMsg } from "../../lib/ui.js";
import { qrUrl } from "../student/pay.js";

// Mã BIN các ngân hàng hay dùng (VietQR / NAPAS)
const BANKS = [["Vietcombank", "970436"], ["VietinBank", "970415"], ["BIDV", "970418"], ["Agribank", "970405"], ["Techcombank", "970407"], ["MB Bank", "970422"],
  ["ACB", "970416"], ["VPBank", "970432"], ["TPBank", "970423"], ["Sacombank", "970403"], ["HDBank", "970437"], ["VIB", "970441"], ["SHB", "970443"], ["MSB", "970426"],
  ["OCB", "970448"], ["SeABank", "970440"], ["LPBank", "970449"], ["Bac A Bank", "970409"], ["Nam A Bank", "970428"], ["Eximbank", "970431"]];

const F_ = [
  ["Thông tin trang", [["siteName", "Tên trang", 120, true], ["teacherName", "Tên giảng viên", 120], ["school", "Trường / Khoa", 160], ["intro", "Giới thiệu (trang chủ)", 2000, false, "textarea"],
    ["contactPhone", "Số điện thoại liên hệ", 30], ["contactEmail", "Email liên hệ", 120]]],
];

export default {
  title: "Cài đặt",
  back: "admin/khac",
  render(root) {
    const s = { siteName: "Tài liệu Công nghệ Ô tô", teacherName: "", school: "", intro: "", free: true, price: 30000, days: 365, bankName: "", bankBin: "", bankAccount: "", bankHolder: "", contactPhone: "", contactEmail: "", ...(store.settings || {}) };
    const inp = (id, label, max, req, type) => `<div class="field"><label for="${id}">${label}</label>${type === "textarea"
      ? `<textarea class="input" id="${id}" maxlength="${max}">${esc(s[id])}</textarea>` : `<input class="input" id="${id}" maxlength="${max}" value="${esc(s[id])}" ${req ? "required" : ""}>`}</div>`;
    root.innerHTML = `<h1>Cài đặt</h1><form id="f" novalidate>
      ${F_.map(([h, fs]) => `<div class="card"><h2>${h}</h2>${fs.map(f => inp(...f)).join("")}</div>`).join("")}
      <div class="card"><h2>Học phí</h2>
        <label class="check" style="margin-bottom:12px"><input type="checkbox" id="free" ${s.free ? "checked" : ""}><span><b>Miễn phí (giai đoạn đầu)</b><br><span class="muted small">Bật: sinh viên đã duyệt + đã xác thực email học ngay, không cần chuyển khoản. Tắt: quay lại thu học phí; ai còn hạn đã trả vẫn học tiếp.</span></span></label>
        <div class="grid" style="gap:0 12px">
        <div class="field"><label for="price">Giá gói (đ)</label><input class="input" id="price" inputmode="numeric" value="${Number(s.price).toLocaleString("vi-VN")}"></div>
        <div class="field"><label for="days">Số ngày sử dụng</label><input class="input" id="days" type="number" min="1" max="3650" value="${s.days}"></div></div>
        <p class="hint">Đổi giá chỉ áp dụng cho đơn tạo sau đó. Đơn đang chờ giữ giá cũ.</p></div>
      <div class="card"><h2>Tài khoản nhận tiền</h2>
        <div class="field"><label for="bank">Ngân hàng</label><select class="select" id="bank"><option value="">— Chọn ngân hàng —</option>
          ${BANKS.map(([n, b]) => `<option value="${b}" ${b === s.bankBin ? "selected" : ""}>${n}</option>`).join("")}</select></div>
        ${inp("bankAccount", "Số tài khoản", 30, true)}${inp("bankHolder", "Tên chủ tài khoản (không dấu, viết hoa)", 80, true)}
        <div id="pv"></div></div>
      <div class="form-err" id="fe" role="alert"></div>
      <button class="btn primary block" id="b">Lưu cài đặt</button></form>`;

    const price = $("#price", root);
    price.oninput = () => { const n = Number(price.value.replace(/\D/g, "").slice(0, 9)) || 0; price.value = n ? n.toLocaleString("vi-VN") : ""; preview(); };
    const read = () => {
      const v = id => $("#" + id, root).value.trim();
      const bin = v("bank");
      return { siteName: v("siteName"), teacherName: v("teacherName"), school: v("school"), intro: v("intro"), contactPhone: v("contactPhone"), contactEmail: v("contactEmail"),
        free: $("#free", root).checked,
        price: Number(price.value.replace(/\D/g, "")) || 0, days: Math.round(Number(v("days"))) || 0,
        bankBin: bin, bankName: BANKS.find(b => b[1] === bin)?.[0] || "", bankAccount: v("bankAccount").replace(/\s+/g, ""), bankHolder: fold(v("bankHolder")) };
    };
    const fold = t => t.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/g, "d").replace(/Đ/g, "D").toUpperCase();
    const preview = () => {
      const x = read(), url = qrUrl(x, { amount: x.price, code: "OTOTHUQR1" });
      $("#pv", root).innerHTML = url ? `<p class="small muted">Xem trước mã QR (${money(x.price)}, nội dung mẫu OTOTHUQR1). Hãy quét thử bằng app ngân hàng để chắc đúng tên chủ tài khoản — không cần chuyển.</p>
        <img class="qr" src="${esc(url)}" alt="Xem trước mã QR" referrerpolicy="no-referrer" width="240" height="240">` : "";
    };
    ["bank", "bankAccount", "bankHolder"].forEach(id => ($("#" + id, root).onchange = preview));
    preview();

    $("#f", root).onsubmit = async e => {
      e.preventDefault();
      const x = read(), fe = $("#fe", root);
      fe.textContent = !x.siteName ? "Vui lòng nhập tên trang" : !(x.price >= 1000 && x.price <= 1e8) ? "Giá gói từ 1.000đ đến 100.000.000đ" : !(x.days >= 1 && x.days <= 3650) ? "Số ngày từ 1 đến 3650"
        : x.bankAccount && !/^[0-9A-Za-z]{4,30}$/.test(x.bankAccount) ? "Số tài khoản chỉ gồm chữ và số" : "";
      if (fe.textContent) return;
      const b = $("#b", root); b.disabled = true;
      try {
        const old = store.settings || {}, changed = Object.keys(x).filter(k => String(old[k] ?? "") !== String(x[k]));
        const batch = F.writeBatch(db);
        batch.set(d("settings", "public"), { ...x, updatedAt: now() });
        audit(batch, "settings", "settings", "public", `Cập nhật cài đặt: ${changed.join(", ") || "không đổi"}`);
        await batch.commit();
        toast("Đã lưu cài đặt");
      } catch (err) { fe.textContent = errMsg(err); }
      b.disabled = false;
    };
  },
};
