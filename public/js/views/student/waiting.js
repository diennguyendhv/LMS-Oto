// Trước khi được học: hoàn tất hồ sơ, xác thực email, chờ duyệt, bị từ chối, bị khoá.
import { auth, A, F, d, ms } from "../../fb.js";
import { store, state, emit, subscribe } from "../../store.js";
import { logout } from "../../nav.js";
import { APP } from "../../config.js";
import { icon } from "../../lib/icons.js";
import { $, esc, fmtDateTime, toast, errMsg, dialog } from "../../lib/ui.js";
import { profileFields, readProfile, showErrs, saveProfile } from "../public/auth.js";

const contact = () => {
  const s = store.settings || {};
  return s.contactPhone || s.contactEmail
    ? `<p class="small">Liên hệ giảng viên: ${s.contactPhone ? `<a href="tel:${esc(s.contactPhone)}">${esc(s.contactPhone)}</a>` : ""} ${s.contactEmail ? `<a href="mailto:${esc(s.contactEmail)}">${esc(s.contactEmail)}</a>` : ""}</p>` : "";
};

function summary(p) {
  return `<dl class="dl" style="margin-top:12px">
    <dt>Họ tên</dt><dd>${esc(p.fullName)}</dd><dt>Mã sinh viên</dt><dd>${esc(p.studentCode)}</dd>
    <dt>Lớp · Khoá</dt><dd>${esc(p.className)} · ${esc(p.cohort)}</dd><dt>Điện thoại</dt><dd>${esc(p.phone)}</dd>
    <dt>Email</dt><dd>${esc(p.email)}</dd><dt>Đăng ký lúc</dt><dd>${fmtDateTime(ms(p.createdAt))}</dd></dl>`;
}

let resendAt = 0; // thời điểm được gửi lại email xác thực

