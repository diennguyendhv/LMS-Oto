// Danh sách học phần + trang 1 học phần (chương → bài).
import { icon } from "../../lib/icons.js";
import { $, esc, skeleton, errMsg } from "../../lib/ui.js";
import { loadCourses, loadCourse, loadProgress } from "../../content.js";

const failBox = (root, e) => {
  root.innerHTML = `<div class="empty"><b>Không tải được nội dung</b><p>${esc(errMsg(e))}</p><button class="btn secondary" id="rt">Thử lại</button></div>`;
  $("#rt", root).onclick = () => location.reload();
};

export const courses = {
  title: "Học phần",
  render(root) {
    root.innerHTML = `<h1>Học phần</h1>${skeleton(3, 90)}`;
    Promise.all([loadCourses(), loadProgress()]).then(([list, prog]) => {
      root.innerHTML = `<h1>Học phần</h1>` + (list.length ? list.map(x => {
        const k = [...prog.values()].filter(p => p.courseId === x.id && p.done).length, n = x.lessonCount || 0;
        return `<a class="card" href="#/hoc-phan/${esc(x.id)}"><div class="row">${icon("book", "lg")}<div class="grow"><h3 style="margin:0">${esc(x.title)}</h3>
          <div class="muted small">${esc(x.description || "")}</div></div>${icon("chevron")}</div>
          <div class="row" style="margin-top:10px"><div class="progress grow"><i style="width:${n ? (Math.min(k, n) / n) * 100 : 0}%"></i></div><span class="small muted">${Math.min(k, n)}/${n}</span></div></a>`;
      }).join("") : `<div class="empty">${icon("book")}<b>Giảng viên chưa đăng học phần</b></div>`);
    }).catch(e => failBox(root, e));
  },
};

export const course = {
  title: "Học phần",
  back: "hoc-phan",
  render(root, { params, setTitle }) {
    root.innerHTML = skeleton(4, 64);
    Promise.all([loadCourse(params.id), loadProgress()]).then(([co, prog]) => {
      if (!co) { root.innerHTML = `<div class="empty"><b>Không tìm thấy học phần</b><a class="btn secondary" href="#/hoc-phan">Về danh sách</a></div>`; return; }
      setTitle(co.title);
      root.innerHTML = `<h1>${esc(co.title)}</h1><p class="muted">${esc(co.description || "")}</p>` +
        (co.chapters.some(ch => ch.lessons.length) ? co.chapters.filter(ch => ch.lessons.length).map(ch => `
          <h2 class="section">${esc(ch.title)}</h2><div class="list">${ch.lessons.map(l => {
            const done = prog.get(l.id)?.done;
            return `<a class="item" href="#/bai/${esc(l.id)}">${icon(done ? "checkCircle" : "circle")}<div class="grow"><b>${esc(l.title)}</b>
              <div class="meta">${l.file?.type?.startsWith("image/") ? "Ảnh" : l.file ? "PDF" : "Chưa có tệp"}${l.minutes ? ` · ${l.minutes} phút` : ""}${done ? " · Đã xem" : ""}</div></div>${icon("chevron")}</a>`;
          }).join("")}</div>`).join("")
        : `<div class="empty">${icon("file")}<b>Giảng viên chưa đăng bài trong học phần này.</b></div>`);
    }).catch(e => failBox(root, e));
  },
};
