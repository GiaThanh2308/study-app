# Lệnh thực thi từ Neon Web (`ANSWER_FROM_NEON.md`)

> **Hướng dẫn cho Antigravity:** Đây là mệnh lệnh trực tiếp từ Kiến trúc sư (Gemini 4 Neon). Đọc kỹ và **THỰC HIỆN CHÍNH XÁC TỪNG BƯỚC** dưới đây. Không tự suy diễn thêm. Sau khi làm xong và chạy lệnh Verify thành công, báo cáo ngắn gọn trong 5 dòng rồi dừng.

---

## [DÁN CÂU TRẢ LỜI / KẾ HOẠCH CỦA NEON VÀO NGAY BÊN DƯỚI DÒNG NÀY]

# Chỉ dẫn thực thi: Bước 2 — Tầng DB & Migration `0006_video_tutor` (Video + FTS5 + Tutor Chat)

**Chế độ:** Executor-Only. Chỉ thực hiện đúng các bước bên dưới, không viết API/UI, không tự thiết kế thêm.
**Cấm chạm vào:** `.git/`, `backend/venv/`, `frontend/`, mọi file `.env`, `backend/studyapp.db`, các migration `0001`–`0005`.
**Quy tắc dừng:** Nếu gặp bất kỳ lỗi nào về SQLite FTS5, revision mismatch, khác biệt schema/file so với chỉ dẫn, hoặc lệnh kiểm chứng thất bại → ghi nguyên văn lỗi vào `docs/ASK_NEON.md` rồi **DỪNG NGAY**, không tự sửa ngoài chỉ dẫn.

---

## Bước 0: Kiểm tra tiền điều kiện & Backup DB thật (BẮT BUỘC làm trước khi sửa file)

Chạy từ thư mục gốc dự án (`D:\studyapp`):

```powershell
Push-Location backend

# 1. Kiểm tra SQLite hỗ trợ FTS5
.\venv\Scripts\python.exe -c "import sqlite3; c=sqlite3.connect(':memory:'); c.execute('CREATE VIRTUAL TABLE t USING fts5(x)'); print('FTS5_OK', sqlite3.sqlite_version)"

# 2. Kiểm tra Alembic đang ở đúng HEAD 0005_generation_workflow và chưa có 0006_*
.\venv\Scripts\python.exe -m alembic heads
if (Test-Path data\studyapp.sqlite3) { .\venv\Scripts\python.exe -m alembic current }
Get-ChildItem migrations\versions\0006_* -ErrorAction SilentlyContinue

# 3. Backup DB thật TRƯỚC khi nâng HEAD_REVISION trong db_admin.py
if (Test-Path data\studyapp.sqlite3) { .\venv\Scripts\python.exe -m app.db_admin backup }

Pop-Location
```

**Điều kiện dừng:**

- Nếu lệnh (1) không in `FTS5_OK`, hoặc lệnh (2) không cho thấy `0005_generation_workflow` (hoặc đã có sẵn file `0006_*`), hoặc lệnh (3) báo lỗi → ghi output vào `docs/ASK_NEON.md` rồi **DỪNG NGAY**.

---

## Bước 1: Thêm 3 model vào `backend/app/models/domain.py`

Thêm đoạn code sau vào **cuối file** `backend/app/models/domain.py` (không sửa các bảng hiện có):