export default {
  title: "Trạng thái tài khoản",
  render(root, { track }) {
    const paint = () => {
      const st = state(), p = store.profile, u = store.user;
      if (st === "noprofile") {
        root.innerHTML = `<div class="card"><h1>Hoàn tất hồ sơ</h1>
          <p class="muted">Tài khoản ${esc(u.email)} chưa có hồ sơ sinh viên. Vui lòng điền để giảng viên duyệt.</p>
          <form id="f" novalidate>${profileFields()}
            <label class="check"><input type="checkbox" id="agree"><span>Tôi đồng ý <a href="#/dieu-khoan" target="_blank">Điều khoản</a> và <a href="#/chinh-sach-bao-mat" target="_blank">Chính sách bảo mật</a></span></label>
            <div class="ferr" id="agree_e"></div>
            <button class="btn primary block" id="b" style="margin-top:16px">Gửi hồ sơ</button></form>
          <button class="btn ghost block" id="out" style="margin-top:8px">Đăng xuất</button></div>`;
        $("#f", root).onsubmit = async e => {
          e.preventDefault();
          const { p: v, errs } = readProfile(root);
          if (!$("#agree", root).checked) errs.agree = "Bạn cần đồng ý chính sách để tiếp tục";
          if (!showErrs(root, errs, ["fullName", "studentCode", "className", "cohort", "phone", "agree"])) return;
          const b = $("#b", root); b.disabled = true;
          try { await saveProfile(u, v); }
          catch (err) {
            showErrs(root, err.code === "permission-denied" ? { studentCode: "Mã sinh viên đã có tài khoản. Liên hệ giảng viên nếu đó là bạn" } : {}, ["studentCode"]);
            if (err.code !== "permission-denied") toast(errMsg(err), { error: true });
            b.disabled = false;
          }
        };
      } else if (st === "locked") {
        root.innerHTML = `<div class="card"><span class="badge bad">${icon("lock", "sm")}Đã khoá</span>
          <h1 style="margin-top:10px">Tài khoản đang bị tạm khoá</h1>
          ${p.reviewNote ? `<div class="notice bad">Lý do: ${esc(p.reviewNote)}</div>` : ""}${contact()}
          <button class="btn secondary" id="out">Đăng xuất</button></div>`;
      } else if (st === "unverified") {
        root.innerHTML = `<div class="card"><span class="badge warn">${icon("mail", "sm")}Chưa xác thực email</span>
          <h1 style="margin-top:10px">Xác thực email của bạn</h1>
          <p>Hãy mở email <b>${esc(u.email)}</b> và bấm đường dẫn xác thực. Nếu chưa thấy, kiểm tra thư rác hoặc gửi lại sau 60 giây.</p>
          <div class="actions"><button class="btn primary" id="done">Tôi đã xác thực</button><button class="btn secondary" id="again">Gửi lại email</button></div>
          ${p ? `<h2 class="section">Hồ sơ đã gửi</h2>${summary(p)}` : ""}
          <button class="btn ghost" id="out" style="margin-top:12px">Đăng xuất</button></div>`;
        if (sessionStorage.getItem("lms_justRegistered")) { resendAt = Date.now() + 60000; sessionStorage.removeItem("lms_justRegistered"); }
        const again = $("#again", root);
        const tick = () => { if (!again.isConnected) return; const cool = Math.ceil((resendAt - Date.now()) / 1000); again.disabled = cool > 0; again.textContent = cool > 0 ? `Gửi lại sau ${cool}s` : "Gửi lại email"; if (cool > 0) setTimeout(tick, 1000); };
        tick();
        again.onclick = async () => {
          try { await A.sendEmailVerification(u); toast("Đã gửi lại email xác thực"); resendAt = Date.now() + 60000; tick(); }
          catch (err) { toast(errMsg(err), { error: true }); }
        };
        $("#done", root).onclick = async () => {
          await u.reload(); await u.getIdToken(true);
          if (!auth.currentUser.emailVerified) return toast("Email chưa được xác thực. Hãy bấm đường dẫn trong email trước", { error: true });
          await F.updateDoc(d("profiles", u.uid), { emailVerified: true }).catch(() => {});
          store.user = auth.currentUser; emit();
        };
      } else if (st === "pending" || st === "rejected") {
        const rej = st === "rejected";
        root.innerHTML = `<div class="card">
          <span class="badge ${rej ? "bad" : "warn"}">${icon(rej ? "alert" : "clock", "sm")}${rej ? "Hồ sơ bị từ chối" : "Đang chờ duyệt"}</span>
          <h1 style="margin-top:10px">${rej ? "Hồ sơ cần chỉnh sửa" : "Giảng viên đang duyệt hồ sơ"}</h1>
          ${rej ? `<div class="notice bad">Lý do: ${esc(p.reviewNote || "—")}</div><p>Sửa thông tin rồi bấm <b>Gửi lại hồ sơ</b>.</p>`
                : `<p class="muted">Bạn sẽ ${store.settings?.free ? "" : "thanh toán và "}học được ngay sau khi hồ sơ được duyệt. Trang này tự cập nhật.</p>`}
          ${summary(p)}
          <div class="actions"><button class="btn secondary" id="edit">${icon("edit", "sm")}Sửa thông tin</button>
          ${rej ? `<button class="btn primary" id="resend">Gửi lại hồ sơ</button>` : ""}</div>${contact()}
          <button class="btn ghost" id="out" style="margin-top:8px">Đăng xuất</button></div>`;
        $("#edit", root).onclick = () => editBasic(p);
        if (rej) $("#resend", root).onclick = () => F.updateDoc(d("profiles", u.uid), { status: "pending" })
          .then(() => toast("Đã gửi lại hồ sơ")).catch(err => toast(errMsg(err), { error: true }));
      } else {
        root.innerHTML = `<div class="skel" style="height:160px"></div>`;
      }
      // Email đã xác thực nhưng hồ sơ chưa ghi nhận -> ghi nhận
      if (u?.emailVerified && p && p.emailVerified === false && p.status !== "locked") F.updateDoc(d("profiles", u.uid), { emailVerified: true }).catch(() => {});
      const out = $("#out", root); if (out) out.onclick = () => logout();
    };
    paint();
    track(subscribe(() => { if (state() !== "noprofile") paint(); }));
  },
};

export async function editBasic(p, phoneOnly = false) {
  const v = await dialog({
    title: "Sửa thông tin", ok: "Lưu",
    fields: phoneOnly ? [{ id: "phone", label: "Số điện thoại", value: p.phone, required: true, max: 20 }] : [
      { id: "fullName", label: "Họ và tên", value: p.fullName, required: true, minLen: 2, max: 100 },
      { id: "className", label: "Lớp", value: p.className, required: true, max: 40 },
      { id: "cohort", label: "Khoá", value: p.cohort, required: true, max: 20 },
      { id: "phone", label: "Số điện thoại", value: p.phone, required: true, max: 20 },
    ],
  });
  if (!v) return;
  if (v.phone) v.phone = v.phone.replace(/[^\d+]/g, "");
  if (v.phone && v.phone.replace(/\D/g, "").length < 9) return toast("Số điện thoại chưa đúng", { error: true });
  if (v.className) v.className = v.className.toUpperCase();
  if (v.cohort) v.cohort = v.cohort.toUpperCase();
  try { await F.updateDoc(d("profiles", store.user.uid), v); toast("Đã lưu thông tin"); }
  catch (err) { toast(errMsg(err), { error: true }); }
}
