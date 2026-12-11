// Tổng quan giảng viên: hồ sơ chờ duyệt, đơn chờ xác nhận, đang học, sắp hết hạn, doanh thu.
import { F, c, rows, ms } from "../../fb.js";
import { profileState, freeMode } from "../../store.js";
import { APP } from "../../config.js";
import { icon } from "../../lib/icons.js";
import { $, esc, money, daysLeft, skeleton, errMsg } from "../../lib/ui.js";

export default {
  title: "Tổng quan",
  render(root) {
    root.innerHTML = `<h1>Tổng quan</h1><div id="b">${skeleton(1, 100)}${skeleton(1, 160)}</div>`;
    Promise.all([F.getDocs(c("profiles")), F.getDocs(c("orders")), F.getDocs(F.query(c("courses")))]).then(([ps, os, cs]) => {
      const profiles = rows(ps), orders = rows(os), courses = rows(cs);
      const st = profiles.map(p => ({ ...p, st: profileState(p) }));
      const count = k => st.filter(p => p.st === k).length;
      const soon = st.filter(p => p.st === "active" && daysLeft(ms(p.expiresAt)) <= APP.remindDays).length;
      const paid = orders.filter(o => o.status === "paid");
      const now = new Date(), m0 = new Date(now.getFullYear(), now.getMonth(), 1).getTime(), y0 = new Date(now.getFullYear(), 0, 1).getTime();
      const rev = from => paid.filter(o => ms(o.closedAt) >= from).reduce((s, o) => s + (o.amount || 0), 0);
      const over = paid.reduce((s, o) => s + Math.max(0, (o.amountReceived || 0) - (o.amount || 0)), 0);
      const pend = count("pending"), pendOrders = orders.filter(o => o.status === "pending").length;
      $("#b", root).innerHTML = `
        ${pend ? `<a class="btn primary block" href="#/admin/sinh-vien" style="margin-bottom:12px">${icon("users", "sm")}Duyệt ${pend} hồ sơ đang chờ</a>` : ""}
        ${pendOrders ? `<a class="btn accent block" href="#/admin/thanh-toan" style="margin-bottom:12px">${icon("card", "sm")}${pendOrders} đơn chờ xác nhận tiền</a>` : ""}
        <div class="kpis">
          <a class="kpi" href="#/admin/sinh-vien"><div class="v">${count("active")}</div><div class="l">Đang học</div></a>
          <a class="kpi" href="#/admin/sinh-vien"><div class="v">${soon}</div><div class="l">Sắp hết hạn (≤${APP.remindDays} ngày)</div></a>
          <a class="kpi" href="#/admin/sinh-vien"><div class="v">${pend}</div><div class="l">Chờ duyệt</div></a>
          <a class="kpi" href="#/admin/sinh-vien"><div class="v">${count("expired")}</div><div class="l">Hết hạn</div></a>
        </div>
        <div class="kpis">
          <div class="kpi"><div class="v" style="font-size:20px">${money(rev(m0))}</div><div class="l">Doanh thu tháng này</div></div>
          <div class="kpi"><div class="v" style="font-size:20px">${money(rev(y0))}</div><div class="l">Doanh thu năm nay</div></div>
          <div class="kpi"><div class="v" style="font-size:20px">${count("unpaid")}</div><div class="l">Đã duyệt, chưa trả</div></div>
          <div class="kpi"><div class="v" style="font-size:20px">${money(over)}</div><div class="l">Tiền chuyển thừa cần xử lý</div></div>
        </div>
        ${freeMode() ? `<div class="notice ok">${icon("checkCircle")}<span>Đang bật <b>miễn phí</b>: sinh viên được duyệt là học ngay. Đổi trong <a href="#/admin/cai-dat">Cài đặt</a>.</span></div>` : ""}
        ${courses.length ? "" : `<div class="notice info">${icon("layers")}<span>Chưa có học phần nào. <a href="#/admin/hoc-phan">Thêm học phần đầu tiên</a>.</span></div>`}
        <p class="muted small">Doanh thu tính theo đơn đã xác nhận (giá gói); phần chuyển thừa tách riêng.</p>`;
    }).catch(e => {
      $("#b", root).innerHTML = `<div class="empty"><b>Không tải được báo cáo này</b><p>${esc(errMsg(e))}</p><button class="btn secondary" id="rt">Thử lại</button></div>`;
      $("#rt", root).onclick = () => location.reload();
    });
  },
};
