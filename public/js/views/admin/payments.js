// Đối soát thanh toán: giảng viên xem sao kê ngân hàng, xác nhận đơn đã nhận đủ tiền -> kích hoạt / gia hạn đúng 1 lần.
import { F, d, c, db, rows, ms, now, auth } from "../../fb.js";
import { icon } from "../../lib/icons.js";
import { $, esc, money, fmtDate, fmtDateTime, DAY, toast, errMsg, dialog, skeleton, downloadCsv, fold, debounce } from "../../lib/ui.js";
import { ORDER } from "../student/pay.js";

let tab = "pending";

export default {
  title: "Thanh toán",
  render(root, { track }) {
    let list = null;
    root.innerHTML = `<h1>Thanh toán</h1>
      <div class="notice info">${icon("alert")}<span>Mở sao kê ngân hàng, tìm giao dịch có <b>nội dung trùng mã đơn</b> (OTO…) rồi bấm <b>Xác nhận đã nhận</b>. Không xác nhận chỉ dựa vào ảnh chụp.</span></div>
      <div class="toolbar"><input class="input" id="q" type="search" placeholder="Tìm mã đơn, tên, mã SV" aria-label="Tìm đơn">
        <button class="btn secondary" id="csv">${icon("download", "sm")}Xuất CSV</button></div>
      <div class="chips" id="tabs"></div><div id="list">${skeleton(3, 110)}</div>`;
    const filtered = () => {
      const q = fold($("#q", root).value.trim());
      return list.filter(o => (tab === "all" || o.status === tab) && (!q || fold([o.code, o.fullName, o.studentCode, o.txRef].join(" ")).includes(q)));
    };
    const paint = () => {
      if (!list) return;
      $("#tabs", root).innerHTML = [["pending", "Chờ xác nhận"], ["paid", "Đã xác nhận"], ["cancelled", "Đã huỷ"], ["all", "Tất cả"]].map(([k, l]) =>
        `<button class="chip ${k === tab ? "on" : ""}" data-t="${k}">${l}<b>${k === "all" ? list.length : list.filter(o => o.status === k).length}</b></button>`).join("");
      const f = filtered().sort((a, b) => (ms(b.createdAt) || 0) - (ms(a.createdAt) || 0));
      $("#list", root).innerHTML = f.length ? f.map(o => `<div class="card" data-id="${esc(o.id)}">
        <div class="row"><div class="grow"><span class="paycode">${esc(o.code)}</span><div><b>${esc(o.fullName)}</b> <span class="muted">· ${esc(o.studentCode)}</span></div>
          <div class="muted small">${money(o.amount)} / ${o.days} ngày · tạo ${fmtDateTime(ms(o.createdAt))}</div>
          ${o.status === "paid" ? `<div class="small">Đã nhận ${money(o.amountReceived)}${o.amountReceived > o.amount ? ` <span class="badge warn">Thừa ${money(o.amountReceived - o.amount)}</span>` : ""}${o.txRef ? ` · Mã GD ${esc(o.txRef)}` : ""} · ${fmtDateTime(ms(o.closedAt))} · hạn mới ${fmtDate(ms(o.newExpiresAt))}</div>` : ""}
          ${o.reason && o.status !== "pending" ? `<div class="small muted">Ghi chú: ${esc(o.reason)}</div>` : ""}</div>
          <span class="badge ${ORDER[o.status]?.[1]}">${ORDER[o.status]?.[0]}</span></div>
        ${o.status === "pending" ? `<div class="actions"><button class="btn primary sm" data-a="pay">${icon("check", "sm")}Xác nhận đã nhận</button><button class="btn secondary sm" data-a="cancel">Huỷ đơn</button></div>` : ""}
      </div>`).join("") : `<div class="empty">${icon("card")}<b>Không có đơn ở mục này</b></div>`;
    };
    $("#tabs", root).onclick = e => { const t = e.target.closest("[data-t]"); if (t) { tab = t.dataset.t; paint(); } };
    $("#q", root).oninput = debounce(paint, 200);
    $("#list", root).onclick = e => {
      const b = e.target.closest("[data-a]"); if (!b) return;
      const o = list.find(x => x.id === b.closest("[data-id]").dataset.id);
      (b.dataset.a === "pay" ? confirmPaid : cancel)(o, b);
    };
    $("#csv", root).onclick = () => downloadCsv(`thanh-toan-${new Date().toISOString().slice(0, 10)}.csv`,
      ["Mã đơn", "Họ tên", "Mã SV", "Giá gói", "Đã nhận", "Số ngày", "Trạng thái", "Mã giao dịch", "Tạo lúc", "Xác nhận lúc", "Ghi chú"],
      filtered().map(o => [o.code, o.fullName, o.studentCode, o.amount, o.amountReceived ?? "", o.days, ORDER[o.status]?.[0], o.txRef ?? "", fmtDateTime(ms(o.createdAt)), fmtDateTime(ms(o.closedAt)), o.reason ?? ""]));
    track(F.onSnapshot(c("orders"), s => { list = rows(s); paint(); },
      e => ($("#list", root).innerHTML = `<div class="empty"><b>Không tải được giao dịch</b><p>${esc(errMsg(e))}</p></div>`)));
  },
};

