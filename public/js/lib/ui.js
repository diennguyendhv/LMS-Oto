// Tiện ích giao diện dùng chung.
export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
export const DAY = 86400000;
export const money = n => (Number(n) || 0).toLocaleString("vi-VN") + "đ";
const pad = n => String(n).padStart(2, "0");
export const fmtDate = t => { if (!t) return "—"; const d = new Date(t); return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`; };
export const fmtDateTime = t => { if (!t) return "—"; const d = new Date(t); return `${pad(d.getHours())}:${pad(d.getMinutes())} ${fmtDate(t)}`; };
export const daysLeft = t => (t ? Math.ceil((t - Date.now()) / DAY) : 0);
// Bỏ dấu tiếng Việt để tìm kiếm
export const fold = s => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/g, "d").replace(/Đ/g, "D").toLowerCase();
export const slugify = s => fold(s).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 80) || "hoc-phan";
export const debounce = (f, ms = 300) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => f(...a), ms); }; };

let toastTimer;
export function toast(msg, { error = false, action } = {}) {
  $$(".toast").forEach(t => t.remove());
  clearTimeout(toastTimer);
  const t = document.createElement("div");
  t.className = "toast" + (error ? " error" : "");
  t.setAttribute("role", error ? "alert" : "status");
  t.innerHTML = `<span>${esc(msg)}</span>`;
  if (action) { const b = document.createElement("button"); b.textContent = action.label; b.onclick = () => { action.run(); t.remove(); }; t.append(b); }
  const x = document.createElement("button"); x.textContent = "Đóng"; x.onclick = () => t.remove(); t.append(x);
  document.body.append(t);
  if (!error) toastTimer = setTimeout(() => t.remove(), 3500); // lỗi cần đọc: không tự tắt
}

// Hộp thoại: xác nhận hoặc nhập vài trường. fields: [{id,label,type,value,required,min,max,hint}]
export function dialog({ title, text = "", ok = "Đồng ý", danger = false, fields = [] }) {
  return new Promise(resolve => {
    const prev = document.activeElement;
    const el = document.createElement("div");
    el.className = "sheet-bg";
    el.innerHTML = `<form class="sheet" role="dialog" aria-modal="true" aria-labelledby="dlgT" novalidate>
      <h2 id="dlgT">${esc(title)}</h2>${text ? `<p class="muted">${esc(text)}</p>` : ""}
      ${fields.map(f => `<div class="field"><label for="dlg_${f.id}">${esc(f.label)}</label>
        ${f.type === "textarea" ? `<textarea class="input" id="dlg_${f.id}" rows="3" maxlength="${f.max || 500}">${esc(f.value ?? "")}</textarea>`
          : `<input class="input" id="dlg_${f.id}" type="${f.type || "text"}" value="${esc(f.value ?? "")}" ${f.type === "number" ? `inputmode="numeric" min="${f.min ?? 0}"` : `maxlength="${f.max || 200}"`}>`}
        ${f.hint ? `<div class="hint">${esc(f.hint)}</div>` : ""}<div class="ferr" id="dlg_${f.id}_e"></div></div>`).join("")}
      <div class="sheet-acts"><button type="button" class="btn secondary" data-r="0">Huỷ</button>
      <button type="submit" class="btn ${danger ? "danger" : "primary"}">${esc(ok)}</button></div></form>`;
    const form = $("form", el);
    const close = v => { el.remove(); document.removeEventListener("keydown", key); prev?.focus?.(); resolve(v); };
    const key = e => { if (e.key === "Escape") close(null); };
    form.onsubmit = e => {
      e.preventDefault();
      const out = {}; let bad = false;
      for (const f of fields) {
        const inp = $("#dlg_" + f.id, el), v = inp.value.trim();
        const err = f.required && v.length < (f.minLen || 1) ? `Vui lòng nhập ${f.label.toLowerCase()}${f.minLen ? ` (ít nhất ${f.minLen} ký tự)` : ""}` : "";
        $("#dlg_" + f.id + "_e", el).textContent = err;
        if (err) { if (!bad) inp.focus(); bad = true; }
        out[f.id] = f.type === "number" ? Number(v) : v;
      }
      if (!bad) close(out);
    };
    $("[data-r='0']", el).onclick = () => close(null);
    el.onclick = e => { if (e.target === el) close(null); };
    document.addEventListener("keydown", key);
    document.body.append(el);
    ($("input,textarea", el) || $("[type=submit]", el)).focus();
  });
}
export const confirmBox = opts => dialog(opts).then(v => v !== null);

// Thông báo lỗi tiếng Việt, không lộ mã kỹ thuật
const ERR = {
  "auth/invalid-credential": "Thông tin đăng nhập chưa đúng",
  "auth/wrong-password": "Thông tin đăng nhập chưa đúng",
  "auth/user-not-found": "Thông tin đăng nhập chưa đúng",
  "auth/invalid-email": "Email chưa đúng định dạng",
  "auth/too-many-requests": "Bạn thử quá nhiều lần. Hãy đợi 15 phút rồi thử lại.",
  "auth/email-already-in-use": "Email này đã được dùng. Hãy đăng nhập hoặc dùng chức năng quên mật khẩu",
  "auth/weak-password": "Mật khẩu quá yếu",
  "auth/requires-recent-login": "Vui lòng đăng nhập lại rồi thử lại",
  "auth/network-request-failed": "Không có mạng. Kiểm tra kết nối rồi thử lại",
  "auth/user-disabled": "Tài khoản đã bị khoá",
  "permission-denied": "Bạn không có quyền thực hiện thao tác này",
  "file/missing": "Tệp bị thiếu phần, hãy báo giảng viên tải lại",
  unavailable: "Mất kết nối, thử lại sau",
};
export const errMsg = e => ERR[e?.code] || (e?.code ? "Có lỗi xảy ra. Vui lòng thử lại" : e?.message || "Có lỗi xảy ra. Vui lòng thử lại");

export const skeleton = (n = 3, h = 88) => Array.from({ length: n }, () => `<div class="skel" style="height:${h}px"></div>`).join("");
export const empty = (icon, title, text = "", action = "") => `<div class="empty">${icon}<b>${esc(title)}</b>${text ? `<p>${esc(text)}</p>` : ""}${action}</div>`;
export const errorBox = (text, retryId = "retry") => `<div class="empty"><b>${esc(text)}</b><button class="btn secondary" id="${retryId}">Thử lại</button></div>`;

// Xuất CSV mở được bằng Excel (UTF-8 BOM, chống chèn công thức)
export function downloadCsv(name, head, rows) {
  const cell = v => { let s = String(v ?? ""); if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; return `"${s.replace(/"/g, '""')}"`; };
  const csv = [head, ...rows].map(r => r.map(cell).join(",")).join("\r\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8" }));
  a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
