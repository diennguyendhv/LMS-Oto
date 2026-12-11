// Quản lý nội dung: học phần → chương → bài (PDF/ảnh). Không xoá cứng: dùng "Ẩn". Thay tệp giữ nguyên mã bài.
import { F, d, c, db, rows, now, audit } from "../../fb.js";
import { uploadLessonFile, deleteLessonFile } from "../../lib/files.js";
import { APP } from "../../config.js";
import { icon } from "../../lib/icons.js";
import { $, esc, slugify, toast, errMsg, dialog, skeleton } from "../../lib/ui.js";
import { clearContentCache } from "../../content.js";

const byOrder = (a, b) => (a.order || 0) - (b.order || 0);
const pubBadge = p => `<span class="badge ${p ? "ok" : "mute"}">${p ? "Đang hiện" : "Đang ẩn"}</span>`;
const fail = (root, e) => (root.innerHTML = `<div class="empty"><b>Không tải được nội dung</b><p>${esc(errMsg(e))}</p><button class="btn secondary" onclick="location.reload()">Thử lại</button></div>`);
const TYPES = ["application/pdf", "image/png", "image/jpeg", "image/webp"];
const sizeTxt = b => (b >= 1048576 ? (b / 1048576).toFixed(1) + " MB" : Math.ceil(b / 1024) + " KB");

// Ghi nhiều tài liệu + 1 dòng nhật ký trong cùng lô
async function save(writes, action, entity, id, summary) {
  const b = F.writeBatch(db);
  writes.forEach(([ref, data, merge]) => (merge ? b.update(ref, data) : b.set(ref, data)));
  audit(b, action, entity, id, summary);
  await b.commit();
  clearContentCache();
}

// ---------- Danh sách học phần
export const aCourses = {
  title: "Nội dung",
  render(root, { track }) {
    root.innerHTML = `<div class="row"><h1 class="grow">Học phần</h1><button class="btn primary sm" id="add">${icon("plus", "sm")}Thêm</button></div><div id="l">${skeleton(3, 80)}</div>`;
    let list = [];
    track(F.onSnapshot(c("courses"), s => {
      list = rows(s).sort(byOrder);
      $("#l", root).innerHTML = list.length ? `<div class="list">${list.map(x => `
        <a class="item" href="#/admin/hoc-phan/${esc(x.id)}">${icon("book")}<div class="grow"><b>${esc(x.title)}</b><div class="meta">${x.lessonCount || 0} bài đang hiện</div></div>${pubBadge(x.published)}${icon("chevron")}</a>`).join("")}</div>`
        : `<div class="empty">${icon("layers")}<b>Chưa có học phần</b><p>Thêm học phần đầu tiên, sau đó thêm chương và bài.</p></div>`;
    }, e => fail($("#l", root), e)));
    $("#add", root).onclick = async () => {
      const v = await courseForm();
      if (!v) return;
      const ref = F.doc(c("courses"));
      try {
        await save([[ref, { ...v, order: (list.at(-1)?.order || 0) + 10, published: false, lessonCount: 0, updatedAt: now() }]], "create", "course", ref.id, `Thêm học phần "${v.title}"`);
        location.hash = "#/admin/hoc-phan/" + ref.id;
      } catch (e) { toast(errMsg(e), { error: true }); }
    };
  },
};

async function courseForm(x = {}) {
  const v = await dialog({ title: x.id ? "Sửa học phần" : "Thêm học phần", ok: "Lưu", fields: [
    { id: "title", label: "Tên học phần", value: x.title, required: true, max: 160 },
    { id: "description", label: "Mô tả ngắn (hiện cả ở trang chủ)", type: "textarea", value: x.description, max: 1000 },
  ] });
  return v && { title: v.title, slug: slugify(v.title).slice(0, 80).padEnd(2, "0"), description: v.description };
}

