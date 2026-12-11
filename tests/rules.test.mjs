// Kiểm tra luật bảo mật Firestore trên trình giả lập: npm test
import { test, before, after } from "node:test";
import { readFileSync } from "node:fs";
import { initializeTestEnvironment, assertSucceeds, assertFails } from "@firebase/rules-unit-testing";
import { doc, getDoc, setDoc, updateDoc, deleteDoc, writeBatch, collection, getDocs, query, where, Timestamp, serverTimestamp, Bytes } from "firebase/firestore";

const DAY = 86400000;
const ts = ms => Timestamp.fromMillis(ms);
let env;

// Người dùng thử. email_verified nằm trong token đăng nhập.
const as = (uid, verified = true) => env.authenticatedContext(uid, { email: uid + "@sv.test", email_verified: verified });
const db = (uid, v) => as(uid, v).firestore();

before(async () => {
  env = await initializeTestEnvironment({
    projectId: "demo-lms-oto",
    firestore: { rules: readFileSync("firestore.rules", "utf8"), host: "127.0.0.1", port: 8195 },
  });
  await env.withSecurityRulesDisabled(async c => {
    const f = c.firestore();
    await setDoc(doc(f, "admins/gv"), { email: "gv@sv.test" });
    await setDoc(doc(f, "admins/gv2"), { email: "gv2@sv.test" });
    await setDoc(doc(f, "settings/public"), { siteName: "LMS", price: 30000, days: 365 });
    await setDoc(doc(f, "courses/c1"), { title: "Động cơ", published: true });
    await setDoc(doc(f, "courses/c2"), { title: "Nháp", published: false });
    await setDoc(doc(f, "courses/c1/chapters/ch1"), { title: "Chương 1", published: true });
    await setDoc(doc(f, "lessons/l1"), { courseId: "c1", chapterId: "ch1", title: "Bài 1", published: true });
    await setDoc(doc(f, "lessons/l2"), { courseId: "c1", chapterId: "ch1", title: "Nháp", published: false });
    // Sinh viên đang học (còn hạn), hết hạn, đã duyệt chưa trả tiền
    await setDoc(doc(f, "profiles/sv_ok"), { status: "approved", expiresAt: ts(Date.now() + 100 * DAY), studentCode: "OK1", fullName: "A" });
    await setDoc(doc(f, "profiles/sv_exp"), { status: "approved", expiresAt: ts(Date.now() - DAY), studentCode: "EXP1", fullName: "B" });
    await setDoc(doc(f, "profiles/sv_new"), { status: "approved", expiresAt: null, studentCode: "NEW1", fullName: "Nguyễn Văn C" });
    await setDoc(doc(f, "profiles/sv_pend"), { status: "pending", expiresAt: null, studentCode: "P1", fullName: "D", className: "x", cohort: "1", phone: "0900000000" });
    await setDoc(doc(f, "lessons/l1/chunks/abcdefgh12-0"), { data: Bytes.fromUint8Array(new Uint8Array([37, 80, 68, 70])) });
    await setDoc(doc(f, "lessons/l2/chunks/abcdefgh12-0"), { data: Bytes.fromUint8Array(new Uint8Array([37, 80, 68, 70])) });
  });
});
after(() => env.cleanup());

const register = (f, uid, extra = {}, code = "SV" + uid.toUpperCase().replace(/[^A-Z0-9]/g, "")) => {
  const b = writeBatch(f);
  b.set(doc(f, "profiles", uid), {
    fullName: "Trần Văn A", studentCode: code, className: "DLK18", cohort: "K18", phone: "0912345678", email: uid + "@sv.test",
    status: "pending", expiresAt: null, emailVerified: false, consentVersion: "1.0", consentAt: serverTimestamp(), createdAt: serverTimestamp(), ...extra,
  });
  b.set(doc(f, "studentCodes", code), { uid });
  return b.commit();
};