async function confirmPaid(o, btn) {
  const v = await dialog({
    title: `Xác nhận đã nhận tiền ${o.code}`, text: `${o.fullName} · ${o.studentCode} · giá gói ${money(o.amount)}`, ok: "Xác nhận & kích hoạt",
    fields: [
      { id: "amount", label: "Số tiền thực nhận (đ)", type: "number", value: o.amount, required: true },
      { id: "txRef", label: "Mã giao dịch ngân hàng (nếu có)", max: 80 },
      { id: "reason", label: "Ghi chú", value: "Đã đối chiếu sao kê ngân hàng", required: true, minLen: 3, max: 500 },
    ],
  });
  if (!v) return;
  const amount = Math.round(v.amount);
  if (amount < o.amount) return toast(`Chuyển thiếu (${money(amount)} < ${money(o.amount)}). Chưa kích hoạt — liên hệ sinh viên chuyển bù.`, { error: true });
  btn.disabled = true;
  try {
    // Giao dịch: chỉ kích hoạt nếu đơn còn "chờ" (chống bấm 2 lần / 2 máy cùng bấm)
    const until = await F.runTransaction(db, async t => {
      const os = await t.get(d("orders", o.id)), ps = await t.get(d("profiles", o.uid));
      if (os.data()?.status !== "pending") throw Object.assign(new Error("Đơn này đã được xử lý"), { code: "already" });
      const base = Math.max(Date.now(), ms(ps.data()?.expiresAt) || 0); // còn hạn: cộng nối tiếp; hết hạn: tính từ bây giờ
      const exp = F.Timestamp.fromMillis(base + os.data().days * DAY);
      t.update(d("orders", o.id), { status: "paid", closedAt: now(), amountReceived: amount, txRef: v.txRef, reason: v.reason, decidedBy: auth.currentUser.uid, newExpiresAt: exp });
      t.update(d("profiles", o.uid), { expiresAt: exp });
      t.set(F.doc(c("audit")), { actor: auth.currentUser.uid, action: "payment", entity: "order", entityId: o.id,
        summary: `Xác nhận ${money(amount)} cho ${o.fullName} (${o.studentCode}), hạn mới ${fmtDate(exp.toMillis())}${amount > o.amount ? `, thừa ${money(amount - o.amount)}` : ""}`, reason: v.reason, at: now() });
      return exp.toMillis();
    });
    toast(`Đã kích hoạt ${o.fullName} đến ${fmtDate(until)}${amount > o.amount ? ". Có tiền thừa cần hoàn/ghi có" : ""}`);
  } catch (e) { toast(e.code === "already" ? e.message : errMsg(e), { error: true }); btn.disabled = false; }
}

async function cancel(o, btn) {
  const v = await dialog({ title: `Huỷ đơn ${o.code}?`, text: "Chỉ huỷ khi chắc chắn chưa nhận tiền.", ok: "Huỷ đơn", danger: true,
    fields: [{ id: "reason", label: "Lý do", required: true, minLen: 3, max: 500 }] });
  if (!v) return;
  btn.disabled = true;
  try {
    const b = F.writeBatch(db);
    b.update(d("orders", o.id), { status: "cancelled", closedAt: now(), reason: v.reason, decidedBy: auth.currentUser.uid });
    b.set(F.doc(c("audit")), { actor: auth.currentUser.uid, action: "cancel", entity: "order", entityId: o.id, summary: `Huỷ đơn ${o.code} của ${o.fullName}`, reason: v.reason, at: now() });
    await b.commit();
    toast("Đã huỷ đơn");
  } catch (e) { toast(errMsg(e), { error: true }); btn.disabled = false; }
}
