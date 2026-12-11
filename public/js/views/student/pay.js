// Thanh toán / gia hạn bằng VietQR. Mỗi đơn có nội dung chuyển khoản riêng; giảng viên xác nhận khi nhận tiền.
import { F, d, c, now, rows, ms } from "../../fb.js";
import { store, state, subscribe, expiresAt, freeMode } from "../../store.js";
import { icon } from "../../lib/icons.js";
import { $, esc, money, fmtDate, fmtDateTime, daysLeft, toast, errMsg, confirmBox, skeleton } from "../../lib/ui.js";

// Mã 8 ký tự dễ đọc (bỏ I, O, 0, 1), ngẫu nhiên an toàn
const ALPHA = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export function newCode() {
  const r = crypto.getRandomValues(new Uint8Array(8));
  return "OTO" + [...r].map(x => ALPHA[x % ALPHA.length]).join("");
}
export const ORDER = { pending: ["Chờ xác nhận", "warn"], paid: ["Đã xác nhận", "ok"], cancelled: ["Đã huỷ", "mute"] };

export function qrUrl(s, o) {
  if (!s.bankBin || !s.bankAccount) return "";
  return `https://img.vietqr.io/image/${encodeURIComponent(s.bankBin)}-${encodeURIComponent(s.bankAccount)}-qr_only.png`
    + `?amount=${o.amount}&addInfo=${encodeURIComponent(o.code)}&accountName=${encodeURIComponent(s.bankHolder || "")}`;
}

