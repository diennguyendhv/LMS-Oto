# Tài liệu Công nghệ Ô tô — bản MVP

**Trang đang chạy:** https://daotattham-oto.web.app (dự án Firebase `daotattham-oto`, gói Spark miễn phí, Firestore ở Singapore).
Cập nhật trang sau khi sửa mã: `npx firebase deploy --only hosting,firestore:rules`.

Website cho sinh viên đọc tài liệu học phần. Chạy trên điện thoại.

**Chạy hoàn toàn trên gói Firebase miễn phí (Spark), không cần gắn thẻ.**
- Chỉ dùng Authentication, Firestore và Hosting.
- Không dùng Cloud Storage (dịch vụ này nay bắt buộc gói Blaze có thẻ). Tệp PDF/ảnh được cắt thành mảnh ~900 KB và lưu thẳng trong Firestore, với quyền xem giống bài học.
- Có công tắc **Miễn phí (giai đoạn đầu)** trong Cài đặt: bật thì sinh viên đã duyệt và đã xác thực email học ngay, không cần chuyển khoản. Khi muốn thu phí thì tắt; phần thanh toán VietQR đã có sẵn.

## Đã có trong MVP

**Khách**
- Trang chủ: giới thiệu, học phần (tên, mô tả, số bài), học phí, cách đăng ký, liên hệ.
- Điều khoản và Chính sách bảo mật (bản mẫu, xem lưu ý cuối tệp).

**Sinh viên**
- Đăng ký: họ tên, mã SV, lớp, khoá, SĐT, email, mật khẩu ≥ 12 ký tự, đồng ý chính sách.
  - Mỗi mã SV chỉ có một tài khoản.
- Xác thực email. Sau đó chờ giảng viên duyệt; bị từ chối thì sửa và gửi lại.
- Khi tắt chế độ miễn phí: thanh toán bằng mã VietQR. Mỗi đơn có nội dung riêng `OTOxxxxxxxx`.
  - Hết hạn vẫn đăng nhập được để gia hạn.
  - Thời hạn mới = max(hôm nay, hạn cũ) + số ngày.
- Học:
  - Tổng quan: số ngày còn lại, "Tiếp tục học", thông báo, tiến độ.
  - Học phần → chương → bài.
  - Trình xem PDF/ảnh có phóng to và watermark họ tên, mã SV, giờ.
  - Đánh dấu đã xem, bài trước / bài sau, tìm kiếm không dấu.
- Tài khoản: sửa SĐT, đổi mật khẩu, lịch sử thanh toán, đăng xuất.

**Giảng viên** (tài khoản có tài liệu `admins/{UID}` trong Firestore; có thể nhiều người)
- Tổng quan: chờ duyệt, đơn chờ, đang học, sắp hết hạn, doanh thu tháng/năm, tiền chuyển thừa.
- Sinh viên: lọc, tìm, duyệt, từ chối (bắt buộc lý do), khoá/mở khoá, gia hạn tay, xuất CSV (mở được bằng Excel).
- Thanh toán: xác nhận đã nhận tiền (chỉ kích hoạt một lần, kể cả bấm hai lần hay hai máy cùng bấm), huỷ đơn, xuất CSV.
- Nội dung:
  - Thêm/sửa học phần, chương, bài; đổi thứ tự; ẩn/hiện (không xoá cứng).
  - Tải PDF/ảnh ≤ 20 MB; thay tệp vẫn giữ nguyên bài và tiến độ sinh viên.
  - Nên nén PDF trước khi tải (ví dụ ilovepdf.com → Compress PDF) để tiết kiệm dung lượng miễn phí.
- Thông báo, Cài đặt (học phí, số ngày, tài khoản nhận tiền, thông tin trang), Nhật ký thao tác (không sửa/xoá được).

**Bảo mật** (quyền nằm ở máy chủ, không tin trình duyệt)
- `firestore.rules`:
  - Sinh viên chỉ thấy hồ sơ của mình.
  - Chỉ sinh viên đã duyệt, đã xác thực email và còn hạn mới đọc được bài.
  - Đơn phải đúng giá trong Cài đặt.
  - Chỉ giảng viên xác nhận tiền, và hạn mới phải khớp với đơn.
  - Mảnh tệp bài học chỉ đọc được khi đủ điều kiện như trên; không có đường link công khai.
  - Bật/tắt miễn phí chỉ giảng viên làm được, luật máy chủ kiểm tra cùng cờ này.
- Tệp đã xem được giữ trên máy để mở lại nhanh, không tốn lượt đọc; tự xoá khi đăng xuất.
- Hosting có các header bảo mật (CSP, HSTS, chống nhúng khung...).
- Có 14 bài kiểm thử luật bảo mật: `npm test`.

## Chạy thử trên máy (không cần tài khoản Firebase)

Cần Node.js, Java (cho trình giả lập) và Python. Lần đầu chạy `npm install`.

