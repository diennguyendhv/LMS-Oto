// Menu "Khác" của giảng viên.
import { store } from "../../store.js";
import { logout } from "../../nav.js";
import { icon } from "../../lib/icons.js";
import { $, esc } from "../../lib/ui.js";

export default {
  title: "Khác",
  render(root) {
    const item = (href, ic, label, sub) => `<a class="item" href="#/${href}">${icon(ic)}<div class="grow"><b>${label}</b><div class="meta">${sub}</div></div>${icon("chevron")}</a>`;
    root.innerHTML = `<h1>Khác</h1><div class="list">
      ${item("admin/thong-bao", "bell", "Thông báo", "Gửi thông báo cho sinh viên")}
      ${item("admin/cai-dat", "settings", "Cài đặt", "Học phí, tài khoản nhận tiền, thông tin trang")}
      ${item("admin/nhat-ky", "log", "Nhật ký thao tác", "Ai làm gì, lúc nào")}
      ${item("", "home", "Xem trang chủ", "Trang khách nhìn thấy")}</div>
      <p class="muted small">Đăng nhập: ${esc(store.user?.email || "")}</p>
      <button class="btn secondary block" id="out">${icon("logout", "sm")}Đăng xuất</button>`;
    $("#out", root).onclick = () => logout();
  },
};