test("đăng ký: tạo hồ sơ chờ duyệt được", async () => {
  await assertSucceeds(register(db("reg1", false), "reg1"));
});
test("đăng ký: không tự đặt trạng thái đã duyệt / có hạn", async () => {
  await assertFails(register(db("reg2", false), "reg2", { status: "approved" }));
  await assertFails(register(db("reg3", false), "reg3", { expiresAt: ts(Date.now() + 365 * DAY) }));
});
test("đăng ký: mã sinh viên đã có người dùng thì bị chặn", async () => {
  await assertFails(register(db("reg4", false), "reg4", {}, "SVREG1"));
});
test("sinh viên không tự sửa trạng thái / hạn / mã SV", async () => {
  const f = db("reg1", false);
  await assertFails(updateDoc(doc(f, "profiles/reg1"), { status: "approved" }));
  await assertFails(updateDoc(doc(f, "profiles/reg1"), { expiresAt: ts(Date.now() + DAY) }));
  await assertFails(updateDoc(doc(f, "profiles/reg1"), { studentCode: "KHAC" }));
  await assertSucceeds(updateDoc(doc(f, "profiles/reg1"), { phone: "0987654321" }));
  await assertFails(updateDoc(doc(f, "profiles/reg1"), { emailVerified: true })); // email chưa xác thực thật
  await assertSucceeds(updateDoc(doc(db("reg1", true), "profiles/reg1"), { emailVerified: true }));
});
test("không xem được hồ sơ người khác", async () => {
  await assertFails(getDoc(doc(db("reg1"), "profiles/sv_ok")));
  await assertFails(getDocs(collection(db("reg1"), "profiles")));
  await assertSucceeds(getDocs(collection(db("gv"), "profiles")));
});
test("khách xem học phần công khai, không xem chương/bài", async () => {
  const g = env.unauthenticatedContext().firestore();
  await assertSucceeds(getDoc(doc(g, "courses/c1")));
  await assertFails(getDoc(doc(g, "courses/c2")));
  await assertSucceeds(getDocs(query(collection(g, "courses"), where("published", "==", true))));
  await assertFails(getDoc(doc(g, "courses/c1/chapters/ch1")));
  await assertFails(getDoc(doc(g, "lessons/l1")));
});
test("chỉ sinh viên còn hạn + đã xác thực email mới xem bài", async () => {
  await assertSucceeds(getDoc(doc(db("sv_ok"), "lessons/l1")));
  await assertSucceeds(getDoc(doc(db("sv_ok"), "courses/c1/chapters/ch1")));
  await assertFails(getDoc(doc(db("sv_ok"), "lessons/l2")));        // bài chưa công bố
  await assertFails(getDoc(doc(db("sv_ok", false), "lessons/l1"))); // email chưa xác thực
  await assertFails(getDoc(doc(db("sv_exp"), "lessons/l1")));       // hết hạn
  await assertFails(getDoc(doc(db("sv_new"), "lessons/l1")));       // chưa trả tiền
  await assertFails(getDoc(doc(db("sv_pend"), "lessons/l1")));      // chưa duyệt
});
test("tệp bài học (mảnh trong Firestore): chỉ sinh viên còn hạn đọc được, chỉ giảng viên ghi", async () => {
  const chunk = (u, l = "l1", id = "abcdefgh12-0") => doc(u ? db(u) : env.unauthenticatedContext().firestore(), `lessons/${l}/chunks/${id}`);
  const bytes = n => ({ data: Bytes.fromUint8Array(new Uint8Array(n)) });
  await assertSucceeds(getDoc(chunk("sv_ok")));
  await assertFails(getDoc(chunk("sv_ok", "l2")));   // bài chưa công bố
  await assertFails(getDoc(chunk("sv_exp")));        // hết hạn
  await assertFails(getDoc(chunk("sv_new")));        // chưa trả tiền
  await assertFails(getDoc(chunk(null)));            // khách
  await assertFails(setDoc(chunk("sv_ok", "l1", "zzzzzzzz12-1"), bytes(10)));
  await assertSucceeds(setDoc(chunk("gv", "l1", "zzzzzzzz12-1"), bytes(10)));
  await assertFails(setDoc(chunk("gv", "l1", "zzzzzzzz12-2"), bytes(960000)));        // mảnh quá lớn
  await assertFails(setDoc(chunk("gv", "l1", "ngan-0"), bytes(10)));
  await assertFails(setDoc(chunk("gv", "l1", "zzzzzzzz12-3"), { data: "khong-phai-bytes" }));
  const lesson = { courseId: "c1", chapterId: "ch1", title: "B", summary: "", order: 1, published: true, minutes: 0, updatedAt: serverTimestamp() };
  await assertSucceeds(setDoc(doc(db("gv"), "lessons/l9"), { ...lesson, file: { ver: "abcdefgh12", name: "a.pdf", size: 100, type: "application/pdf", chunks: 1 } }));
  await assertFails(setDoc(doc(db("gv"), "lessons/l9"), { ...lesson, file: { ver: "abcdefgh12", name: "a.exe", size: 100, type: "application/x-msdownload", chunks: 1 } }));
});
test("chế độ miễn phí: đã duyệt + xác thực email là học được, vẫn chặn người chưa duyệt", async () => {
  await env.withSecurityRulesDisabled(c => setDoc(doc(c.firestore(), "settings/public"), { free: true }, { merge: true }));
  try {
    await assertSucceeds(getDoc(doc(db("sv_new"), "lessons/l1")));        // chưa trả tiền
    await assertSucceeds(getDoc(doc(db("sv_exp"), "lessons/l1/chunks/abcdefgh12-0"))); // hết hạn
    await assertFails(getDoc(doc(db("sv_new", false), "lessons/l1")));    // chưa xác thực email
    await assertFails(getDoc(doc(db("sv_pend"), "lessons/l1")));          // chưa duyệt
    await assertFails(getDoc(doc(db("sv_new"), "lessons/l2")));           // bài ẩn
    await assertFails(setDoc(doc(db("sv_ok"), "settings/public"), { free: true }, { merge: true })); // SV không tự bật
  } finally {
    await env.withSecurityRulesDisabled(c => setDoc(doc(c.firestore(), "settings/public"), { free: false }, { merge: true }));
  }
});
test("tiến độ: còn hạn ghi được; hết hạn chỉ đọc", async () => {
  const p = { done: true, courseId: "c1", title: "Bài 1", updatedAt: serverTimestamp() };
  await assertSucceeds(setDoc(doc(db("sv_ok"), "progress/sv_ok/items/l1"), p));
  await assertFails(setDoc(doc(db("sv_exp"), "progress/sv_exp/items/l1"), p));
  await assertSucceeds(getDocs(collection(db("sv_exp"), "progress/sv_exp/items")));
  await assertFails(setDoc(doc(db("sv_ok"), "progress/sv_exp/items/l1"), p));
});

