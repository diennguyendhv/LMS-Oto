// Tìm bài theo tên/tóm tắt (chỉ bài đã công bố), không phân biệt dấu.
import { icon } from "../../lib/icons.js";
import { $, esc, fold, debounce, errMsg } from "../../lib/ui.js";
import { loadAllLessons, loadCourses } from "../../content.js";

export default {
  title: "Tìm kiếm",
  render(root) {
    root.innerHTML = `<h1>Tìm kiếm</h1>
      <div class="field"><label for="q" class="sr-only">Tìm bài học</label>
      <input class="input" id="q" type="search" placeholder="Nhập tên bài, ví dụ: phanh ABS" maxlength="80" autocomplete="off"></div>
      <div id="res" aria-live="polite"></div>`;
    let data = null;
    const run = () => {
      const q = fold($("#q", root).value.trim());
      const box = $("#res", root);
      if (!data) return;
      if (q.length < 2) { box.innerHTML = `<p class="muted">Nhập ít nhất 2 ký tự.</p>`; return; }
      const words = q.split(/\s+/);
      const hit = data.lessons.filter(l => { const t = fold(l.title + " " + (l.summary || "")); return words.every(w => t.includes(w)); }).slice(0, 50);
      box.innerHTML = hit.length ? `<div class="list">${hit.map(l => `<a class="item" href="#/bai/${esc(l.id)}">${icon("file")}<div class="grow"><b>${esc(l.title)}</b>
        <div class="meta">${esc(data.courses.get(l.courseId) || "")}</div></div>${icon("chevron")}</a>`).join("")}</div>`
        : `<div class="empty">${icon("search")}<b>Không tìm thấy tài liệu phù hợp</b></div>`;
    };
    $("#q", root).oninput = debounce(run, 300);
    $("#q", root).focus();
    Promise.all([loadAllLessons(), loadCourses()]).then(([lessons, courses]) => {
      const ok = new Map(courses.map(c => [c.id, c.title]));
      data = { lessons: lessons.filter(l => ok.has(l.courseId)), courses: ok };
      run();
    }).catch(e => {
      $("#res", root).innerHTML = `<div class="empty"><b>Không tải được dữ liệu tìm kiếm</b><p>${esc(errMsg(e))}</p><button class="btn secondary" id="rt">Thử lại</button></div>`;
      $("#rt", root).onclick = () => location.reload();
    });
  },
};
