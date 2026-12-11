// Thông báo cho sinh viên (hiện ở trang Tổng quan). Không xoá: ẩn đi.
import { F, d, c, db, rows, ms, now, audit } from "../../fb.js";
import { icon } from "../../lib/icons.js";
import { $, esc, fmtDateTime, toast, errMsg, dialog, skeleton } from "../../lib/ui.js";

export default {
  title: "Thông báo",
  back: "admin/khac",
  render(root, { track }) {
    root.innerHTML = `<div class="row"><h1 class="grow">Thông báo</h1><button class="btn primary sm" id="add">${icon("plus", "sm")}Viết</button></div><div id="l">${skeleton(2, 90)}</div>`;
    let list = [];
    track(F.onSnapshot(c("announcements"), s => {
      list = rows(s).sort((a, b) => (ms(b.createdAt) || Date.now()) - (ms(a.createdAt) || Date.now()));
      $("#l", root).innerHTML = list.length ? list.map(a => `<div class="card" data-id="${esc(a.id)}">
        <div class="row"><b class="grow">${esc(a.title)}</b><span class="badge ${a.published ? "ok" : "mute"}">${a.published ? "Đang hiện" : "Đang ẩn"}</span></div>
        <div class="muted small">${fmtDateTime(ms(a.createdAt))}</div><p style="white-space:pre-line;margin:8px 0 0">${esc(a.body)}</p>
        <div class="actions"><button class="btn ghost sm" data-a="edit">${icon("edit", "sm")}Sửa</button><button class="btn ghost sm" data-a="pub">${a.published ? "Ẩn" : "Hiện"}</button></div></div>`).join("")
        : `<div class="empty">${icon("bell")}<b>Chưa có thông báo</b></div>`;
    }, e => ($("#l", root).innerHTML = `<div class="empty"><b>Không tải được</b><p>${esc(errMsg(e))}</p></div>`)));

    const form = a => dialog({ title: a ? "Sửa thông báo" : "Viết thông báo", ok: a ? "Lưu" : "Đăng", fields: [
      { id: "title", label: "Tiêu đề", value: a?.title, required: true, max: 160 },
      { id: "body", label: "Nội dung", type: "textarea", value: a?.body, required: true, max: 4000 }] });
    const write = async (ref, data, merge, action, summary) => {
      const b = F.writeBatch(db);
      merge ? b.update(ref, data) : b.set(ref, data);
      audit(b, action, "announcement", ref.id, summary);
      await b.commit();
    };
    $("#add", root).onclick = async () => {
      const v = await form(); if (!v) return;
      const ref = F.doc(c("announcements"));
      write(ref, { ...v, published: true, createdAt: now() }, false, "create", `Đăng thông báo "${v.title}"`).then(() => toast("Đã đăng thông báo")).catch(e => toast(errMsg(e), { error: true }));
    };
    $("#l", root).onclick = async e => {
      const b = e.target.closest("[data-a]"); if (!b) return;
      const a = list.find(x => x.id === b.closest("[data-id]").dataset.id);
      try {
        if (b.dataset.a === "edit") { const v = await form(a); if (v) await write(d("announcements", a.id), v, true, "update", `Sửa thông báo "${v.title}"`); }
        else await write(d("announcements", a.id), { published: !a.published }, true, a.published ? "hide" : "publish", `${a.published ? "Ẩn" : "Hiện"} thông báo "${a.title}"`);
      } catch (err) { toast(errMsg(err), { error: true }); }
    };
  },
};
