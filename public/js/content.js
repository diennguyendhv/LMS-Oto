// Đọc nội dung học (chỉ phần đã công bố) + tiến độ của sinh viên. Có bộ nhớ đệm trong phiên.
import { F, c, d, rows, auth } from "./fb.js";

const byOrder = (a, b) => (a.order || 0) - (b.order || 0) || String(a.title).localeCompare(String(b.title), "vi");
const cache = new Map();
const once = (k, f) => { if (!cache.has(k)) cache.set(k, f().catch(e => { cache.delete(k); throw e; })); return cache.get(k); };
export const clearContentCache = () => cache.clear();

export const loadCourses = () => once("courses", async () =>
  rows(await F.getDocs(F.query(c("courses"), F.where("published", "==", true)))).sort(byOrder));

export const loadCourse = id => once("course:" + id, async () => {
  const cs = await F.getDoc(d("courses", id));
  if (!cs.exists() || !cs.data().published) return null;
  const [chs, ls] = await Promise.all([
    F.getDocs(F.query(c("courses", id, "chapters"), F.where("published", "==", true))),
    F.getDocs(F.query(c("lessons"), F.where("courseId", "==", id), F.where("published", "==", true))),
  ]);
  const chapters = rows(chs).sort(byOrder);
  const lessons = rows(ls).sort(byOrder);
  const chIds = new Set(chapters.map(x => x.id));
  chapters.forEach(ch => (ch.lessons = lessons.filter(l => l.chapterId === ch.id)));
  // Thứ tự đọc của cả học phần (để có nút Bài trước/Bài sau)
  const flat = chapters.flatMap(ch => ch.lessons.map(l => ({ ...l, chapterTitle: ch.title })));
  return { id, ...cs.data(), chapters, lessons: flat.filter(l => chIds.has(l.chapterId)) };
});

export const loadAllLessons = () => once("lessons", async () =>
  rows(await F.getDocs(F.query(c("lessons"), F.where("published", "==", true)))));

export async function loadProgress() {
  const s = await F.getDocs(c("progress", auth.currentUser.uid, "items"));
  return new Map(s.docs.map(x => [x.id, x.data()]));
}
export function setProgress(lesson, done) {
  return F.setDoc(d("progress", auth.currentUser.uid, "items", lesson.id), {
    done, courseId: lesson.courseId, title: lesson.title, updatedAt: F.serverTimestamp(),
  });
}
// Bài mở gần nhất (lưu trên máy)
export const lastLesson = {
  get: () => { try { return JSON.parse(localStorage.getItem("lms_last_" + auth.currentUser.uid)); } catch { return null; } },
  set: l => localStorage.setItem("lms_last_" + auth.currentUser.uid, JSON.stringify({ id: l.id, title: l.title, courseId: l.courseId })),
};
