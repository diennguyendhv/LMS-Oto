// Trang chủ công khai: giới thiệu, học phần (chỉ tên/mô tả/số bài), cách đăng ký, giá, liên hệ.
import { F, c, rows } from "../../fb.js";
import { store, subscribe, state, freeMode } from "../../store.js";
import { icon } from "../../lib/icons.js";
import { $, esc, money, skeleton, errMsg } from "../../lib/ui.js";
import { APP } from "../../config.js";

export default {
  title: "",
  render(root, { track }) {
    root.innerHTML = `<div id="hero"></div>
      <h2 class="section" id="hp">Học phần</h2><div class="grid g3" id="courses">${skeleton(3, 110)}</div>
      <div class="grid" style="margin-top:24px">
        <div class="card"><h2>Cách đăng ký</h2><ol class="steps">
          <li><b>Tạo tài khoản</b><div class="muted small">Nhập đúng họ tên, mã sinh viên, lớp. Xác thực email.</div></li>
          <li><b>Chờ giảng viên duyệt</b><div class="muted small">Giảng viên đối chiếu thông tin sinh viên.</div></li>
          <li id="step3"><b>Chuyển khoản qua mã QR</b><div class="muted small">Giảng viên xác nhận là bạn học được ngay.</div></li>
        </ol></div>
        <div class="card" id="price"></div>
      </div>
      <footer class="foot" id="foot"></footer>`;
    const paint = () => {
      const s = store.settings || {};
      const st = state();
      $("#hero", root).innerHTML = `<section class="hero">
        <div><p class="muted" style="margin:0 0 6px">${esc(s.teacherName || "Giảng viên")}${s.school ? " · " + esc(s.school) : ""}</p>
          <h1>${esc(s.siteName || APP.name)}</h1>
          <p class="lead">${esc(s.intro || "Bài giảng, tài liệu các học phần Công nghệ Ô tô — đọc ngay trên điện thoại.")}</p>
          <div class="actions">${st === "guest"
            ? `<a class="btn primary" href="#/dang-ky">Đăng ký học</a><a class="btn secondary" href="#/dang-nhap">Đăng nhập</a>`
            : `<a class="btn primary" href="#/app">Vào học</a>`}</div></div>
        <div class="hero-art" aria-hidden="true">${icon("car")}</div></section>`;
      $("#price", root).innerHTML = `<h2>Học phí</h2>
        ${freeMode() ? `<div class="price">Miễn phí</div><p class="muted">trong giai đoạn đầu · mở <b>tất cả học phần</b></p>`
          : `<div class="price">${s.price ? money(s.price) : "—"}</div><p class="muted">cho ${s.days || 365} ngày · mở <b>tất cả học phần</b></p>`}
        ${s.contactPhone || s.contactEmail ? `<p class="small">Liên hệ: ${s.contactPhone ? `<a href="tel:${esc(s.contactPhone)}">${esc(s.contactPhone)}</a>` : ""} ${s.contactEmail ? `· <a href="mailto:${esc(s.contactEmail)}">${esc(s.contactEmail)}</a>` : ""}</p>` : ""}`;
      $("#step3", root).innerHTML = freeMode() ? `<b>Vào học ngay</b><div class="muted small">Giai đoạn đầu miễn phí, không cần chuyển khoản.</div>` : `<b>Chuyển khoản qua mã QR</b><div class="muted small">Giảng viên xác nhận là bạn học được ngay.</div>`;
      $("#foot", root).innerHTML = `<span>© ${new Date().getFullYear()} ${esc(s.teacherName || "")}</span>
        <a href="#/dieu-khoan">Điều khoản sử dụng</a><a href="#/chinh-sach-bao-mat">Chính sách bảo mật</a>`;
    };
    paint();
    track(subscribe(paint));

    const load = () => F.getDocs(F.query(c("courses"), F.where("published", "==", true))).then(s => {
      const list = rows(s).sort((a, b) => (a.order || 0) - (b.order || 0));
      $("#courses", root).innerHTML = list.length ? list.map(x => `
        <div class="card"><div class="row">${icon("book", "lg")}<h3 class="grow" style="margin:0">${esc(x.title)}</h3></div>
          <p class="muted small" style="margin:8px 0">${esc(x.description || "")}</p>
          <span class="badge info">${x.lessonCount || 0} bài</span></div>`).join("")
        : `<div class="empty">${icon("book")}<b>Học phần đang được cập nhật</b></div>`;
    }).catch(e => {
      $("#courses", root).innerHTML = `<div class="empty"><b>Chưa tải được danh sách. Vui lòng thử lại</b><p class="small">${esc(errMsg(e))}</p><button class="btn secondary" id="rt">Thử lại</button></div>`;
      $("#rt", root).onclick = () => { $("#courses", root).innerHTML = skeleton(3, 110); load(); };
    });
    load();
  },
};
