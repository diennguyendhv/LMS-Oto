// Cấu hình chung. Khi tạo dự án Firebase thật: dán cấu hình web app vào FIREBASE.
// Số tài khoản, giá, thời hạn KHÔNG đặt ở đây: giảng viên sửa trong Quản trị → Cài đặt.
// Dự án thật (gói Spark miễn phí). Cấu hình web này là công khai; quyền truy cập do firestore.rules quyết định.
export const FIREBASE = {
  apiKey: "AIzaSyDlh5Xw0dvqf-_3wkTm2F6wNEqe-NDgIbk",
  authDomain: "daotattham-oto.firebaseapp.com",
  projectId: "daotattham-oto",
  messagingSenderId: "263226099775",
  appId: "1:263226099775:web:1e015755dbb896759bd08a",
};

export const APP = {
  name: "Tài liệu Công nghệ Ô tô",
  consentVersion: "1.0",          // tăng khi sửa Điều khoản/Chính sách -> lưu kèm hồ sơ
  minPassword: 12,
  remindDays: 14,                 // hiện cảnh báo "sắp hết hạn" khi còn <= số ngày này
  maxFileMB: 20,                  // gói Spark: Firestore miễn phí 1 GB tổng, nên giữ tệp gọn (nén PDF trước khi tải lên)
  chunkBytes: 900000,             // mỗi mảnh tệp lưu trong 1 tài liệu Firestore (giới hạn 1 MB/tài liệu)
  pdfjs: "https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/",
};

const local = ["localhost", "127.0.0.1"].includes(location.hostname);
// Chạy trên máy (localhost) hoặc chưa có cấu hình thật -> dùng trình giả lập Firebase
export const EMULATOR = local || !FIREBASE;
export const FB = FIREBASE || {
  apiKey: "demo-key", authDomain: "demo-lms-oto.firebaseapp.com", projectId: "demo-lms-oto",
  appId: "demo",
};
export const EMU = { auth: "http://127.0.0.1:9299", firestore: ["127.0.0.1", 8195] };