// ---------- Chi tiết 1 học phần: chương + bài
export const aCourse = {
  title: "Học phần",
  back: "admin/hoc-phan",
  render(root, { params, track, setTitle }) {
    const cid = params.id;
    let course = null, chapters = [], lessons = [];
    const ready = () => course && chapters && lessons;
    root.innerHTML = skeleton(4, 70);

    const paint = () => {
      if (!ready()) return;
      setTitle(course.title);
      root.innerHTML = `
        <div class="card"><div class="row"><h2 class="grow" style="margin:0">${esc(course.title)}</h2>${pubBadge(course.published)}</div>
          <p class="muted" style="margin-top:6px">${esc(course.description || "Chưa có mô tả")}</p>
          <div class="actions"><button class="btn secondary sm" data-a="editCourse">${icon("edit", "sm")}Sửa</button>
            <button class="btn ${course.published ? "secondary" : "primary"} sm" data-a="pubCourse">${course.published ? "Ẩn học phần" : "Công bố học phần"}</button></div>
          ${!course.published ? `<p class="hint">Học phần đang ẩn: sinh viên và khách chưa thấy.</p>` : ""}</div>
        <div class="row" style="margin-top:20px"><h2 class="grow" style="margin:0">Chương & bài</h2><button class="btn primary sm" data-a="addChapter">${icon("plus", "sm")}Thêm chương</button></div>
        ${chapters.length ? chapters.map((ch, i) => {
          const ls = lessons.filter(l => l.chapterId === ch.id);
          return `<div class="card" style="margin-top:12px" data-ch="${esc(ch.id)}">
            <div class="row"><b class="grow">${esc(ch.title)}</b>${pubBadge(ch.published)}</div>
            <div class="actions">
              <button class="btn ghost sm" data-a="chUp" ${i ? "" : "disabled"} aria-label="Đưa chương lên">${icon("up", "sm")}</button>
              <button class="btn ghost sm" data-a="chDown" ${i < chapters.length - 1 ? "" : "disabled"} aria-label="Đưa chương xuống">${icon("down", "sm")}</button>
              <button class="btn ghost sm" data-a="chEdit">${icon("edit", "sm")}Đổi tên</button>
              <button class="btn ghost sm" data-a="chPub">${ch.published ? "Ẩn" : "Hiện"}</button>
              <button class="btn secondary sm" data-a="addLesson">${icon("plus", "sm")}Thêm bài</button></div>
            ${ls.length ? `<div class="list" style="margin:12px 0 0">${ls.map((l, j) => `
              <div class="item" data-l="${esc(l.id)}">${icon(l.file?.type?.startsWith("image/") ? "image" : "file")}
                <div class="grow"><b>${esc(l.title)}</b><div class="meta">${l.file ? `${esc(l.file.name)} · ${sizeTxt(l.file.size)}` : `<span style="color:var(--warn)">Chưa có tệp</span>`}${l.minutes ? ` · ${l.minutes} phút` : ""}</div>
                  <div class="actions" style="margin-top:6px">
                    <button class="btn ghost sm" data-a="lUp" ${j ? "" : "disabled"} aria-label="Đưa bài lên">${icon("up", "sm")}</button>
                    <button class="btn ghost sm" data-a="lDown" ${j < ls.length - 1 ? "" : "disabled"} aria-label="Đưa bài xuống">${icon("down", "sm")}</button>
                    <button class="btn ghost sm" data-a="lEdit">${icon("edit", "sm")}Sửa</button>
                    <button class="btn ghost sm" data-a="lFile">${icon("upload", "sm")}${l.file ? "Thay tệp" : "Tải tệp"}</button>
                    <button class="btn ghost sm" data-a="lPub">${l.published ? "Ẩn" : "Hiện"}</button></div>
                  <div class="upl" id="up_${esc(l.id)}"></div></div>${pubBadge(l.published)}</div>`).join("")}</div>`
              : `<p class="muted small" style="margin:10px 0 0">Chưa có bài trong chương này.</p>`}
          </div>`;
        }).join("") : `<div class="empty">${icon("layers")}<b>Chưa có chương</b><p>Thêm chương, rồi thêm bài và tải PDF/ảnh lên.</p></div>`}`;
    };

    track(F.onSnapshot(d("courses", cid), s => { course = s.exists() ? { id: s.id, ...s.data() } : null; if (!course) root.innerHTML = `<div class="empty"><b>Không tìm thấy học phần</b></div>`; else paint(); }, e => fail(root, e)));
    track(F.onSnapshot(c("courses", cid, "chapters"), s => { chapters = rows(s).sort(byOrder); paint(); }, e => fail(root, e)));
    track(F.onSnapshot(F.query(c("lessons"), F.where("courseId", "==", cid)), s => { lessons = rows(s).sort(byOrder); paint(); syncCount(); }, e => fail(root, e)));

    // Số bài đang hiện của học phần (để trang chủ hiển thị)
    function syncCount() {
      if (!course) return;
      const visibleCh = new Set(chapters.filter(x => x.published).map(x => x.id));
      const n = lessons.filter(l => l.published && visibleCh.has(l.chapterId)).length;
      if (n !== course.lessonCount) F.updateDoc(d("courses", cid), { lessonCount: n, updatedAt: now() }).catch(() => {});
    }

    root.onclick = async e => {
      const b = e.target.closest("[data-a]"); if (!b || b.disabled) return;
      const a = b.dataset.a;
      const ch = chapters.find(x => x.id === b.closest("[data-ch]")?.dataset.ch);
      const l = lessons.find(x => x.id === b.closest("[data-l]")?.dataset.l);
      try {
        if (a === "editCourse") {
          const v = await courseForm(course); if (!v) return;
          await save([[d("courses", cid), { ...v, updatedAt: now() }, true]], "update", "course", cid, `Sửa học phần "${v.title}"`);
        }
        if (a === "pubCourse") await save([[d("courses", cid), { published: !course.published, updatedAt: now() }, true]], course.published ? "hide" : "publish", "course", cid, `${course.published ? "Ẩn" : "Công bố"} học phần "${course.title}"`);
        if (a === "addChapter") {
          const v = await dialog({ title: "Thêm chương", ok: "Thêm", fields: [{ id: "title", label: "Tên chương", required: true, max: 160 }] }); if (!v) return;
          const ref = F.doc(c("courses", cid, "chapters"));
          await save([[ref, { title: v.title, order: (chapters.at(-1)?.order || 0) + 10, published: true, updatedAt: now() }]], "create", "chapter", ref.id, `Thêm chương "${v.title}" vào ${course.title}`);
        }
        if (a === "chEdit") {
          const v = await dialog({ title: "Đổi tên chương", ok: "Lưu", fields: [{ id: "title", label: "Tên chương", value: ch.title, required: true, max: 160 }] }); if (!v) return;
          await save([[d("courses", cid, "chapters", ch.id), { title: v.title, updatedAt: now() }, true]], "update", "chapter", ch.id, `Đổi tên chương thành "${v.title}"`);
        }
        if (a === "chPub") { await save([[d("courses", cid, "chapters", ch.id), { published: !ch.published, updatedAt: now() }, true]], ch.published ? "hide" : "publish", "chapter", ch.id, `${ch.published ? "Ẩn" : "Hiện"} chương "${ch.title}"`); syncCount(); }
        if (a === "chUp" || a === "chDown") await swap(chapters, ch, a === "chUp" ? -1 : 1, x => d("courses", cid, "chapters", x.id));
        if (a === "addLesson") {
          const v = await lessonForm(); if (!v) return;
          const ref = F.doc(c("lessons")), mine = lessons.filter(x => x.chapterId === ch.id);
          await save([[ref, { courseId: cid, chapterId: ch.id, ...v, order: (mine.at(-1)?.order || 0) + 10, published: false, file: null, updatedAt: now() }]], "create", "lesson", ref.id, `Thêm bài "${v.title}"`);
          toast("Đã thêm bài (đang ẩn). Tải tệp lên rồi bấm Hiện");
        }
        if (a === "lEdit") {
          const v = await lessonForm(l); if (!v) return;
          await save([[d("lessons", l.id), { ...v, updatedAt: now() }, true]], "update", "lesson", l.id, `Sửa bài "${v.title}"`);
        }
        if (a === "lPub") {
          if (!l.published && !l.file) return toast("Bài chưa có tệp. Hãy tải tệp lên trước", { error: true });
          await save([[d("lessons", l.id), { published: !l.published, updatedAt: now() }, true]], l.published ? "hide" : "publish", "lesson", l.id, `${l.published ? "Ẩn" : "Hiện"} bài "${l.title}"`);
        }
        if (a === "lUp" || a === "lDown") await swap(lessons.filter(x => x.chapterId === l.chapterId), l, a === "lUp" ? -1 : 1, x => d("lessons", x.id));
        if (a === "lFile") pickFile(l);
      } catch (err) { toast(errMsg(err), { error: true }); }
    };

    async function swap(list, item, dir, refOf) {
      const i = list.indexOf(item), other = list[i + dir]; if (!other) return;
      // Đánh lại số thứ tự cách 10 để luôn đổi chỗ được
      const ordered = list.map((x, k) => ({ x, o: (k + 1) * 10 }));
      ordered[i].o = (i + dir + 1) * 10; ordered[i + dir].o = (i + 1) * 10;
      const b = F.writeBatch(db);
      ordered.forEach(({ x, o }) => { if (x.order !== o) b.update(refOf(x), { order: o, updatedAt: now() }); });
      await b.commit(); clearContentCache();
    }

    function pickFile(l) {
      const inp = Object.assign(document.createElement("input"), { type: "file", accept: TYPES.join(",") });
      inp.onchange = () => upload(l, inp.files[0]);
      inp.click();
    }
    async function upload(l, f) {
      if (!f) return;
      if (!TYPES.includes(f.type)) return toast("Chỉ nhận PDF hoặc ảnh PNG, JPG, WEBP", { error: true });
      if (f.size > APP.maxFileMB * 1048576) return toast(`Tệp vượt quá ${APP.maxFileMB} MB. Hãy nén PDF (ví dụ ilovepdf.com → Compress) rồi tải lại`, { error: true });
      const box = () => $("#up_" + CSS.escape(l.id), root);
      const show = pct => { const el = box(); if (el) el.innerHTML = `<div class="progress"><i style="width:${pct}%"></i></div><span class="muted">Đang tải lên ${pct}%… đừng đóng trang</span>`; };
      show(0);
      try {
        const old = l.file;
        const file = await uploadLessonFile(l.id, f, show);
        await save([[d("lessons", l.id), { file, updatedAt: now() }, true]], old ? "replace" : "upload", "lesson", l.id, `${old ? "Thay" : "Tải"} tệp "${f.name}" cho bài "${l.title}"`);
        if (old?.ver) deleteLessonFile(l.id, old).catch(() => {}); // dọn mảnh cũ, giữ nguyên mã bài + tiến độ
        toast(old ? "Đã thay tệp, giữ nguyên bài và tiến độ" : "Đã tải tệp lên");
      } catch (e) {
        const el = box(); if (el) el.innerHTML = "";
        toast("Tải lên thất bại: " + errMsg(e), { error: true });
      }
    }
  },
};

async function lessonForm(l = {}) {
  const v = await dialog({ title: l.id ? "Sửa bài" : "Thêm bài", ok: "Lưu", fields: [
    { id: "title", label: "Tên bài", value: l.title, required: true, max: 200 },
    { id: "summary", label: "Tóm tắt (giúp tìm kiếm)", type: "textarea", value: l.summary, max: 1000 },
    { id: "minutes", label: "Thời lượng đọc (phút, có thể để 0)", type: "number", value: l.minutes ?? 0 },
  ] });
  if (!v) return null;
  const minutes = Math.round(v.minutes) || 0;
  if (minutes < 0 || minutes > 600) { toast("Thời lượng từ 0 đến 600 phút", { error: true }); return null; }
  return { title: v.title, summary: v.summary, minutes };
}
