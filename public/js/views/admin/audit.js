// Nhật ký thao tác (chỉ đọc, không sửa/xoá được).
import { F, c, rows, ms } from "../../fb.js";
import { icon } from "../../lib/icons.js";
import { $, esc, fmtDateTime, skeleton, errMsg } from "../../lib/ui.js";

const LABEL = { approve: "Duyệt", reject: "Từ chối", lock: "Khoá", unlock: "Mở khoá", extend: "Gia hạn tay", payment: "Xác nhận tiền", cancel: "Huỷ đơn",
  create: "Thêm", update: "Sửa", publish: "Công bố", hide: "Ẩn", upload: "Tải tệp", replace: "Thay tệp", settings: "Cài đặt", export: "Xuất CSV" };

export default {
  title: "Nhật ký",
  back: "admin/khac",
  render(root) {
    root.innerHTML = `<h1>Nhật ký thao tác</h1><p class="muted">200 thao tác gần nhất. Không thể sửa hay xoá.</p><div id="l">${skeleton(4, 64)}</div>`;
    F.getDocs(F.query(c("audit"), F.orderBy("at", "desc"), F.limit(200))).then(s => {
      const list = rows(s);
      $("#l", root).innerHTML = list.length ? `<div class="list">${list.map(a => `<div class="item"><div class="grow">
        <span class="badge info">${esc(LABEL[a.action] || a.action)}</span> ${esc(a.summary)}
        ${a.reason ? `<div class="meta">Lý do: ${esc(a.reason)}</div>` : ""}<div class="meta">${fmtDateTime(ms(a.at))}</div></div></div>`).join("")}</div>`
        : `<div class="empty">${icon("log")}<b>Chưa có thao tác nào</b></div>`;
    }).catch(e => ($("#l", root).innerHTML = `<div class="empty"><b>Không tải được nhật ký</b><p>${esc(errMsg(e))}</p></div>`));
  },
};
