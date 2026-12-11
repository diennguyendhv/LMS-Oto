// Kết nối Firebase (Auth, Firestore) — đủ cho gói Spark miễn phí. Mọi module khác dùng các hàm xuất ra ở đây.
import { FB, EMULATOR, EMU } from "./config.js";

const V = "https://www.gstatic.com/firebasejs/10.12.2/";
const { initializeApp } = await import(V + "firebase-app.js");
export const A = await import(V + "firebase-auth.js");
export const F = await import(V + "firebase-firestore.js");

const app = initializeApp(FB);
export const auth = A.getAuth(app);
export const db = F.getFirestore(app);
auth.languageCode = "vi";

if (EMULATOR) {
  A.connectAuthEmulator(auth, EMU.auth, { disableWarnings: true });
  F.connectFirestoreEmulator(db, ...EMU.firestore);
}

// Viết tắt hay dùng
export const d = (...p) => F.doc(db, ...p);
export const c = (...p) => F.collection(db, ...p);
export const now = () => F.serverTimestamp();
export const ms = v => (v?.toMillis ? v.toMillis() : v ?? null);
export const rows = snap => snap.docs.map(x => ({ id: x.id, ...x.data() }));

// Ghi nhật ký thao tác của giảng viên (thêm vào cùng lô ghi nếu có)
export function audit(batch, action, entity, entityId, summary, reason = "") {
  const ref = F.doc(F.collection(db, "audit"));
  const data = { actor: auth.currentUser.uid, action, entity, entityId, summary: String(summary).slice(0, 500), reason: String(reason).slice(0, 500), at: now() };
  return batch ? batch.set(ref, data) : F.setDoc(ref, data);
}
