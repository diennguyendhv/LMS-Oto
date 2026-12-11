// Khởi động + điều hướng + phân quyền màn hình.
// Thêm màn hình: tạo file trong views/, khai báo 1 dòng ở ROUTES.
import { auth, A, F, d } from "./fb.js";
import { store, emit, state, subscribe } from "./store.js";
import { go } from "./nav.js";
import { icon } from "./lib/icons.js";
import { $, esc, toast, errMsg } from "./lib/ui.js";
import { APP, EMULATOR } from "./config.js";

import home from "./views/public/home.js";
import { login, register, forgot } from "./views/public/auth.js";
import { terms, privacy } from "./views/public/legal.js";
import waiting from "./views/student/waiting.js";
import pay from "./views/student/pay.js";
import dash from "./views/student/dash.js";
import { courses, course } from "./views/student/courses.js";
import lesson from "./views/student/lesson.js";
import search from "./views/student/search.js";
import account from "./views/student/account.js";
import aDash from "./views/admin/dash.js";
import aStudents from "./views/admin/students.js";
import aPayments from "./views/admin/payments.js";
import { aCourses, aCourse } from "./views/admin/content.js";
import aAnnounce from "./views/admin/announce.js";
import aSettings from "./views/admin/settings.js";
import aAudit from "./views/admin/audit.js";
import aMore from "./views/admin/more.js";

// access: public (ai cũng vào) | guest (chưa đăng nhập) | member (sinh viên đã đăng nhập) | active (còn hạn) | admin
const ROUTES = [
  ["", home, "public"], ["dieu-khoan", terms, "public"], ["chinh-sach-bao-mat", privacy, "public"],
  ["dang-nhap", login, "guest"], ["dang-ky", register, "guest"], ["quen-mat-khau", forgot, "guest"],
  ["cho-duyet", waiting, "member"], ["thanh-toan", pay, "member"], ["tai-khoan", account, "member"],
  ["app", dash, "active"], ["hoc-phan", courses, "active"], ["hoc-phan/:id", course, "active"],
  ["bai/:id", lesson, "active"], ["tim-kiem", search, "active"],
  ["admin", aDash, "admin"], ["admin/sinh-vien", aStudents, "admin"], ["admin/thanh-toan", aPayments, "admin"],
  ["admin/hoc-phan", aCourses, "admin"], ["admin/hoc-phan/:id", aCourse, "admin"], ["admin/thong-bao", aAnnounce, "admin"],
  ["admin/cai-dat", aSettings, "admin"], ["admin/nhat-ky", aAudit, "admin"], ["admin/khac", aMore, "admin"],
];
const NAV = {
  student: [["app", "Tổng quan", "home"], ["hoc-phan", "Học phần", "book"], ["tim-kiem", "Tìm kiếm", "search"], ["tai-khoan", "Tài khoản", "user"]],
  admin: [["admin", "Tổng quan", "chart"], ["admin/sinh-vien", "Sinh viên", "users"], ["admin/thanh-toan", "Thanh toán", "card"], ["admin/hoc-phan", "Nội dung", "layers"], ["admin/khac", "Khác", "menu"]],
};

const app = $("#app");
let cleanups = [], ready = false, renderedKey = "";

