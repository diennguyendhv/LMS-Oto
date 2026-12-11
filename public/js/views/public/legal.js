// Điều khoản + Chính sách bảo mật (bản mẫu — CẦN rà soát pháp lý trước khi vận hành thật).
import { store } from "../../store.js";
import { esc } from "../../lib/ui.js";
import { APP } from "../../config.js";

const who = () => esc(store.settings?.teacherName || "Giảng viên phụ trách");
const draft = `<div class="notice warn">Bản mẫu, phiên bản ${APP.consentVersion}. Cần rà soát pháp lý (Nghị định 13/2023/NĐ-CP) trước khi thu tiền thật.</div>`;

export const terms = {
  title: "Điều khoản sử dụng",
  render(root) {
    root.innerHTML = `<article class="prose card">${draft}<h1>Điều khoản sử dụng</h1>
      <h2>1. Tài khoản</h2><ul><li>Mỗi sinh viên dùng một tài khoản với thông tin thật; không chia sẻ tài khoản.</li>
      <li>Tài khoản chỉ xem tài liệu khi đã xác thực email, được ${who()} duyệt và còn hạn sử dụng.</li></ul>
      <h2>2. Học phí và gia hạn</h2><ul><li>Gói truy cập mở tất cả học phần trong thời hạn đã công bố.</li>
      <li>Chuyển khoản đúng số tiền và giữ nguyên nội dung để được xác nhận. Hết hạn vẫn đăng nhập để gia hạn; dữ liệu không bị xoá.</li></ul>
      <h2>3. Bản quyền tài liệu</h2><ul><li>Tài liệu chỉ dùng cho mục đích học tập cá nhân. Không sao chép, phát tán, đăng lại.</li>
      <li>Tài liệu hiển thị kèm họ tên, mã sinh viên để truy nguồn khi bị phát tán.</li></ul>
      <h2>4. Tạm khoá</h2><p>Tài khoản vi phạm có thể bị tạm khoá; sinh viên được thông báo lý do và cách liên hệ.</p></article>`;
  },
};

export const privacy = {
  title: "Chính sách bảo mật",
  render(root) {
    root.innerHTML = `<article class="prose card">${draft}<h1>Chính sách bảo mật dữ liệu cá nhân</h1>
      <h2>Dữ liệu thu thập</h2><p>Họ tên, mã sinh viên, lớp, khoá, số điện thoại, email, lịch sử thanh toán và tiến độ học.</p>
      <h2>Mục đích</h2><ul><li>Xác minh bạn là sinh viên để duyệt tài khoản.</li><li>Đối soát học phí, gia hạn.</li><li>Hiển thị watermark trên tài liệu để chống phát tán.</li><li>Gửi thông báo liên quan đến việc học.</li></ul>
      <h2>Người được xem</h2><p>Chỉ ${who()} (quản trị) và chính bạn. Không bán, không chia sẻ cho bên thứ ba ngoài nhà cung cấp hạ tầng (Google Firebase) và dịch vụ tạo mã QR chuyển khoản.</p>
      <h2>Lưu trữ</h2><p>Dữ liệu được giữ trong thời gian bạn còn sử dụng dịch vụ và theo nghĩa vụ lưu chứng từ thanh toán.</p>
      <h2>Quyền của bạn</h2><p>Xem, sửa thông tin trong mục Tài khoản; yêu cầu xoá/ngừng xử lý dữ liệu bằng cách liên hệ ${who()}${store.settings?.contactEmail ? ` qua ${esc(store.settings.contactEmail)}` : ""}.</p></article>`;
  },
};