const order = (uid, code, extra = {}) => ({
  uid, code, amount: 30000, days: 365, status: "pending", createdAt: serverTimestamp(), studentCode: "NEW1", fullName: "Nguyễn Văn C", ...extra,
});
test("đơn thanh toán: đã duyệt mới tạo được, giá lấy đúng cấu hình", async () => {
  const f = db("sv_new");
  await assertFails(setDoc(doc(f, "orders/OTOABCDEFGH"), order("sv_new", "OTOABCDEFGH", { amount: 1000 })));
  await assertFails(setDoc(doc(f, "orders/OTOABCDEFGH"), order("sv_new", "OTOABCDEFGH", { status: "paid" })));
  await assertFails(setDoc(doc(f, "orders/OTOABCDEFG1"), order("sv_new", "OTOABCDEFG1"))); // mã sai mẫu (có số 1)
  await assertSucceeds(setDoc(doc(f, "orders/OTOABCDEFGH"), order("sv_new", "OTOABCDEFGH")));
  await assertFails(setDoc(doc(db("sv_pend"), "orders/OTOHJKMNPQR"), order("sv_pend", "OTOHJKMNPQR", { studentCode: "P1", fullName: "D" })));
  await assertFails(updateDoc(doc(f, "orders/OTOABCDEFGH"), { status: "paid" }));
  await assertFails(getDoc(doc(db("sv_ok"), "orders/OTOABCDEFGH")));
});
test("giảng viên xác nhận tiền: kích hoạt đúng 1 lần, phải ghi lý do", async () => {
  const g = db("gv");
  const until = ts(Date.now() + 365 * DAY);
  const pay = { status: "paid", closedAt: serverTimestamp(), amountReceived: 30000, txRef: "FT123", reason: "Đã nhận đủ", decidedBy: "gv", newExpiresAt: until };
  // Thiếu cập nhật hạn hồ sơ trong cùng lô -> bị chặn
  await assertFails(updateDoc(doc(g, "orders/OTOABCDEFGH"), pay));
  // Thiếu tiền -> bị chặn
  let b = writeBatch(g);
  b.update(doc(g, "orders/OTOABCDEFGH"), { ...pay, amountReceived: 10000 });
  b.update(doc(g, "profiles/sv_new"), { expiresAt: until });
  await assertFails(b.commit());
  b = writeBatch(g);
  b.update(doc(g, "orders/OTOABCDEFGH"), pay);
  b.update(doc(g, "profiles/sv_new"), { expiresAt: until });
  await assertSucceeds(b.commit());
  // Lần 2 trên cùng đơn -> bị chặn
  b = writeBatch(g);
  b.update(doc(g, "orders/OTOABCDEFGH"), { ...pay, txRef: "FT999" });
  b.update(doc(g, "profiles/sv_new"), { expiresAt: ts(Date.now() + 730 * DAY) });
  await assertFails(b.commit());
});
test("từ chối hồ sơ phải có lý do; nhật ký không sửa/xoá được", async () => {
  const g = db("gv");
  await assertFails(updateDoc(doc(g, "profiles/sv_pend"), { status: "rejected" }));
  await assertSucceeds(updateDoc(doc(g, "profiles/sv_pend"), { status: "rejected", reviewNote: "Sai mã lớp", reviewedAt: serverTimestamp() }));
  const a = { actor: "gv", action: "reject", entity: "profile", entityId: "sv_pend", summary: "Từ chối", reason: "Sai mã lớp", at: serverTimestamp() };
  await assertSucceeds(setDoc(doc(g, "audit/a1"), a));
  await assertFails(updateDoc(doc(g, "audit/a1"), { summary: "sửa" }));
  await assertFails(deleteDoc(doc(g, "audit/a1")));
  await assertFails(setDoc(doc(g, "audit/a2"), { ...a, actor: "nguoi-khac" }));
  await assertFails(setDoc(doc(db("sv_ok"), "audit/a3"), { ...a, actor: "sv_ok" }));
});
test("sinh viên không sửa cấu hình / nội dung", async () => {
  await assertFails(setDoc(doc(db("sv_ok"), "settings/public"), { price: 1 }, { merge: true }));
  await assertFails(setDoc(doc(db("sv_ok"), "courses/c9"), { title: "x", slug: "x1", description: "", order: 1, published: true, lessonCount: 0 }));
  await assertFails(setDoc(doc(db("sv_ok"), "admins/sv_ok"), { email: "x" }));
  await assertFails(getDoc(doc(db("sv_ok"), "admins/gv")));         // không dò được ai là giảng viên
  await assertSucceeds(getDoc(doc(db("sv_ok"), "admins/sv_ok")));   // tự kiểm tra mình (không phải GV)
});
test("nhiều giảng viên: giảng viên thứ 2 cũng có quyền quản trị", async () => {
  await assertSucceeds(getDocs(collection(db("gv2"), "profiles")));
  await assertFails(getDocs(collection(db("gv3"), "profiles")));
});
