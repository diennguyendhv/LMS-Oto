// Tài khoản sinh viên: hồ sơ, đổi mật khẩu, thanh toán, đăng xuất.
import { auth, A, ms } from "../../fb.js";
import { store, state, subscribe, expiresAt, freeMode, STATUS } from "../../store.js";
import { logout } from "../../nav.js";
import { APP } from "../../config.js";
import { icon } from "../../lib/icons.js";
import { $, esc, fmtDate, toast, errMsg, dialog } from "../../lib/ui.js";
import { editBasic } from "./waiting.js";

export default {
  title: "Tài khoản",
  render(root, { track }) {
    const paint = () => {
      const p = store.profile, st = state();
      if (!p) { root.innerHTML = `<div class="skel" style="height:200px"></div>`; return; }
      const [label, tone] = STATUS[st] || STATUS[p.status] || ["—", "mute"];
      const basicEditable = ["pending", "rejected"].includes(p.status);
      root.innerHTML = `<h1>Tài khoản</h1>
        <div class="card"><div class="row"><div class="grow"><h2 style="margin:0">${esc(p.fullName)}</h2><div class="muted">${esc(p.studentCode)} · ${esc(p.className)} · ${esc(p.cohort)}</div></div>
          <span class="badge ${tone}">${label}</span></div>
          <dl class="dl" style="margin-top:14px"><dt>Email</dt><dd>${esc(p.email)}</dd><dt>Điện thoại</dt><dd>${esc(p.phone)}</dd>
          <dt>Hạn sử dụng</dt><dd>${freeMode() ? "Miễn phí (giai đoạn đầu)" : expiresAt() ? fmtDate(expiresAt()) : "Chưa thanh toán"}</dd></dl>
          <p class="hint">${basicEditable ? "" : "Họ tên, mã SV, lớp đã được duyệt — liên hệ giảng viên nếu cần sửa."}</p></div>
        <div class="list">
          <button class="item" id="edit">${icon("edit")}<span class="grow">${basicEditable ? "Sửa thông tin" : "Sửa số điện thoại"}</span>${icon("chevron")}</button>
          <button class="item" id="pw">${icon("lock")}<span class="grow">Đổi mật khẩu</span>${icon("chevron")}</button>
          ${p.status === "approved" && !freeMode() ? `<a class="item" href="#/thanh-toan">${icon("card")}<span class="grow">Thanh toán / gia hạn · lịch sử</span>${icon("chevron")}</a>` : ""}
          <a class="item" href="#/chinh-sach-bao-mat">${icon("file")}<span class="grow">Chính sách bảo mật</span>${icon("chevron")}</a>
        </div>
        <button class="btn secondary block" id="out">${icon("logout", "sm")}Đăng xuất</button>`;
      $("#edit", root).onclick = () => editBasic(p, !basicEditable);
      $("#pw", root).onclick = changePassword;
      $("#out", root).onclick = () => logout();
    };
    paint();
    track(subscribe(paint));
  },
};

async function changePassword() {
  const v = await dialog({
    title: "Đổi mật khẩu", ok: "Đổi mật khẩu",
    fields: [{ id: "old", label: "Mật khẩu hiện tại", type: "password", required: true, max: 128 },
      { id: "nw", label: "Mật khẩu mới", type: "password", required: true, minLen: APP.minPassword, max: 128, hint: `Tối thiểu ${APP.minPassword} ký tự` }],
  });
  if (!v) return;
  try {
    const u = auth.currentUser;
    await A.reauthenticateWithCredential(u, A.EmailAuthProvider.credential(u.email, v.old));
    await A.updatePassword(u, v.nw);
    toast("Đã đổi mật khẩu");
  } catch (e) { toast(errMsg(e), { error: true }); }
}
