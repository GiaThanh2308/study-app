# Quy trình làm việc Thủ Công (0% quota suy nghĩ trên Antigravity)

Mô hình: **Neon Web (Chỉ suy nghĩ, miễn phí trong gói Pro)** $\leftrightarrow$ **Bạn (Chuyển tiếp file)** $\leftrightarrow$ **Antigravity Hydrogen (Chỉ gõ code & chạy test)**

## 1. Khi bắt đầu 1 Task mới
Mở **Antigravity** (chọn model **`Gemini 4 Hydrogen`** — rẻ nhất), gửi đúng 1 câu:
> *"Đọc `AGENTS.md` và `docs/ANSWER_FROM_NEON.md`. Thực hiện đúng các bước được giao, chạy lệnh Verify, không tự suy nghĩ thêm. Nếu vướng thì ghi vào `docs/ASK_NEON.md` rồi dừng."*

## 2. Khi Antigravity bị kẹt (hoặc báo đã ghi `docs/ASK_NEON.md`)
1. Mở file **`docs/ASK_NEON.md`**, copy khối câu hỏi mới nhất.
2. Mở **Gemini 4 Neon trên web** (`gemini.google.com`), dán câu hỏi vào (có thể kèm đoạn code hoặc file liên quan nếu Neon cần xem).
3. Yêu cầu Neon: *"Trả lời thật ngắn gọn theo dạng step-by-step từng file cần sửa và lệnh test để tôi đưa thẳng cho thợ code làm theo máy móc."*

## 3. Khi có câu trả lời từ Neon Web
1. Xóa nội dung cũ trong **`docs/ANSWER_FROM_NEON.md`**, dán câu trả lời mới của Neon vào rồi bấm Lưu (`Ctrl + S`).
2. Quay lại Antigravity, gõ **`/clear`** (cắt bỏ ngữ cảnh cũ cho nhẹ token) và gửi lại câu lệnh ở **Bước 1**.

## 4. Khóa mốc an toàn sau mỗi cụm Task xanh
```powershell
git add .
git commit -m "feat: done task X"
```