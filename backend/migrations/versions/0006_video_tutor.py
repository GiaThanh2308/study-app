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
