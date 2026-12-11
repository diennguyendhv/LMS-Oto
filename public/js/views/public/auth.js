// Đăng ký, đăng nhập, quên mật khẩu.
import { auth, A, F, db, d, now } from "../../fb.js";
import { APP } from "../../config.js";
import { icon } from "../../lib/icons.js";
import { $, $$, esc, errMsg } from "../../lib/ui.js";
import { store, emit } from "../../store.js";

// Chuẩn hoá mã sinh viên: bỏ khoảng trắng, chữ hoa
export const normCode = s => String(s || "").replace(/\s+/g, "").toUpperCase();

export function passwordField(id, label, hint = "", auto = "current-password") {
  return `<div class="field"><label for="${id}">${label}</label>
    <div class="pw"><input class="input" id="${id}" type="password" autocomplete="${auto}" maxlength="128" required>
    <button type="button" class="icon-btn" data-eye="${id}" aria-label="Hiện mật khẩu">${icon("eye")}</button></div>
    ${hint ? `<div class="hint">${hint}</div>` : ""}<div class="ferr" id="${id}_e"></div></div>`;
}
export function bindEyes(root) {
  $$("[data-eye]", root).forEach(b => b.onclick = () => {
    const i = $("#" + b.dataset.eye, root), show = i.type === "password";
    i.type = show ? "text" : "password";
    b.innerHTML = icon(show ? "eyeOff" : "eye");
    b.setAttribute("aria-label", show ? "Ẩn mật khẩu" : "Hiện mật khẩu");
  });
}
const field = (id, label, attrs = "", hint = "") => `<div class="field"><label for="${id}">${label}</label>
  <input class="input" id="${id}" ${attrs}>${hint ? `<div class="hint">${hint}</div>` : ""}<div class="ferr" id="${id}_e"></div></div>`;

// Các trường hồ sơ dùng chung (đăng ký + hoàn tất hồ sơ)
export const profileFields = (p = {}) =>
  field("fullName", "Họ và tên", `autocomplete="name" maxlength="100" required value="${esc(p.fullName || "")}"`) +
  field("studentCode", "Mã sinh viên", `maxlength="20" autocapitalize="characters" required value="${esc(p.studentCode || "")}"`, "Nhập đúng mã sinh viên của trường") +
  `<div class="grid" style="gap:0 12px">` +
  field("className", "Lớp", `maxlength="40" required value="${esc(p.className || "")}"`, "Ví dụ: DHOTO18A") +
  field("cohort", "Khoá", `maxlength="20" required value="${esc(p.cohort || "")}"`, "Ví dụ: K18") + `</div>` +
  field("phone", "Số điện thoại", `type="tel" inputmode="tel" autocomplete="tel" maxlength="20" required value="${esc(p.phone || "")}"`);

export function readProfile(root) {
  const v = id => $("#" + id, root).value.trim();
  const p = { fullName: v("fullName").replace(/\s+/g, " "), studentCode: normCode(v("studentCode")), className: v("className").toUpperCase(), cohort: v("cohort").toUpperCase(), phone: v("phone").replace(/[^\d+]/g, "") };
  const errs = {};
  if (p.fullName.length < 2) errs.fullName = "Vui lòng nhập họ tên";
  if (!/^[A-Z0-9]{4,20}$/.test(p.studentCode)) errs.studentCode = "Mã sinh viên gồm 4–20 chữ cái/số";
  if (!p.className) errs.className = "Vui lòng nhập lớp";
  if (!p.cohort) errs.cohort = "Vui lòng nhập khoá";
  if (p.phone.replace(/\D/g, "").length < 9) errs.phone = "Số điện thoại chưa đúng";
  return { p, errs };
}
export function showErrs(root, errs, ids) {
  let first = null;
  for (const id of ids) {
    const e = $("#" + id + "_e", root), inp = $("#" + id, root);
    if (e) e.textContent = errs[id] || "";
    inp?.setAttribute("aria-invalid", errs[id] ? "true" : "false");
    if (errs[id] && !first) first = inp;
  }
  first?.focus();
  return !first;
}

// Ghi hồ sơ + giữ chỗ mã SV trong cùng 1 lô (mã trùng -> bị chặn)
export async function saveProfile(user, p) {
  const b = F.writeBatch(db);
  b.set(d("profiles", user.uid), {
    ...p, email: user.email, status: "pending", expiresAt: null, emailVerified: false,
    consentVersion: APP.consentVersion, consentAt: now(), createdAt: now(),
  });
  b.set(d("studentCodes", p.studentCode), { uid: user.uid });
  await b.commit();
}

export const login = {
  title: "Đăng nhập",
  render(root, { go }) {
    root.innerHTML = `<div class="auth-box card">
      <h1>Đăng nhập</h1>
      <div class="form-err" id="fe" role="alert"></div>
      <form id="f" novalidate>
        ${field("email", "Email", `type="email" autocomplete="email" maxlength="120" required`)}
        ${passwordField("pass", "Mật khẩu")}
        <label class="check" style="margin-bottom:16px"><input type="checkbox" id="remember" checked>Ghi nhớ trên thiết bị này</label>
        <button class="btn primary block" id="b">Đăng nhập</button>
      </form>
      <div class="actions" style="justify-content:space-between"><a href="#/quen-mat-khau">Quên mật khẩu?</a><a href="#/dang-ky">Tạo tài khoản</a></div>
    </div>`;
    bindEyes(root);
    $("#f", root).onsubmit = async e => {
      e.preventDefault();
      const email = $("#email", root).value.trim(), pass = $("#pass", root).value;
      if (!showErrs(root, { email: email.includes("@") ? "" : "Vui lòng nhập email", pass: pass ? "" : "Vui lòng nhập mật khẩu" }, ["email", "pass"])) return;
      const b = $("#b", root); b.disabled = true; $("#fe", root).textContent = "";
      try {
        await A.setPersistence(auth, $("#remember", root).checked ? A.browserLocalPersistence : A.browserSessionPersistence);
        await A.signInWithEmailAndPassword(auth, email, pass);
      } catch (err) { $("#fe", root).textContent = errMsg(err); b.disabled = false; }
    };
  },
};

