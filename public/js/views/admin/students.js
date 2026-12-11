// Quản lý sinh viên: tìm, lọc, duyệt / từ chối / khoá / mở khoá / gia hạn tay, xuất CSV. Mọi thao tác ghi nhật ký.
import { F, d, c, db, rows, ms, now, audit } from "../../fb.js";
import { profileState, STATUS } from "../../store.js";
import { icon } from "../../lib/icons.js";
import { $, esc, fold, fmtDate, fmtDateTime, daysLeft, DAY, toast, errMsg, dialog, confirmBox, skeleton, downloadCsv, debounce } from "../../lib/ui.js";

const TABS = [["pending", "Chờ duyệt"], ["unpaid", "Chưa trả"], ["active", "Đang học"], ["expired", "Hết hạn"], ["rejected", "Từ chối"], ["locked", "Đã khoá"], ["all", "Tất cả"]];
let tab = "pending";

export default {
  title: "Sinh viên",
  render(root, { track }) {
    let list = null;
    root.innerHTML = `<h1>Sinh viên</h1>
      <div class="toolbar"><input class="input" id="q" type="search" placeholder="Tìm tên, mã SV, email, lớp" aria-label="Tìm sinh viên">
        <button class="btn secondary" id="csv">${icon("download", "sm")}Xuất CSV</button></div>
      <div class="chips" id="tabs" role="tablist"></div><div id="list">${skeleton(3, 120)}</div>`;
    const filtered = () => {
      const q = fold($("#q", root).value.trim());
      return list.filter(p => (tab === "all" || p.st === tab) && (!q || fold([p.fullName, p.studentCode, p.email, p.className, p.cohort, p.phone].join(" ")).includes(q)));
    };
    const paint = () => {
      if (!list) return;
      $("#tabs", root).innerHTML = TABS.map(([k, l]) => `<button class="chip ${k === tab ? "on" : ""}" role="tab" aria-selected="${k === tab}" data-t="${k}">${l}<b>${k === "all" ? list.length : list.filter(p => p.st === k).length}</b></button>`).join("");
      const f = filtered().sort((a, b) => (ms(b.createdAt) || 0) - (ms(a.createdAt) || 0));
      $("#list", root).innerHTML = f.length ? f.map(card).join("") : `<div class="empty">${icon("users")}<b>Không có sinh viên ở mục này</b></div>`;
    };
    const card = p => {
      const [label, tone] = STATUS[p.st] || ["—", "mute"], exp = ms(p.expiresAt);
      return `<div class="card" data-id="${esc(p.id)}">
        <div class="row"><div class="grow"><b>${esc(p.fullName)}</b> <span class="muted">· ${esc(p.studentCode)}</span>
          <div class="muted small">${esc(p.className)} · ${esc(p.cohort)} · <a href="tel:${esc(p.phone)}">${esc(p.phone)}</a></div>
          <div class="muted small">${esc(p.email)} ${p.emailVerified ? `<span class="badge ok">${icon("check", "sm")}Email</span>` : `<span class="badge warn">Chưa xác thực email</span>`}</div>
          <div class="muted small">Đăng ký ${fmtDateTime(ms(p.createdAt))}${exp ? ` · Hạn ${fmtDate(exp)}${p.st === "active" ? ` (còn ${daysLeft(exp)} ngày)` : ""}` : ""}</div>
          ${p.reviewNote && ["rejected", "locked"].includes(p.status) ? `<div class="small" style="color:var(--bad)">Lý do: ${esc(p.reviewNote)}</div>` : ""}</div>
          <span class="badge ${tone}">${label}</span></div>
        <div class="actions">${actions(p)}</div></div>`;
    };
    const actions = p => {
      const b = (a, l, cls = "secondary") => `<button class="btn ${cls} sm" data-a="${a}">${l}</button>`;
      if (p.status === "pending") return b("approve", "Duyệt", "primary") + b("reject", "Từ chối");
      if (p.status === "rejected") return b("approve", "Duyệt lại", "primary");
      if (p.status === "locked") return b("unlock", "Mở khoá");
      return b("extend", "Gia hạn tay") + b("lock", "Khoá");
    };

    $("#tabs", root).onclick = e => { const t = e.target.closest("[data-t]"); if (t) { tab = t.dataset.t; paint(); } };
    $("#q", root).oninput = debounce(paint, 200);
    $("#list", root).onclick = e => {
      const btn = e.target.closest("[data-a]"); if (!btn) return;
      const p = list.find(x => x.id === btn.closest("[data-id]").dataset.id);
      act(btn.dataset.a, p, btn);
    };
    $("#csv", root).onclick = async () => {
      const f = filtered();
      if (!f.length) return toast("Không có dữ liệu để xuất");
      downloadCsv(`sinh-vien-${new Date().toISOString().slice(0, 10)}.csv`,
        ["Họ tên", "Mã SV", "Lớp", "Khoá", "Điện thoại", "Email", "Trạng thái", "Hạn dùng", "Ngày đăng ký"],
        f.map(p => [p.fullName, p.studentCode, p.className, p.cohort, p.phone, p.email, (STATUS[p.st] || [p.st])[0], fmtDate(ms(p.expiresAt)), fmtDate(ms(p.createdAt))]));
      audit(null, "export", "profiles", "csv", `Xuất CSV ${f.length} sinh viên (mục ${tab})`).catch(() => {});
    };

    track(F.onSnapshot(c("profiles"), s => { list = rows(s).map(p => ({ ...p, st: profileState(p) })); paint(); },
      e => ($("#list", root).innerHTML = `<div class="empty"><b>Không tải được danh sách</b><p>${esc(errMsg(e))}</p></div>`)));
  },
};

