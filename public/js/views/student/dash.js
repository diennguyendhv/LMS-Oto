// Tổng quan sinh viên: chào, hạn dùng, tiếp tục học, thông báo, tiến độ học phần.
import { F, c, rows, ms } from "../../fb.js";
import { store, expiresAt, freeMode } from "../../store.js";
import { icon } from "../../lib/icons.js";
import { $, esc, fmtDate, fmtDateTime, daysLeft, skeleton, errMsg } from "../../lib/ui.js";
import { APP } from "../../config.js";
import { loadCourses, loadProgress, lastLesson } from "../../content.js";

export default {
  title: "Tổng quan",
  render(root) {
    const p = store.profile, exp = expiresAt(), left = daysLeft(exp), last = lastLesson.get();
    root.innerHTML = `
      <h1>Chào ${esc(p.fullName.split(" ").pop())}</h1>
      ${freeMode() ? `<div class="notice ok">${icon("checkCircle")}<span>Giai đoạn đầu: <b>miễn phí</b> toàn bộ học phần.</span></div>` : `<div class="card flat row" style="align-items:center">
        <div class="grow"><div class="muted small">Thuê bao còn</div><div style="font-size:24px;font-weight:700;color:var(--primary)">${left} ngày</div>
          <div class="muted small">đến ${fmtDate(exp)}</div></div>
        ${left <= APP.remindDays ? `<a class="btn primary sm" href="#/thanh-toan">Gia hạn</a>` : `<span class="badge ok">${icon("check", "sm")}Đang hoạt động</span>`}
      </div>`}
      ${last ? `<a class="btn primary block" href="#/bai/${esc(last.id)}" style="margin-bottom:12px">${icon("play", "sm")}Tiếp tục học: ${esc(last.title)}</a>` : ""}
      <h2 class="section">Thông báo mới</h2><div id="ann">${skeleton(1, 70)}</div>
      <h2 class="section">Tiến độ học phần</h2><div id="prog">${skeleton(2, 80)}</div>`;

    F.getDocs(F.query(c("announcements"), F.where("published", "==", true))).then(s => {
      const list = rows(s).sort((a, b) => ms(b.createdAt) - ms(a.createdAt)).slice(0, 3);
      $("#ann", root).innerHTML = list.length ? `<div class="list">${list.map(a => `<div class="item"><div class="grow">
        <b>${esc(a.title)}</b><div class="meta">${fmtDateTime(ms(a.createdAt))}</div><div style="white-space:pre-line;margin-top:4px">${esc(a.body)}</div></div></div>`).join("")}</div>`
        : `<p class="muted">Chưa có thông báo.</p>`;
    }).catch(e => ($("#ann", root).innerHTML = `<p class="muted">Không tải được thông báo (${esc(errMsg(e))}).</p>`));

    Promise.all([loadCourses(), loadProgress()]).then(([courses, prog]) => {
      const done = id => [...prog.values()].filter(x => x.courseId === id && x.done).length;
      const started = prog.size > 0;
      $("#prog", root).innerHTML = (started ? "" : `<div class="notice info">${icon("book")}<span>Bạn chưa bắt đầu học. Chọn học phần để xem bài đầu tiên.</span></div>`) +
        (courses.length ? courses.map(x => {
          const n = x.lessonCount || 0, k = Math.min(done(x.id), n), pct = n ? Math.round((k / n) * 100) : 0;
          return `<a class="card" href="#/hoc-phan/${esc(x.id)}"><div class="row"><b class="grow">${esc(x.title)}</b><span class="muted small">${k}/${n} bài</span></div>
            <div class="progress" style="margin-top:10px" role="progressbar" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100" aria-label="Tiến độ ${esc(x.title)}"><i style="width:${pct}%"></i></div></a>`;
        }).join("") : `<div class="empty">${icon("book")}<b>Giảng viên chưa đăng học phần</b></div>`);
    }).catch(e => {
      $("#prog", root).innerHTML = `<div class="empty"><b>Không tải được tiến độ</b><p>${esc(errMsg(e))}</p><button class="btn secondary" id="rt">Tải lại</button></div>`;
      $("#rt", root).onclick = () => location.reload();
    });
  },
};
