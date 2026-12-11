// Trình xem bài: PDF (vẽ bằng PDF.js) hoặc ảnh, có watermark cá nhân, phóng to, đánh dấu đã xem, bài trước/sau.
// Lưu ý: chỉ là rào cản — không thể chặn tuyệt đối chụp màn hình. Watermark giúp truy nguồn khi bị phát tán.
import { F, d } from "../../fb.js";
import { readLessonFile } from "../../lib/files.js";
import { store } from "../../store.js";
import { APP } from "../../config.js";
import { icon } from "../../lib/icons.js";
import { $, $$, esc, toast, errMsg, skeleton } from "../../lib/ui.js";
import { loadCourse, loadProgress, setProgress, lastLesson } from "../../content.js";

let pdfjsP = null;
async function pdfjs() {
  if (!pdfjsP) pdfjsP = (async () => {
    const lib = await import(APP.pdfjs + "pdf.min.mjs");
    // Worker khác tên miền không chạy trực tiếp được -> nạp về rồi chạy từ blob
    const code = await (await fetch(APP.pdfjs + "pdf.worker.min.mjs")).text();
    lib.GlobalWorkerOptions.workerSrc = URL.createObjectURL(new Blob([code], { type: "text/javascript" }));
    return lib;
  })().catch(e => { pdfjsP = null; throw e; });
  return pdfjsP;
}

function watermark() {
  const p = store.profile, t = new Date();
  const txt = `${p.fullName} · ${p.studentCode} · ${String(t.getHours()).padStart(2, "0")}:${String(t.getMinutes()).padStart(2, "0")} ${t.getDate()}/${t.getMonth() + 1}`;
  return Array.from({ length: 8 }, () => `<span>${esc(txt)}</span>`).join("");
}

