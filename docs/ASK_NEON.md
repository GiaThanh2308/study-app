# Hộp thư hỏi Neon Web (`ASK_NEON.md`)

> **Hướng dẫn cho bạn:** Copy toàn bộ khối `[CÂU HỎI MỚI]` bên dưới dán sang **Gemini 4 Neon trên web** (`gemini.google.com`). Khi Neon trả lời, dán vào file `docs/ANSWER_FROM_NEON.md` rồi bảo Antigravity làm tiếp.

---

## [MẪU CÂU HỎI — Antigravity phải ghi đúng định dạng này]

### Ngày/Task: `[Ví dụ: Task 3.1 - Tách legacy khỏi main.py]`
- **Trạng thái:** `[BỊ KẸT / CẦN THIẾT KẾ / CẦN DUYỆT BƯỚC TIẾP]`
- **File liên quan:** `[Liệt kê tối đa 2-3 đường dẫn file]`
- **Mô tả ngắn gọn vấn đề (tối đa 5 dòng):**
  `[Ghi thẳng vấn đề, không lan man]`
- **Log lỗi / Đoạn code vướng (nếu có, cắt ngắn dưới 25 dòng):**
  ```text
  [Dán lỗi chính ở đây]
  ```
- **Câu hỏi cụ thể cho Neon:**
  1. ...
  2. ...

---

## [CÂU HỎI MỚI]

### Ngày/Task: `2026-12-17 / Bước 1 - Kiểm tra phụ thuộc trước khi cô lập module legacy`
- **Trạng thái:** `BỊ KẸT`
- **File liên quan:** `frontend/src/App.jsx`, `frontend/src/pages/Chat.jsx`, `frontend/src/pages/Subjects.jsx`
- **Mô tả ngắn gọn vấn đề (tối đa 5 dòng):**
  Khi chạy Bước 1 trong `docs/ANSWER_FROM_NEON.md`, lệnh kiểm tra 1 (`backend`) trả về rỗng, nhưng lệnh kiểm tra 2 (`frontend/src`) phát hiện 13 dòng khớp tới các route/endpoint legacy (`/subjects`, `/chapters`, `/lessons`, `/tree`, `/upload/...`, `/chat/...`). Theo điều kiện dừng, đã dừng ngay trước Bước 2–4 và không tự sửa code.
- **Log lỗi / Đoạn code vướng (nếu có, cắt ngắn dưới 25 dòng):**
  ```text
  frontend\src\App.jsx:22:            <Route path="/subjects" element={<Placeholder title="Môn học" message="Quản lý curriculum sẽ được chuyển sang schema mới trong Bước 10." />} />
  frontend\src\pages\Chat.jsx:19:    api.get("/chat/history").then((res) => setMessages(res.data));
  frontend\src\pages\Chat.jsx:20:    api.get("/chat/status").then((res) => setGeminiConfigured(res.data.gemini_configured)).catch(() => setGeminiConfigured(false));
  frontend\src\pages\Chat.jsx:21:    api.get("/subjects").then((res) => {
  frontend\src\pages\Chat.jsx:42:      const response = await fetch(`${API_BASE}/chat/send`, {
  frontend\src\pages\Chat.jsx:96:      const res = await api.post("/chat/import-exam-image", formData);
  frontend\src\pages\Chat.jsx:175:                await api.delete("/chat/history");
  frontend\src\pages\Subjects.jsx:12:    const res = await api.get("/tree");
  frontend\src\pages\Subjects.jsx:22:    await api.post("/subjects", { name: newSubject });
  frontend\src\pages\Subjects.jsx:30:    await api.post("/chapters", { subject_id: subjectId, name });
  frontend\src\pages\Subjects.jsx:38:    await api.post("/lessons", { chapter_id: chapterId, title });
  frontend\src\pages\Subjects.jsx:48:      await api.post("/upload/video", formData);
  frontend\src\pages\Subjects.jsx:51:      await api.post("/upload/document", formData);
  ```
- **Câu hỏi cụ thể cho Neon:**
  1. Các tham chiếu ở `frontend/src/App.jsx`, `frontend/src/pages/Chat.jsx`, và `frontend/src/pages/Subjects.jsx` xử lý thế nào (xóa/cô lập file frontend hay giữ tạm với route placeholder) trước khi tiếp tục cô lập 15 file backend legacy?
  2. Có cần cập nhật lại biểu thức kiểm tra ở Bước 1 hoặc bổ sung bước dọn frontend trước khi chạy Bước 2–4 không?
