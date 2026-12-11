// Tệp bài học lưu trong Firestore dạng mảnh (lessons/{id}/chunks/{ver}-{n}) — chạy được trên gói Spark miễn phí.
// Quyền đọc do firestore.rules kiểm soát như bài học. Bản đã tải được giữ trong IndexedDB của máy
// để mở lại không tốn lượt đọc/băng thông; xoá khi đăng xuất.
import { F, d, db } from "../fb.js";
import { APP } from "../config.js";

const ALNUM = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789";
const newVer = () => [...crypto.getRandomValues(new Uint8Array(12))].map(x => ALNUM[x % ALNUM.length]).join("");

// ---------- Bộ nhớ đệm trên máy (IndexedDB)
const DBNAME = "lms-files";
function idb() {
  return new Promise((ok, no) => {
    const r = indexedDB.open(DBNAME, 1);
    r.onupgradeneeded = () => r.result.createObjectStore("f");
    r.onsuccess = () => ok(r.result);
    r.onerror = () => no(r.error);
  });
}
async function cacheOp(mode, fn) {
  try {
    const db = await idb();
    return await new Promise((ok, no) => {
      const tx = db.transaction("f", mode), req = fn(tx.objectStore("f"));
      tx.oncomplete = () => { db.close(); ok(req?.result); };
      tx.onerror = () => { db.close(); no(tx.error); };
    });
  } catch { return undefined; } // trình duyệt chặn IndexedDB (ẩn danh...) -> bỏ qua bộ nhớ đệm
}
export const clearFileCache = () => new Promise(ok => { const r = indexedDB.deleteDatabase(DBNAME); r.onsuccess = r.onerror = r.onblocked = () => ok(); });

// ---------- Tải xuống (sinh viên / giảng viên)
export async function readLessonFile(lessonId, file) {
  const key = `${lessonId}:${file.ver}`;
  const hit = await cacheOp("readonly", s => s.get(key));
  if (hit) return new Uint8Array(hit);
  const parts = await Promise.all(Array.from({ length: file.chunks }, async (_, i) => {
    const s = await F.getDoc(d("lessons", lessonId, "chunks", `${file.ver}-${i}`));
    if (!s.exists()) throw Object.assign(new Error("Tệp bị thiếu phần, hãy báo giảng viên tải lại"), { code: "file/missing" });
    return s.data().data.toUint8Array();
  }));
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0; for (const p of parts) { out.set(p, at); at += p.length; }
  // Xoá bản cũ của cùng bài rồi lưu bản mới
  await cacheOp("readwrite", s => {
    const r = s.openCursor();
    r.onsuccess = () => { const c = r.result; if (!c) return; if (String(c.key).startsWith(lessonId + ":") && c.key !== key) c.delete(); c.continue(); };
    s.put(out.buffer, key);
    return r;
  });
  return out;
}

// ---------- Tải lên (giảng viên). Trả về thông tin tệp để ghi vào bài học.
export async function uploadLessonFile(lessonId, file, onProgress = () => {}) {
  const bytes = new Uint8Array(await file.arrayBuffer());
  const size = APP.chunkBytes, n = Math.ceil(bytes.length / size), ver = newVer();
  for (let i = 0; i < n; i++) {
    await F.setDoc(d("lessons", lessonId, "chunks", `${ver}-${i}`), { data: F.Bytes.fromUint8Array(bytes.subarray(i * size, (i + 1) * size)) });
    onProgress(Math.round(((i + 1) / n) * 100));
  }
  return { ver, name: file.name.slice(0, 200), size: bytes.length, type: file.type, chunks: n };
}

// Xoá các mảnh của phiên bản tệp cũ (sau khi đã thay tệp)
export async function deleteLessonFile(lessonId, file) {
  if (!file?.ver) return;
  const b = F.writeBatch(db);
  for (let i = 0; i < file.chunks; i++) b.delete(d("lessons", lessonId, "chunks", `${file.ver}-${i}`));
  await b.commit();
}
