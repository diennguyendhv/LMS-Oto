// Điều hướng + đăng xuất dùng chung (tách riêng để các màn hình import không bị vòng lặp).
import { auth, A } from "./fb.js";
import { clearFileCache } from "./lib/files.js";
export const go = path => { location.hash = "#/" + path; };
export async function logout() {
  go("");                                   // về trang chủ trước, để không "nhớ" trang đang học
  await A.signOut(auth);
  sessionStorage.removeItem("lms_next");
  clearFileCache(); // máy dùng chung: không để lại tài liệu đã tải
}