```python
class Lecture(DomainBase):
    __tablename__ = "lectures"
    __table_args__ = (
        UniqueConstraint("platform", "external_id", name="uq_lectures_platform_external_id"),
        Index("ix_lectures_subject_topic", "subject_id", "topic_id"),
        Index("ix_lectures_transcript_status", "transcript_status"),
    )

    id = Column(Integer, primary_key=True)
    platform = Column(String(24), nullable=False)  # youtube | tiktok | facebook | drive | local
    external_id = Column(String(160), nullable=True)
    source_url = Column(Text, nullable=True)
    drive_file_id = Column(String(160), nullable=True)
    title = Column(String(300), nullable=False)
    teacher_name = Column(String(160), nullable=True)
    subject_id = Column(Integer, ForeignKey("subjects.id", ondelete="SET NULL"), nullable=True)
    topic_id = Column(Integer, ForeignKey("topics.id", ondelete="SET NULL"), nullable=True)
    duration_sec = Column(Integer, nullable=True)
    transcript_status = Column(
        String(24),
        nullable=False,
        default="discovered",
        server_default="discovered",
    )  # discovered | downloaded | transcribed | indexed | failed
    metadata_json = Column(JSON, nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now(), nullable=False)

    subject = relationship("Subject")
    topic = relationship("Topic")
    segments = relationship(
        "LectureSegment",
        back_populates="lecture",
        cascade="all, delete-orphan",
        order_by="LectureSegment.segment_index",
    )


class LectureSegment(DomainBase):
    __tablename__ = "lecture_segments"
    __table_args__ = (
        UniqueConstraint("lecture_id", "segment_index", name="uq_lecture_segments_lecture_index"),
        Index("ix_lecture_segments_lecture_start", "lecture_id", "start_sec"),
    )

    id = Column(Integer, primary_key=True)
    lecture_id = Column(Integer, ForeignKey("lectures.id", ondelete="CASCADE"), nullable=False)
    segment_index = Column(Integer, nullable=False)
    start_sec = Column(Float, nullable=False)
    end_sec = Column(Float, nullable=False)
    text = Column(Text, nullable=False)
    embedding_model = Column(String(80), nullable=True)  # vd: gemini-embedding-001
    embedding_json = Column(JSON, nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)

    lecture = relationship("Lecture", back_populates="segments")


class ChatMessage(DomainBase):
    __tablename__ = "chat_messages"
    __table_args__ = (Index("ix_chat_messages_created_at", "created_at"),)

    id = Column(Integer, primary_key=True)
    role = Column(String(24), nullable=False)  # user | assistant
    content = Column(Text, nullable=False)
    attachments_json = Column(JSON, nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
```

---

## Bước 2: Chặn `alembic --autogenerate` nhận nhầm bảng ảo FTS5 trong `backend/migrations/env.py`

Mở `backend/migrations/env.py`:

1. Thêm hàm `include_object` ngay sau dòng `target_metadata = DomainBase.metadata`:

```python
def include_object(object, name, type_, reflected, compare_to):
    if type_ == "table" and name and (
        name == "lecture_segments_fts" or name.startswith("lecture_segments_fts_")
    ):
        return False
    return True
```

2. Truyền thêm tham số `include_object=include_object,` vào **cả hai** lệnh `context.configure(...)` trong `run_migrations_offline()` và `run_migrations_online()`.

_(Nếu cấu trúc `backend/migrations/env.py` không có đủ hai hàm trên, ghi nội dung file vào `docs/ASK_NEON.md` rồi dừng.)_

---

## Bước 3: Tạo file migration `backend/migrations/versions/0006_video_tutor.py`

Tạo mới file `backend/migrations/versions/0006_video_tutor.py` với nội dung chính xác sau:

```python
"""Add lectures, lecture_segments (with FTS5), and chat_messages tables."""

from alembic import op
import sqlalchemy as sa


revision = "0006_video_tutor"
down_revision = "0005_generation_workflow"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "lectures",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("platform", sa.String(length=24), nullable=False),
        sa.Column("external_id", sa.String(length=160), nullable=True),
        sa.Column("source_url", sa.Text(), nullable=True),
        sa.Column("drive_file_id", sa.String(length=160), nullable=True),
        sa.Column("title", sa.String(length=300), nullable=False),
        sa.Column("teacher_name", sa.String(length=160), nullable=True),
        sa.Column("subject_id", sa.Integer(), sa.ForeignKey("subjects.id", ondelete="SET NULL"), nullable=True),
        sa.Column("topic_id", sa.Integer(), sa.ForeignKey("topics.id", ondelete="SET NULL"), nullable=True),
        sa.Column("duration_sec", sa.Integer(), nullable=True),
        sa.Column("transcript_status", sa.String(length=24), nullable=False, server_default="discovered"),
        sa.Column("metadata_json", sa.JSON(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("CURRENT_TIMESTAMP"), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("CURRENT_TIMESTAMP"), nullable=False),
        sa.UniqueConstraint("platform", "external_id", name="uq_lectures_platform_external_id"),
    )
    op.create_index("ix_lectures_subject_topic", "lectures", ["subject_id", "topic_id"])
    op.create_index("ix_lectures_transcript_status", "lectures", ["transcript_status"])

    op.create_table(
        "lecture_segments",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("lecture_id", sa.Integer(), sa.ForeignKey("lectures.id", ondelete="CASCADE"), nullable=False),
        sa.Column("segment_index", sa.Integer(), nullable=False),
        sa.Column("start_sec", sa.Float(), nullable=False),
        sa.Column("end_sec", sa.Float(), nullable=False),
        sa.Column("text", sa.Text(), nullable=False),
        sa.Column("embedding_model", sa.String(length=80), nullable=True),
        sa.Column("embedding_json", sa.JSON(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("CURRENT_TIMESTAMP"), nullable=False),
        sa.UniqueConstraint("lecture_id", "segment_index", name="uq_lecture_segments_lecture_index"),
    )
    op.create_index("ix_lecture_segments_lecture_start", "lecture_segments", ["lecture_id", "start_sec"])

    op.create_table(
        "chat_messages",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("role", sa.String(length=24), nullable=False),
        sa.Column("content", sa.Text(), nullable=False),
        sa.Column("attachments_json", sa.JSON(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("CURRENT_TIMESTAMP"), nullable=False),
    )
    op.create_index("ix_chat_messages_created_at", "chat_messages", ["created_at"])

    op.execute(
        """
        CREATE VIRTUAL TABLE lecture_segments_fts USING fts5(
            text,
            content='lecture_segments',
            content_rowid='id',
            tokenize='unicode61'
        )
        """
    )
    op.execute(
        """
        CREATE TRIGGER lecture_segments_ai AFTER INSERT ON lecture_segments BEGIN
            INSERT INTO lecture_segments_fts(rowid, text) VALUES (new.id, new.text);
        END
        """
    )
    op.execute(
        """
        CREATE TRIGGER lecture_segments_ad AFTER DELETE ON lecture_segments BEGIN
            INSERT INTO lecture_segments_fts(lecture_segments_fts, rowid, text)
            VALUES ('delete', old.id, old.text);
        END
        """
    )
    op.execute(
        """
        CREATE TRIGGER lecture_segments_au AFTER UPDATE OF text ON lecture_segments BEGIN
            INSERT INTO lecture_segments_fts(lecture_segments_fts, rowid, text)
            VALUES ('delete', old.id, old.text);
            INSERT INTO lecture_segments_fts(rowid, text) VALUES (new.id, new.text);
        END
        """
    )


def downgrade() -> None:
    op.execute("DROP TRIGGER IF EXISTS lecture_segments_au")
    op.execute("DROP TRIGGER IF EXISTS lecture_segments_ad")
    op.execute("DROP TRIGGER IF EXISTS lecture_segments_ai")
    op.execute("DROP TABLE IF EXISTS lecture_segments_fts")

    op.drop_index("ix_chat_messages_created_at", table_name="chat_messages")
    op.drop_table("chat_messages")

    op.drop_index("ix_lecture_segments_lecture_start", table_name="lecture_segments")
    op.drop_table("lecture_segments")

    op.drop_index("ix_lectures_transcript_status", table_name="lectures")
    op.drop_index("ix_lectures_subject_topic", table_name="lectures")
    op.drop_table("lectures")
```

---

## Bước 4: Cập nhật `backend/app/db_admin.py`

Sửa khối `SUPPORTED_REVISIONS` và `HEAD_REVISION` trong `backend/app/db_admin.py` thành:

```python
SUPPORTED_REVISIONS = {
    "0001_initial",
    "0002_practice_scoring",
    "0003_unique_exam_question_links",
    "0004_ingestion_fingerprints",
    "0005_generation_workflow",
    "0006_video_tutor",
}
HEAD_REVISION = "0006_video_tutor"
```

---

## Bước 5: Kiểm chứng (Windows PowerShell)

Chạy lần lượt từ thư mục gốc dự án (`D:\studyapp`):