export default {
  title: "Thanh toán",
  render(root, { track }) {
    let orders = null;
    const paint = () => {
      const s = store.settings || {}, st = state(), exp = expiresAt(), left = daysLeft(exp);
      const pending = orders?.find(o => o.status === "pending");
      if (freeMode()) {
        root.innerHTML = `<div class="notice ok">${icon("checkCircle")}<span>Giai đoạn này <b>miễn phí</b> — bạn không cần thanh toán.</span></div>
          <a class="btn primary block" href="#/app">Vào học</a>
          ${orders?.length ? `<h2 class="section">Lịch sử thanh toán</h2><div class="list">${orders.map(o => `<div class="item"><div class="grow"><b>${money(o.amountReceived || o.amount)}</b> · ${esc(o.code)}<div class="meta">${fmtDateTime(ms(o.createdAt))}</div></div><span class="badge ${ORDER[o.status]?.[1]}">${ORDER[o.status]?.[0]}</span></div>`).join("")}</div>` : ""}`;
        return;
      }
      const head = st === "expired"
        ? `<div class="notice warn">${icon("clock")}<span>Thuê bao đã hết hạn ngày <b>${fmtDate(exp)}</b>. Tiến độ và lịch sử vẫn được giữ; gia hạn để học tiếp.</span></div>`
        : st === "active" ? `<div class="notice ok">${icon("checkCircle")}<span>Đang hoạt động đến <b>${fmtDate(exp)}</b> (còn ${left} ngày). Gia hạn sẽ cộng thêm ${s.days || 365} ngày.</span></div>`
        : `<div class="notice ok">${icon("checkCircle")}<span>Hồ sơ đã được duyệt. Thanh toán để mở tất cả học phần.</span></div>`;
      root.innerHTML = `${head}
        <div class="card"><h2 style="margin:0">Gói truy cập toàn bộ học phần</h2>
          <div class="price" style="font-size:28px;margin:4px 0">${money(s.price)} <span class="muted small">/ ${s.days || 365} ngày</span></div>
          <div id="order">${orders === null ? skeleton(1, 220) : ""}</div></div>
        ${st === "active" ? `<a class="btn secondary block" href="#/app">Vào học</a>` : ""}
        <h2 class="section">Lịch sử thanh toán</h2><div class="list" id="hist"></div>`;
      if (orders === null) return;
      const box = $("#order", root);
      if (!s.bankAccount || !s.bankBin) {
        box.innerHTML = `<div class="notice warn">${icon("alert")}<span>Giảng viên chưa cài đặt tài khoản nhận tiền. Vui lòng quay lại sau.</span></div>`;
      } else if (!pending) {
        box.innerHTML = `<p class="muted">Bấm nút dưới để lấy mã QR và nội dung chuyển khoản riêng của bạn.</p>
          <button class="btn primary block" id="create">${icon("card", "sm")}${st === "unpaid" ? "Thanh toán" : "Gia hạn"} ${money(s.price)}</button>`;
        $("#create", root).onclick = createOrder;
      } else {
        const changed = pending.amount !== s.price;
        box.innerHTML = `
          ${changed ? `<div class="notice warn">Giá đã thay đổi. Huỷ đơn này và tạo đơn mới.</div>` : ""}
          <img class="qr" src="${esc(qrUrl(s, pending))}" alt="Mã QR chuyển khoản ${money(pending.amount)}" referrerpolicy="no-referrer" width="240" height="240">
          <p class="small muted" style="text-align:center">Mở ứng dụng ngân hàng → Quét mã QR</p>
          ${row("Ngân hàng", s.bankName)}${row("Số tài khoản", s.bankAccount, true)}${row("Chủ tài khoản", s.bankHolder)}
          ${row("Số tiền", money(pending.amount), String(pending.amount))}
          ${row("Nội dung", `<span class="paycode">${esc(pending.code)}</span>`, pending.code, true)}
          <div class="notice info" style="margin-top:12px">${icon("alert")}<span><b>Chuyển đúng số tiền và giữ nguyên nội dung.</b> Giảng viên đối soát và kích hoạt, thường trong ngày. Trang này tự cập nhật.</span></div>
          <div class="actions"><button class="btn secondary" id="sent">Tôi đã chuyển khoản</button><button class="btn ghost" id="cancel">Huỷ đơn</button></div>`;
        box.onclick = e => { const b = e.target.closest("[data-copy]"); if (b) copy(b.dataset.copy); };
        $("#sent", root).onclick = () => toast("Cảm ơn bạn! Nếu sau 1 ngày chưa được kích hoạt, hãy gửi ảnh biên nhận cho giảng viên kèm nội dung " + pending.code);
        $("#cancel", root).onclick = async () => {
          if (!(await confirmBox({ title: "Huỷ đơn này?", text: "Nếu bạn đã chuyển khoản, đừng huỷ — hãy chờ giảng viên xác nhận.", ok: "Huỷ đơn", danger: true }))) return;
          F.updateDoc(d("orders", pending.id), { status: "cancelled", closedAt: now() }).catch(err => toast(errMsg(err), { error: true }));
        };
      }
      $("#hist", root).innerHTML = orders.length ? orders.map(o => `
        <div class="item"><div class="grow"><b>${money(o.amountReceived || o.amount)}</b> · <span class="paycode" style="font-size:15px">${esc(o.code)}</span>
          <div class="meta">Tạo ${fmtDateTime(ms(o.createdAt))}${o.status === "paid" ? ` · Xác nhận ${fmtDateTime(ms(o.closedAt))} · Biên nhận ${esc(o.code)}` : ""}</div></div>
          <span class="badge ${ORDER[o.status]?.[1]}">${ORDER[o.status]?.[0] || o.status}</span></div>`).join("")
        : `<div class="empty" style="padding:24px">Chưa có giao dịch</div>`;
    };
    const row = (label, value, copyVal, raw) => `<div class="copyrow"><span class="muted">${label}</span><b>${raw ? value : esc(value || "—")}</b>
      ${copyVal ? `<button class="btn ghost sm" data-copy="${esc(copyVal === true ? value : copyVal)}">${icon("copy", "sm")}Chép</button>` : "<span></span>"}</div>`;
    const copy = v => navigator.clipboard?.writeText(v).then(() => toast("Đã chép: " + v), () => toast("Không chép được, hãy gõ tay", { error: true }));

    async function createOrder() {
      const s = store.settings, p = store.profile, code = newCode();
      $("#create", root).disabled = true;
      try {
        await F.setDoc(d("orders", code), { uid: store.user.uid, code, amount: s.price, days: s.days, status: "pending", createdAt: now(), studentCode: p.studentCode, fullName: p.fullName });
      } catch (err) { toast(errMsg(err), { error: true }); paint(); }
    }

    track(F.onSnapshot(F.query(c("orders"), F.where("uid", "==", store.user.uid)), snap => {
      orders = rows(snap).sort((a, b) => (ms(b.createdAt) || Date.now()) - (ms(a.createdAt) || Date.now()));
      paint();
    }, err => { root.innerHTML = `<div class="empty"><b>Không tải được thông tin thanh toán</b><p>${esc(errMsg(err))}</p><button class="btn secondary" onclick="location.reload()">Thử lại</button></div>`; }));
    paint();
    track(subscribe(paint));
  },
};
