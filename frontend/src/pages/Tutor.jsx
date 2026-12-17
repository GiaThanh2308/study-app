import { useEffect, useRef, useState } from "react";
import api from "../api";
import MathView from "../components/MathView";

export default function Tutor() {
  const [subjects, setSubjects] = useState([]);
  const [subjectId, setSubjectId] = useState("");
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [configured, setConfigured] = useState(false);
  const [loading, setLoading] = useState(false);
  const bottomRef = useRef(null);

  useEffect(() => {
    api.get("/catalog/subjects").then((res) => setSubjects(res.data)).catch(() => setSubjects([]));
    api.get("/tutor/status").then((res) => setConfigured(res.data.gemini_configured)).catch(() => setConfigured(false));
  }, []);

  useEffect(() => bottomRef.current?.scrollIntoView({ behavior: "smooth" }), [messages]);

  const send = async (event) => {
    event?.preventDefault();
    const question = input.trim();
    if (!question || loading) return;

    const history = messages.slice(-10).map(({ role, content }) => ({ role, content }));
    setInput("");
    setMessages((current) => [...current, { role: "user", content: question }, { role: "assistant", content: "" }]);
    setLoading(true);

    try {
      const base = import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:8000/api";
      const response = await fetch(`${base}/tutor/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: question, subject_id: subjectId ? Number(subjectId) : null, history }),
      });
      if (!response.ok) {
        const body = await response.json().catch(() => ({}));
        throw new Error(body.detail || `Yêu cầu thất bại (${response.status}).`);
      }
      if (!response.body) throw new Error("Trình duyệt không nhận được câu trả lời từ máy chủ.");

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let answer = "";
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        answer += decoder.decode(value, { stream: true });
        setMessages((current) => {
          const next = [...current];
          next[next.length - 1] = { role: "assistant", content: answer };
          return next;
        });
      }
      const tail = decoder.decode();
      if (tail) {
        answer += tail;
        setMessages((current) => {
          const next = [...current];
          next[next.length - 1] = { role: "assistant", content: answer };
          return next;
        });
      }
    } catch (error) {
      setMessages((current) => {
        const next = [...current];
        next[next.length - 1] = { role: "assistant", content: `⚠️ ${error.message}` };
        return next;
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <main style={styles.page}>
      <header style={styles.header}>
        <div>
          <h1 style={styles.title}>Tutor AI ôn thi</h1>
          <p style={styles.subtitle}>Dùng chương trình, đề đã lưu và sổ lỗi sai trong database mới.</p>
        </div>
        <label style={styles.subjectLabel}>
          Môn học
          <select value={subjectId} onChange={(event) => setSubjectId(event.target.value)} style={styles.select}>
            <option value="">Tự nhận diện / tất cả môn</option>
            {subjects.map((subject) => <option key={subject.id} value={subject.id}>{subject.icon || "📘"} {subject.name}</option>)}
          </select>
        </label>
      </header>

      {!configured && <div style={styles.warning}>Gemini chưa được cấu hình. Thêm GEMINI_API_KEY vào backend/.env để dùng Tutor AI.</div>}

      <section style={styles.transcript} aria-live="polite">
        {messages.length === 0 ? (
          <div style={styles.empty}>
            <div style={{ fontSize: 38 }}>📚</div>
            <strong>Hỏi về bài học, một đề đã lưu hoặc câu bạn từng làm sai.</strong>
            <p>Chọn môn để giới hạn dữ liệu Tutor sử dụng. Đáp án chưa xác minh sẽ không được coi là đáp án chuẩn.</p>
          </div>
        ) : messages.map((message, index) => (
          <article key={`${index}-${message.role}`} style={message.role === "user" ? styles.userMessage : styles.assistantMessage}>
            <b>{message.role === "user" ? "Bạn" : "Tutor AI"}</b>
            <div style={{ whiteSpace: "pre-wrap", marginTop: 5 }}>
              <MathView text={message.content || (loading && index === messages.length - 1 ? "Đang suy nghĩ…" : "")} />
            </div>
          </article>
        ))}
        <div ref={bottomRef} />
      </section>

      <form onSubmit={send} style={styles.form}>
        <textarea
          value={input}
          onChange={(event) => setInput(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.shiftKey) {
              event.preventDefault();
              send(event);
            }
          }}
          placeholder="Ví dụ: Vì sao câu này em làm sai? Giải thích định luật bảo toàn cơ năng."
          rows={2}
          maxLength={2000}
          disabled={loading}
          style={styles.input}
        />
        <button type="submit" disabled={loading || !input.trim()} style={styles.button}>
          {loading ? "Đang trả lời…" : "Gửi"}
        </button>
      </form>
      <div style={styles.hint}>Enter để gửi · Shift+Enter để xuống dòng · Tối đa 2.000 ký tự mỗi lượt</div>
    </main>
  );
}

const styles = {
  page: { minHeight: "100vh", boxSizing: "border-box", padding: 24, display: "flex", flexDirection: "column", gap: 12, color: "#1a202c" },
  header: { display: "flex", justifyContent: "space-between", alignItems: "center", gap: 20, flexWrap: "wrap" },
  title: { margin: 0, fontSize: 28 },
  subtitle: { margin: "5px 0 0", color: "#64748b" },
  subjectLabel: { display: "grid", gap: 5, fontSize: 13, color: "#475569" },
  select: { minWidth: 220, padding: "9px 12px", borderRadius: 7, border: "1px solid #cbd5e1", background: "white", color: "#1e293b" },
  warning: { padding: 10, border: "1px solid #f6ad55", borderRadius: 7, color: "#9a3412", background: "#fff7ed" },
  transcript: { flex: 1, minHeight: 300, maxHeight: "calc(100vh - 235px)", overflowY: "auto", display: "flex", flexDirection: "column", gap: 12, padding: 16, border: "1px solid #e2e8f0", borderRadius: 10, background: "#f8fafc" },
  empty: { margin: "auto", maxWidth: 560, textAlign: "center", color: "#64748b", lineHeight: 1.6 },
  userMessage: { alignSelf: "flex-end", maxWidth: "82%", padding: "10px 14px", borderRadius: 10, background: "#dbeafe", lineHeight: 1.55 },
  assistantMessage: { alignSelf: "flex-start", maxWidth: "92%", padding: "12px 15px", border: "1px solid #e2e8f0", borderRadius: 10, background: "white", lineHeight: 1.6 },
  form: { display: "flex", alignItems: "stretch", gap: 8 },
  input: { flex: 1, resize: "vertical", minHeight: 44, padding: 12, border: "1px solid #cbd5e1", borderRadius: 8, font: "inherit" },
  button: { alignSelf: "flex-end", minWidth: 90, padding: "12px 18px", border: 0, borderRadius: 8, background: "#2563eb", color: "white", fontWeight: 700, cursor: "pointer" },
  hint: { fontSize: 12, color: "#64748b", marginTop: -8 },
};