Mở 3 cửa sổ dòng lệnh trong thư mục `LMS-Oto`:

1. Bật trình giả lập Auth và Firestore:
   ```
   npm run dev
   ```
2. Nạp dữ liệu mẫu. Lệnh này xoá sạch dữ liệu giả lập rồi tạo lại:
   ```
   npm run seed
   ```
3. Mở trang tại http://localhost:5520:
   ```
   npm run serve
   ```

Tài khoản mẫu (chỉ có trên giả lập):

| Vai trò | Email | Mật khẩu |
|---|---|---|
| Giảng viên | giangvien@demo.test | DemoGiangVien2026 |
| SV đang học | sv.danghoc@demo.test | DemoSinhVien2026 |
| SV chờ duyệt | sv.choduyet@demo.test | DemoSinhVien2026 |
| SV đã duyệt, chưa trả | sv.chuatra@demo.test | DemoSinhVien2026 |
| SV hết hạn | sv.hethan@demo.test | DemoSinhVien2026 |

Trên giả lập không gửi email thật. Để thử luồng xác thực email khi đăng ký tài khoản mới:
- Lấy đường link xác thực tại http://127.0.0.1:9299/emulator/v1/projects/demo-lms-oto/oobCodes.
- Mở link đó, rồi bấm "Tôi đã xác thực".

Kiểm thử luật bảo mật (tắt `npm run dev` trước vì trùng cổng):
```
npm test
```

## Đưa lên mạng thật

1. Tạo dự án Firebase mới tại https://console.firebase.google.com, giữ gói **Spark (miễn phí)**.
   - Bật **Authentication → Email/Password** và **Firestore** (vùng `asia-southeast1`).
   - **Không** bật Storage, không cần thẻ.
2. Thêm Web app, rồi chép cấu hình vào `public/js/config.js` (biến `FIREBASE = {...}`).
3. Triển khai:
   ```
   npx firebase deploy --only hosting,firestore:rules --project <ma-du-an>
   ```
4. Đăng ký tài khoản giảng viên ngay trên trang:
   - Hoàn tất hồ sơ bằng thông tin bất kỳ.
   - Lấy UID trong Authentication.
   - Tạo bằng tay trong Firestore: collection `admins`, Document ID = UID đó, thêm 1 trường `email` (string). Thêm giảng viên khác: lặp lại với UID của họ; gỡ quyền: xoá tài liệu đó.
   - Đăng nhập lại là thành giảng viên.
5. Vào **Khác → Cài đặt**, bật **Miễn phí (giai đoạn đầu)** và lưu. Khi muốn thu phí sau này, nhập học phí, tài khoản nhận tiền, rồi tắt miễn phí.
   - Quét thử mã QR xem trước, kiểm tra đúng tên chủ tài khoản.
   - Không cần chuyển tiền để thử.
6. Nên làm thêm:
   - Bật **App Check**.
   - Giới hạn API key theo tên miền.
   - Đổi mẫu email tiếng Việt trong Authentication → Templates.

## Hạn mức gói miễn phí (Spark) — cần biết

| Hạn mức | Mức miễn phí | Ước tính |
|---|---|---|
| Firestore lưu trữ | 1 GB | ~200 bài PDF 5 MB. Nén PDF giúp chứa nhiều hơn |
| Firestore lượt đọc | 50.000 / ngày | Mở 1 bài PDF 5 MB ≈ 7–10 lượt; mở lại trên cùng máy: 0 |
| Firestore băng thông ra | 10 GB / tháng | ≈ 2.000 lượt mở PDF 5 MB lần đầu mỗi tháng |
| Hosting | 10 GB lưu, 360 MB/ngày | Trang web rất nhẹ, PDF.js tải từ jsdelivr |
| Email xác thực / quên mật khẩu | Có giới hạn gửi mỗi ngày | Đủ cho vài trăm sinh viên |

- Vượt hạn mức thì Firebase **tạm ngừng đến ngày/tháng sau**, không tự trừ tiền (gói Spark không có thẻ).
- Khi đông sinh viên, chuyển sang Blaze và đổi về Cloud Storage cho rẻ hơn khi xem nhiều.
- Theo dõi mức dùng ở Firebase Console → Usage and billing.

## Giới hạn của MVP

- **Chưa tự đối soát ngân hàng (SePay webhook).** Giảng viên mở sao kê và bấm xác nhận.
  - Muốn tự động cần Cloud Functions (gói Blaze) để giữ bí mật webhook ở máy chủ.
- Chưa có video, email nhắc gia hạn, hay giới hạn số thiết bị đăng nhập.
- **Watermark chỉ là rào cản và giúp truy nguồn.** Không thể chặn tuyệt đối chụp màn hình hay quay phim.
- **Điều khoản và Chính sách bảo mật là bản mẫu.** Cần người có chuyên môn pháp lý rà soát (Nghị định 13/2023/NĐ-CP về dữ liệu cá nhân) trước khi thu tiền thật.