function match(hash) {
  const path = hash.replace(/^#\/?/, "").replace(/\/$/, "");
  const parts = path.split("/");
  for (const [pat, view, access] of ROUTES) {
    const pp = pat ? pat.split("/") : [""];
    if (pp.length !== parts.length) continue;
    const params = {};
    if (pp.every((p, i) => (p.startsWith(":") ? (params[p.slice(1)] = decodeURIComponent(parts[i]), true) : p === parts[i])))
      return { path, view, access, params };
  }
  return null;
}

// Trang mặc định theo trạng thái người dùng
function homeFor(st) {
  return { guest: "", admin: "admin", active: "app", unpaid: "thanh-toan", expired: "thanh-toan" }[st] ?? "cho-duyet";
}
function allowed(access, st) {
  if (access === "public") return true;
  if (access === "guest") return st === "guest";
  if (access === "admin") return st === "admin";
  if (access === "member") return !["guest", "admin"].includes(st);
  if (access === "active") return st === "active";
  return false;
}

function route() {
  if (!ready || store.busy) return;
  const st = state();
  if (st === "loading") return;
  const m = match(location.hash);
  if (!m) return go(homeFor(st));
  if (!allowed(m.access, st)) {
    if (m.access !== "guest" && st === "guest") sessionStorage.setItem("lms_next", m.path);
    return go(homeFor(st));
  }
  cleanups.forEach(f => { try { f(); } catch { /* bỏ qua */ } });
  cleanups = [];
  renderedKey = location.hash + "|" + st;
  layout(m, st);
  const root = $("#view");
  const ctx = { go, params: m.params, track: f => cleanups.push(f), setTitle };
  setTitle(m.view.title || "");
  try { m.view.render(root, ctx); }
  catch (e) { console.error(e); root.innerHTML = `<div class="empty"><b>Không mở được trang này</b><button class="btn secondary" onclick="location.reload()">Tải lại</button></div>`; }
  window.scrollTo(0, 0);
  $("#view")?.focus({ preventScroll: true });
}

function setTitle(t) {
  const h = $("#pageTitle");
  if (h) h.textContent = t;
  document.title = t ? `${t} · ${store.settings?.siteName || APP.name}` : store.settings?.siteName || APP.name;
}

function layout(m, st) {
  const nav = st === "admin" && m.access === "admin" ? NAV.admin : st === "active" && m.access !== "public" ? NAV.student : null;
  const isPublic = m.access === "public" || m.access === "guest";
  const site = esc(store.settings?.siteName || APP.name);
  const back = m.view.back;
  const right = st === "guest"
    ? (m.path !== "dang-nhap" ? `<a class="btn secondary sm" href="#/dang-nhap">Đăng nhập</a>` : "")
    : isPublic ? `<a class="btn secondary sm" href="#/${homeFor(st)}">Vào học</a>`
    : !nav ? `<a class="icon-btn" href="#/tai-khoan" aria-label="Tài khoản">${icon("user")}</a>` : "";
  app.innerHTML = `
    <a class="skip" href="#view">Bỏ qua tới nội dung</a>
    <header class="top"><div class="bar ${isPublic ? "wide" : ""}">
      ${back ? `<a class="icon-btn" href="#/${back}" aria-label="Quay lại">${icon("back")}</a>` : `<a class="brand" href="#/${homeFor(st)}" aria-label="${site}">${icon("car")}<span>${site}</span></a>`}
      ${back ? `<h1 id="pageTitle" class="title"></h1>` : `<span id="pageTitle" class="sr-only"></span>`}
      <div class="grow"></div>${right}
    </div>
    ${nav ? `<nav class="nav" aria-label="Điều hướng chính"><div class="nav-in">${nav.map(([p, l, i]) => {
      const on = m.path === p || (p !== "app" && p !== "admin" && m.path.startsWith(p)) || (p === "hoc-phan" && m.path.startsWith("bai/"));
      return `<a href="#/${p}" class="${on ? "on" : ""}" ${on ? 'aria-current="page"' : ""}>${icon(i)}<span>${l}</span></a>`;
    }).join("")}</div></nav>` : ""}
    </header>
    ${EMULATOR ? `<div class="emu">Bản chạy thử trên máy (trình giả lập) — dữ liệu không phải thật</div>` : ""}
    <main id="view" class="${isPublic ? "wide" : "narrow"} ${nav ? "has-nav" : ""}" tabindex="-1"></main>`;
}

// ---------- Theo dõi đăng nhập, hồ sơ, cấu hình
let unProfile = null;
F.onSnapshot(d("settings", "public"), s => { store.settings = s.exists() ? s.data() : {}; emit(); }, () => { store.settings = {}; emit(); });

A.onAuthStateChanged(auth, async u => {
  unProfile?.(); unProfile = null;
  store.user = u; store.isAdmin = false; store.profile = u ? undefined : null;
  if (u) {
    try { store.isAdmin = (await F.getDoc(d("admins", u.uid))).exists(); } catch { store.isAdmin = false; }
    if (store.isAdmin) store.profile = null;
    else unProfile = F.onSnapshot(d("profiles", u.uid), s => { store.profile = s.exists() ? { id: s.id, ...s.data() } : null; emit(); },
      e => { toast(errMsg(e), { error: true }); store.profile = null; emit(); });
  }
  ready = true;
  const next = sessionStorage.getItem("lms_next");
  if (u && next) { sessionStorage.removeItem("lms_next"); location.hash = "#/" + next; }
  emit();
});

// Chỉ vẽ lại trang khi trạng thái quyền đổi (vd: vừa được duyệt, vừa hết hạn) — không vẽ lại khi gõ phím.
subscribe(() => {
  const st = state();
  if (st === "loading") return;
  if (location.hash + "|" + st !== renderedKey) route();
  else { const t = $("#pageTitle"); if (t && !t.textContent) setTitle(""); }
});
window.addEventListener("hashchange", route);