export default {
  title: "Bài học",
  back: "hoc-phan",
  render(root, { params, setTitle, track, go }) {
    root.innerHTML = skeleton(1, 40) + skeleton(1, 420);
    let zoom = 1, doc = null, imgUrl = null, observer = null;

    const fail = msg => { root.innerHTML = `<div class="empty">${icon("alert")}<b>${esc(msg)}</b><a class="btn secondary" href="#/hoc-phan">Về học phần</a></div>`; };

    (async () => {
      let lesson;
      try {
        const snap = await F.getDoc(d("lessons", params.id));
        if (!snap.exists()) return fail("Không tìm thấy bài học");
        lesson = { id: snap.id, ...snap.data() };
      } catch { return fail("Không tìm thấy bài học"); }
      const [co, prog] = await Promise.all([loadCourse(lesson.courseId), loadProgress()]).catch(() => [null, new Map()]);
      const flat = co?.lessons || [], i = flat.findIndex(l => l.id === lesson.id);
      const prev = flat[i - 1], next = flat[i + 1], ch = co?.chapters.find(c => c.id === lesson.chapterId);
      let done = !!prog.get(lesson.id)?.done;
      setTitle(lesson.title);
      lastLesson.set(lesson);

      root.innerHTML = `
        <nav class="crumb" aria-label="Vị trí">${co ? `<a href="#/hoc-phan/${esc(co.id)}">${esc(co.title)}</a> › <span>${esc(ch?.title || "")}</span>` : ""}</nav>
        <h1>${esc(lesson.title)}</h1>${lesson.summary ? `<p class="muted">${esc(lesson.summary)}</p>` : ""}
        <div class="vbar"><button class="btn secondary sm" id="zo" aria-label="Thu nhỏ">${icon("zoomOut")}</button>
          <span id="zl" class="small muted" style="min-width:48px;text-align:center">100%</span>
          <button class="btn secondary sm" id="zi" aria-label="Phóng to">${icon("zoomIn")}</button><div class="grow"></div>
          <button class="btn ${done ? "secondary" : "primary"} sm" id="done" aria-pressed="${done}"></button></div>
        <div class="viewer" id="vw" aria-label="Nội dung bài học">${lesson.file ? `<div class="empty">Đang mở tài liệu…</div>` : `<div class="empty">${icon("file")}<b>Bài này chưa có tài liệu</b></div>`}</div>
        <div class="pager">${prev ? `<a class="btn secondary" href="#/bai/${esc(prev.id)}">${icon("back", "sm")}Bài trước</a>` : "<span></span>"}
          ${next ? `<a class="btn primary" href="#/bai/${esc(next.id)}">Bài sau${icon("chevron", "sm")}</a>` : "<span></span>"}</div>`;
      const vw = $("#vw", root);
      vw.addEventListener("contextmenu", e => e.preventDefault());
      vw.addEventListener("dragstart", e => e.preventDefault());

      const paintDone = () => { const b = $("#done", root); b.className = `btn ${done ? "secondary" : "primary"} sm`; b.innerHTML = `${icon(done ? "checkCircle" : "check", "sm")}${done ? "Đã xem" : "Đánh dấu đã xem"}`; b.setAttribute("aria-pressed", done); };
      paintDone();
      $("#done", root).onclick = () => {
        done = !done; paintDone();
        setProgress(lesson, done).catch(e => { done = !done; paintDone(); toast(errMsg(e), { error: true }); });
      };

      // Watermark đổi thời gian mỗi phút
      const wmTimer = setInterval(() => $$(".wm", vw).forEach(w => (w.innerHTML = watermark())), 60000);
      track(() => clearInterval(wmTimer));
      track(() => { observer?.disconnect(); doc?.destroy?.(); if (imgUrl) URL.revokeObjectURL(imgUrl); });

      if (!lesson.file) return;
      let bytes;
      try { bytes = await readLessonFile(lesson.id, lesson.file); }
      catch (e) { vw.innerHTML = `<div class="empty">${icon("alert")}<b>Không mở được tài liệu. Kiểm tra mạng hoặc báo giảng viên</b><p class="small">${esc(errMsg(e))}</p></div>`; return; }

      let draw = () => {};
      const setZoom = z => { zoom = Math.min(3, Math.max(0.6, z)); $("#zl", root).textContent = Math.round(zoom * 100) + "%"; draw(); };
      $("#zi", root).onclick = () => setZoom(zoom + 0.25);
      $("#zo", root).onclick = () => setZoom(zoom - 0.25);

      if (lesson.file.type?.startsWith("image/")) {
        imgUrl = URL.createObjectURL(new Blob([bytes], { type: lesson.file.type }));
        draw = () => {
          const w = Math.round((vw.clientWidth - 24) * zoom);
          vw.innerHTML = `<div class="page"><img class="doc" src="${imgUrl}" alt="${esc(lesson.title)}" style="width:${w}px" draggable="false"><div class="wm">${watermark()}</div></div>`;
        };
        return draw();
      }

      try {
        const lib = await pdfjs();
        doc = await lib.getDocument({ data: new Uint8Array(bytes), isEvalSupported: false }).promise;
      } catch (e) { vw.innerHTML = `<div class="empty">${icon("alert")}<b>Không mở được tài liệu. Kiểm tra mạng hoặc báo giảng viên</b></div>`; return; }
      draw = async () => {
        observer?.disconnect();
        const first = await doc.getPage(1), base = first.getViewport({ scale: 1 });
        const scale = ((vw.clientWidth - 24) / base.width) * zoom;
        vw.innerHTML = Array.from({ length: doc.numPages }, (_, k) =>
          `<div class="page" data-p="${k + 1}" style="width:${Math.floor(base.width * scale)}px;height:${Math.floor(base.height * scale)}px"><div class="wm">${watermark()}</div></div>`).join("");
        // Chỉ vẽ trang sắp hiện ra màn hình (nhẹ cho điện thoại)
        observer = new IntersectionObserver(es => es.forEach(async en => {
          if (!en.isIntersecting || en.target.dataset.done) return;
          en.target.dataset.done = 1; observer.unobserve(en.target);
          const page = await doc.getPage(+en.target.dataset.p), vp = page.getViewport({ scale }), dpr = Math.min(window.devicePixelRatio || 1, 2);
          const cv = document.createElement("canvas");
          cv.width = Math.floor(vp.width * dpr); cv.height = Math.floor(vp.height * dpr);
          cv.style.width = Math.floor(vp.width) + "px"; cv.style.height = Math.floor(vp.height) + "px";
          en.target.prepend(cv);
          await page.render({ canvasContext: cv.getContext("2d"), viewport: vp, transform: dpr !== 1 ? [dpr, 0, 0, dpr, 0, 0] : null }).promise;
        }), { root: vw, rootMargin: "600px 0px" });
        $$(".page", vw).forEach(p => observer.observe(p));
      };
      draw();
    })();
  },
};