async function act(a, p, btn) {
  const name = `${p.fullName} (${p.studentCode})`;
  const commit = async (patch, action, summary, reason = "") => {
    btn.disabled = true;
    try {
      const b = F.writeBatch(db);
      b.update(d("profiles", p.id), { ...patch, reviewedAt: now() });
      audit(b, action, "profile", p.id, summary, reason);
      await b.commit();
      toast(summary);
    } catch (e) { toast(errMsg(e), { error: true }); btn.disabled = false; }
  };
  if (a === "approve") {
    if (!p.emailVerified && !(await confirmBox({ title: "Sinh viên chưa xác thực email", text: "Vẫn duyệt? Sinh viên chỉ xem được bài sau khi xác thực email.", ok: "Vẫn duyệt" }))) return;
    return commit({ status: "approved", reviewNote: "" }, "approve", `Đã duyệt ${name}`);
  }
  if (a === "reject") {
    const v = await dialog({ title: `Từ chối ${name}`, text: "Sinh viên sẽ thấy lý do này.", ok: "Từ chối", danger: true,
      fields: [{ id: "reason", label: "Lý do", type: "textarea", required: true, minLen: 3, max: 500, value: "Thông tin mã SV/lớp chưa khớp với danh sách lớp" }] });
    if (v) commit({ status: "rejected", reviewNote: v.reason }, "reject", `Đã từ chối ${name}`, v.reason);
  }
  if (a === "lock") {
    const v = await dialog({ title: `Khoá ${name}?`, text: "Sinh viên không xem được bài cho tới khi mở khoá.", ok: "Khoá", danger: true,
      fields: [{ id: "reason", label: "Lý do", type: "textarea", required: true, minLen: 3, max: 500 }] });
    if (v) commit({ status: "locked", reviewNote: v.reason }, "lock", `Đã khoá ${name}`, v.reason);
  }
  if (a === "unlock") {
    const v = await dialog({ title: `Mở khoá ${name}?`, ok: "Mở khoá", fields: [{ id: "reason", label: "Lý do", required: true, minLen: 3, max: 500 }] });
    if (v) commit({ status: "approved", reviewNote: "" }, "unlock", `Đã mở khoá ${name}`, v.reason);
  }
  if (a === "extend") {
    const v = await dialog({ title: `Gia hạn tay cho ${name}`, text: "Dùng cho trường hợp đặc biệt (đã thu tiền ngoài hệ thống, bù ngày...).", ok: "Gia hạn",
      fields: [{ id: "days", label: "Số ngày cộng thêm", type: "number", value: 30, required: true }, { id: "reason", label: "Lý do", required: true, minLen: 3, max: 500 }] });
    if (!v) return;
    const days = Math.round(v.days);
    if (!(days >= 1 && days <= 3650)) return toast("Số ngày từ 1 đến 3650", { error: true });
    const base = Math.max(Date.now(), ms(p.expiresAt) || 0);
    commit({ expiresAt: F.Timestamp.fromMillis(base + days * DAY) }, "extend", `Gia hạn ${days} ngày cho ${name} (đến ${fmtDate(base + days * DAY)})`, v.reason);
  }
}