```powershell
Push-Location backend

# 1. Kiểm tra cú pháp toàn bộ backend/app
.\venv\Scripts\python.exe -m compileall -q app migrations\versions\0006_video_tutor.py

# 2. Test chu trình upgrade -> downgrade -1 -> upgrade + FTS5 triggers trên DB TẠM (không chạm DB thật)
$tmpDb = Join-Path $env:TEMP ("studyapp_test_0006_" + [guid]::NewGuid().ToString("N") + ".sqlite3")
try {
    if (Test-Path data\studyapp.sqlite3) {
        Copy-Item data\studyapp.sqlite3 $tmpDb -Force
    }
    $env:STUDYAPP_DB_PATH = $tmpDb

    .\venv\Scripts\python.exe -m alembic upgrade head
    .\venv\Scripts\python.exe -m alembic downgrade -1
    .\venv\Scripts\python.exe -m alembic upgrade head
    .\venv\Scripts\python.exe -m alembic current

    # Kiểm tra chèn dữ liệu giả, MATCH FTS5, trigger UPDATE và DELETE (CASCADE)
    .\venv\Scripts\python.exe -c @"
import os, sqlite3
conn = sqlite3.connect(os.environ['STUDYAPP_DB_PATH'])
conn.execute('PRAGMA foreign_keys=ON')
cur = conn.cursor()
cur.execute(
    'INSERT INTO lectures(platform, external_id, title, transcript_status) VALUES (?, ?, ?, ?)',
    ('tiktok', 'smoke_test_001', 'Bài giảng đạo hàm test', 'indexed')
)
lec_id = cur.lastrowid
cur.execute(
    'INSERT INTO lecture_segments(lecture_id, segment_index, start_sec, end_sec, text, embedding_model, embedding_json) VALUES (?, ?, ?, ?, ?, ?, ?)',
    (lec_id, 0, 12.5, 45.0, 'Ứng dụng đạo hàm để khảo sát hàm số bậc ba', 'gemini-embedding-001', '[0.1, 0.2]')
)
seg_id = cur.lastrowid
rows = cur.execute('SELECT rowid, text FROM lecture_segments_fts WHERE lecture_segments_fts MATCH ?', ('\"đạo hàm\"',)).fetchall()
assert len(rows) == 1 and rows[0][0] == seg_id, f'INSERT FTS fail: {rows}'

cur.execute('UPDATE lecture_segments SET text = ? WHERE id = ?', ('Tích phân và nguyên hàm cơ bản', seg_id))
old_rows = cur.execute('SELECT rowid FROM lecture_segments_fts WHERE lecture_segments_fts MATCH ?', ('\"đạo hàm\"',)).fetchall()
new_rows = cur.execute('SELECT rowid FROM lecture_segments_fts WHERE lecture_segments_fts MATCH ?', ('\"tích phân\"',)).fetchall()
assert len(old_rows) == 0 and len(new_rows) == 1, f'UPDATE FTS fail: old={old_rows}, new={new_rows}'

cur.execute('DELETE FROM lectures WHERE id = ?', (lec_id,))
after_del = cur.execute('SELECT rowid FROM lecture_segments_fts WHERE lecture_segments_fts MATCH ?', ('\"tích phân\"',)).fetchall()
assert len(after_del) == 0, f'DELETE FTS fail: {after_del}'
conn.commit()
conn.close()
print('FTS5_AND_TRIGGERS_OK')
"@
}
finally {
    Remove-Item Env:STUDYAPP_DB_PATH -ErrorAction SilentlyContinue
    if (Test-Path $tmpDb) { Remove-Item $tmpDb -Force }
}

# 3. Nâng cấp DB thật lên 0006_video_tutor và xác nhận
.\venv\Scripts\python.exe -m alembic upgrade head
.\venv\Scripts\python.exe -m alembic current

# 4. Kiểm tra app.main nạp bình thường & db_admin xác thực đúng HEAD mới
.\venv\Scripts\python.exe -c "from app.main import app; from app.db_admin import _validate_database, DB_PATH; print('APP_OK', len(app.routes)); print('DB_ADMIN_HEAD', _validate_database(DB_PATH, require_head=True))"

Pop-Location

# 5. Xem trạng thái Git
git status --short
```

**Tiêu chí đạt:**

- Mọi lệnh kết thúc với exit code `0`.
- Lệnh (2) in `FTS5_AND_TRIGGERS_OK` và DB tạm đã bị xóa sạch.
- Lệnh (3) in `0006_video_tutor (head)`.
- Lệnh (4) in `APP_OK ...` và `DB_ADMIN_HEAD 0006_video_tutor`.
- Báo cáo lại kết quả từng lệnh kiểm chứng và output `git status --short`.
