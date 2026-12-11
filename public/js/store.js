// Trạng thái dùng chung + quy tắc quyền truy cập (phía giao diện; quyền thật nằm ở firestore.rules).
import { ms } from "./fb.js";

export const store = {
  user: null,        // Firebase user
  isAdmin: false,
  profile: undefined, // undefined = đang tải, null = chưa có hồ sơ
  settings: null,
  busy: false,       // đang đăng ký: tạm không tự chuyển trang
};

const subs = new Set();
export const subscribe = f => (subs.add(f), () => subs.delete(f));
export const emit = () => subs.forEach(f => f());

export const expiresAt = () => ms(store.profile?.expiresAt);
// Giai đoạn miễn phí: giảng viên bật trong Cài đặt (luật Firestore kiểm tra cùng cờ này)
export const freeMode = () => store.settings?.free === true;

// Trạng thái của người đang đăng nhập
export function state() {
  const u = store.user, p = store.profile;
  if (!u) return "guest";
  if (store.isAdmin) return "admin";
  if (p === undefined) return "loading";
  if (p === null) return "noprofile";
  if (p.status === "locked") return "locked";
  if (!u.emailVerified) return "unverified";
  if (p.status === "pending") return "pending";
  if (p.status === "rejected") return "rejected";
  if (store.settings === null) return "loading";
  if (freeMode()) return "active";
  const exp = expiresAt();
  if (!exp) return "unpaid";
  return exp > Date.now() ? "active" : "expired";
}

export const STATUS = {
  pending: ["Chờ duyệt", "warn"], approved: ["Đã duyệt", "ok"], rejected: ["Bị từ chối", "bad"], locked: ["Đã khoá", "bad"],
  active: ["Đang hoạt động", "ok"], expired: ["Hết hạn", "warn"], unpaid: ["Chưa thanh toán", "info"],
};

// Trạng thái hiển thị của 1 hồ sơ (cho giảng viên)
export function profileState(p) {
  if (p.status !== "approved") return p.status;
  if (freeMode()) return "active";
  const e = ms(p.expiresAt);
  return !e ? "unpaid" : e > Date.now() ? "active" : "expired";
}