export const register = {
  title: "Tạo tài khoản",
  render(root, { go }) {
    root.innerHTML = `<div class="auth-box card">
      <h1>Tạo tài khoản</h1>
      <p class="muted">Mã sinh viên và lớp phải đúng thông tin của trường để được duyệt.</p>
      <div class="form-err" id="fe" role="alert"></div>
      <form id="f" novalidate>
        ${profileFields()}
        ${field("email", "Email", `type="email" autocomplete="email" maxlength="120" required`, "Dùng email bạn mở được để xác thực")}
        ${passwordField("pass", "Mật khẩu", `Tối thiểu ${APP.minPassword} ký tự`, "new-password")}
        ${passwordField("pass2", "Nhập lại mật khẩu", "", "new-password")}
        <label class="check"><input type="checkbox" id="agree">
          <span>Tôi đã đọc và đồng ý <a href="#/dieu-khoan" target="_blank">Điều khoản sử dụng</a> và <a href="#/chinh-sach-bao-mat" target="_blank">Chính sách bảo mật</a></span></label>
        <div class="ferr" id="agree_e"></div>
        <button class="btn primary block" id="b" style="margin-top:16px">Tạo tài khoản</button>
      </form>
      <p class="muted small" style="margin-top:12px">Đã có tài khoản? <a href="#/dang-nhap">Đăng nhập</a></p>
    </div>`;
    bindEyes(root);
    $("#f", root).onsubmit = async e => {
      e.preventDefault();
      const { p, errs } = readProfile(root);
      const email = $("#email", root).value.trim(), pass = $("#pass", root).value;
      if (!/^\S+@\S+\.\S+$/.test(email)) errs.email = "Email chưa đúng định dạng";
      if (pass.length < APP.minPassword) errs.pass = `Mật khẩu cần tối thiểu ${APP.minPassword} ký tự`;
      if ($("#pass2", root).value !== pass) errs.pass2 = "Hai mật khẩu chưa khớp";
      if (!$("#agree", root).checked) errs.agree = "Bạn cần đồng ý chính sách để tiếp tục";
      if (!showErrs(root, errs, ["fullName", "studentCode", "className", "cohort", "phone", "email", "pass", "pass2", "agree"])) return;
      const b = $("#b", root); b.disabled = true; $("#fe", root).textContent = "";
      let cred = null;
      store.busy = true;
      try {
        cred = await A.createUserWithEmailAndPassword(auth, email, pass);
        await saveProfile(cred.user, p);
        A.sendEmailVerification(cred.user).catch(() => {});
        sessionStorage.setItem("lms_justRegistered", "1");
        store.busy = false;
        go("cho-duyet"); emit();
      } catch (err) {
        if (cred && err.code === "permission-denied") {
          // Mã SV đã có người dùng: xoá tài khoản vừa tạo để không để lại tài khoản mồ côi
          await cred.user.delete().catch(() => A.signOut(auth));
          showErrs(root, { studentCode: "Mã sinh viên đã có tài khoản. Nếu là bạn, hãy đăng nhập hoặc liên hệ giảng viên" }, ["studentCode"]);
        } else {
          $("#fe", root).textContent = errMsg(err);
          if (cred) await cred.user.delete().catch(() => A.signOut(auth));
        }
        store.busy = false;
        b.disabled = false;
      }
    };
  },
};

export const forgot = {
  title: "Quên mật khẩu",
  render(root) {
    root.innerHTML = `<div class="auth-box card">
      <h1>Quên mật khẩu</h1>
      <p class="muted">Nhập email đã đăng ký, chúng tôi gửi đường dẫn đặt lại mật khẩu.</p>
      <div id="msg"></div>
      <form id="f" novalidate>${field("email", "Email", `type="email" autocomplete="email" maxlength="120" required`)}
      <button class="btn primary block" id="b">Gửi hướng dẫn</button></form>
      <p class="small" style="margin-top:12px"><a href="#/dang-nhap">Quay lại đăng nhập</a></p></div>`;
    $("#f", root).onsubmit = async e => {
      e.preventDefault();
      const email = $("#email", root).value.trim();
      if (!showErrs(root, { email: email.includes("@") ? "" : "Vui lòng nhập email" }, ["email"])) return;
      const b = $("#b", root); b.disabled = true;
      try { await A.sendPasswordResetEmail(auth, email); } catch (err) {
        if (err.code === "auth/too-many-requests") { $("#msg", root).innerHTML = `<div class="notice bad">${esc(errMsg(err))}</div>`; b.disabled = false; return; }
      }
      // Không tiết lộ email có tồn tại hay không
      $("#msg", root).innerHTML = `<div class="notice ok">${icon("mail")}<span>Nếu thông tin tồn tại, chúng tôi đã gửi hướng dẫn. Kiểm tra cả thư rác.</span></div>`;
      setTimeout(() => (b.disabled = false), 60000);
    };
  },
};
