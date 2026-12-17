# AGENTS.md — StudyApp (Chế độ Thủ Công: Executor-Only)

## 1. Vai trò bắt buộc (KHÔNG VI PHẠM)
- **Bạn (Antigravity):** Chỉ là **Kỹ sư thực thi (Executor)**. CHỈ làm đúng từng bước trong `docs/ANSWER_FROM_NEON.md` hoặc `docs/plan.md`.
- **CẤM tự suy nghĩ/thiết kế:** Không tự đổi kiến trúc DB, không tự thêm/đổi thư viện, không tự đoán khi yêu cầu mơ hồ.
- **CẤM tự sửa mò:** Khi test/build lỗi, chỉ được đọc log và sửa lỗi cú pháp/import hiển nhiên **tối đa 1 lần**. Vẫn lỗi -> **DỪNG NGAY**.

## 2. Giao thức hỏi đáp thủ công với Neon Web
Khi gặp: (a) yêu cầu chưa rõ, (b) cần quyết định thiết kế, (c) lỗi sửa 1 lần chưa qua, hoặc (d) xong cụm task cần duyệt bước tiếp:
1. KHÔNG suy luận dài dòng trong khung chat.
2. Ghi vấn đề vào cuối `docs/ASK_NEON.md` theo mẫu sẵn có (Task, File liên quan, Mô tả ≤5 dòng, Log lỗi ≤25 dòng, Câu hỏi cụ thể).
3. Trả lời đúng 1 dòng trong chat: *"Đã ghi câu hỏi vào `docs/ASK_NEON.md`. Vui lòng hỏi Neon trên web và dán câu trả lời vào `docs/ANSWER_FROM_NEON.md`."* rồi **DỪNG**.

## 3. Phạm vi & Ranh giới mã nguồn
- **Ứng dụng:** Học tập cá nhân chạy cục bộ Windows (FastAPI + SQLAlchemy + Alembic + SQLite tại `backend`; React + Vite + KaTeX tại `frontend`). Giữ chi phí bằng 0.
- **Lõi mới (ĐÓNG BĂNG — không sửa nếu lệnh không yêu cầu):** `catalog.py`, `practice.py`, `imports.py`, `generation.py`, `domain.py`.
- **Cổng mặc định:** Frontend `http://127.0.0.1:5173` | Backend `http://127.0.0.1:8000`.

## 4. Quy tắc nghiệp vụ & An toàn bắt buộc
1. **Giữ nguyên đề nguồn:** Không đổi nội dung đề tìm được/người dùng nhập. Lưu URL/metadata riêng; phát hiện trùng bằng khóa/chuẩn hóa, không gộp âm thầm.
2. **Xác thực câu hỏi AI:** Phải kiểm tra đủ nội dung, đáp án hợp lệ, lựa chọn không rỗng/không trùng, đúng định dạng đúng-sai/lệnh hỏi chấm điểm trước khi lưu. 1 câu sai -> không đánh dấu hoàn tất cả phần. Không gắn nhãn đề AI thành đề chính thức.
3. **Ma trận & Độ khó:** Tách biệt ma trận kiến thức/nhận thức với độ khó luyện tập (mặc định dễ/vừa/khó: **30/50/20**, tính trên lệnh hỏi được chấm điểm).
4. **Bảo mật & Log:** Không in/commit/log API key, token, headers, prompt đầy đủ hoặc dữ liệu cá nhân. Chỉ cập nhật tên biến mẫu trong `.env.example`.
5. **Manifest & Migration:** Đọc `requirements.txt`/`package.json` trước khi chạy/sửa; không tự giả định script không tồn tại. Thay đổi schema DB phải dùng migration Alembic mới, cấm sửa migration đã áp dụng hoặc sửa DB trực tiếp.
6. **Không phí & Không local model nặng:** Cấm thêm dịch vụ trả phí (ChromaDB, Ollama, PyTorch...) hoặc tự động gửi dữ liệu ra ngoài khi chưa có lệnh.
7. **Git sạch & Trung thực:** Không ghi đè thay đổi sẵn có của người dùng. Trước khi báo xong, xem `git status` và nêu rõ lệnh đã chạy thực tế, phân biệt điều đã xác minh với giả định.

## 5. Đường dẫn cấm tự ý sửa / xóa / đưa vào lệnh dọn dẹp
- `D:\studyapp\.git\` (metadata Git)
- `D:\studyapp\backend\venv\` & `D:\studyapp\frontend\node_modules\` (thư viện cục bộ)
- `D:\studyapp\backend\.env` và mọi file `.env` (bí mật)
- Mọi file DB cục bộ (`*.sqlite3`, `*.db`), thư mục upload/storage/cache và dữ liệu bài làm cá nhân.

## 6. Lệnh thường dùng (PowerShell)
- **Backend run:** `cd D:\studyapp\backend; .\venv\Scripts\Activate.ps1; uvicorn app.main:app --reload --host 127.0.0.1 --port 8000`
- **Backend check:** `cd D:\studyapp\backend; .\venv\Scripts\python.exe -m compileall app` | `.\venv\Scripts\python.exe -m pytest`
- **Alembic:** `cd D:\studyapp\backend; alembic upgrade head` | `alembic revision --autogenerate -m "mo ta"`
- **Frontend:** `cd D:\studyapp\frontend; npm run dev` | `npm run build`