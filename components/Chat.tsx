"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { bookPath, price } from "@/lib/format";
import { send, SendError } from "@/lib/send";
import type { BookCard } from "@/lib/types";
import { Cover } from "./Cover";
import styles from "./Chat.module.css";

type Suggestion = { book: BookCard; reason: string | null };
type Reply = { outcome: "MATCHES" | "NO_MATCH" | "OFF_TOPIC" | "LIMITED" | "UNAVAILABLE"; text: string; books: Suggestion[] };
type Entry = { role: "user" | "assistant"; text: string; books?: Suggestion[]; failed?: boolean };

const MAX_LENGTH = 500;
const EXAMPLES = ["Truyện nhẹ nhàng về tuổi thơ ở quê", "Sách dễ hiểu về tâm lý, dưới 80 nghìn", "Quà cho bé 8 tuổi mê phiêu lưu"];

/** What the assistant remembers of its own answers: the words plus the books and prices it showed. */
function memory(entry: Entry) {
  const books = entry.books?.map(({ book }) => `${book.title} (${price(book.priceVnd!)})`).join("; ");
  return (books ? `${entry.text}\n${books}` : entry.text).slice(0, 2000);
}

export function Chat() {
  const dialog = useRef<HTMLDialogElement>(null);
  const log = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  const [agreed, setAgreed] = useState(false);
  const [entries, setEntries] = useState<Entry[]>([]);
  const [text, setText] = useState("");
  const [waiting, setWaiting] = useState(false);

  useEffect(() => {
    log.current?.scrollTo({ top: log.current.scrollHeight });
  }, [entries, waiting]);

  async function ask(question: string) {
    const message = question.trim();
    if (!message || waiting) return;
    const history = entries.filter((entry) => !entry.failed).slice(-6).map((entry) => ({ role: entry.role, text: memory(entry) }));
    setEntries((before) => [...before, { role: "user", text: message }]);
    setText("");
    setWaiting(true);
    try {
      const reply = await send<Reply>("POST", "/api/chat", { message, history });
      setEntries((before) => [...before, { role: "assistant", text: reply.text, books: reply.books }]);
    } catch (problem) {
      const { fields, message: reason } = problem as SendError;
      setEntries((before) => [...before, { role: "assistant", text: fields.message ?? reason, failed: true }]);
    } finally {
      setWaiting(false);
      input.current?.focus();
    }
  }

  const submit = (event: FormEvent) => {
    event.preventDefault();
    ask(text);
  };

  return (
    <>
      <button className={styles.open} onClick={() => dialog.current?.show()} aria-haspopup="dialog">
        Hỏi trợ lý tìm sách
      </button>
      <dialog
        ref={dialog}
        className={styles.panel}
        aria-labelledby="chat-title"
        onKeyDown={(event) => event.key === "Escape" && dialog.current?.close()}
      >
        <div className={styles.head}>
          <h2 id="chat-title">Trợ lý tìm sách (AI)</h2>
          <button className={styles.close} onClick={() => dialog.current?.close()} aria-label="Đóng trò chuyện">×</button>
        </div>

        {!agreed ? (
          <div className={styles.notice}>
            <p>Bạn sắp trò chuyện với AI, không phải người thật. Trợ lý chỉ giúp tìm sách đang có và có thể trả lời sai.</p>
            <p>Tin nhắn được gửi tới OpenAI (Hoa Kỳ) để tạo câu trả lời. Bạn đừng nhập họ tên, số điện thoại hay thông tin riêng tư.</p>
            <p><Link href="/quyen-rieng-tu" onClick={() => dialog.current?.close()}>Đọc thêm về quyền riêng tư</Link></p>
            <button className="button" onClick={() => { setAgreed(true); setTimeout(() => input.current?.focus()); }}>
              Tôi đồng ý, bắt đầu
            </button>
          </div>
        ) : (
          <>
            <div ref={log} className={styles.log} role="log" aria-live="polite" tabIndex={0} aria-label="Nội dung trò chuyện">
              {entries.length === 0 && (
                <div className={styles.examples}>
                  <p>Bạn muốn đọc gì? Cứ tả theo cách của bạn, ví dụ:</p>
                  {EXAMPLES.map((example) => <button key={example} onClick={() => ask(example)}>{example}</button>)}
                </div>
              )}
              {entries.map((entry, index) => (
                <div key={index} className={entry.role === "user" ? styles.mine : styles.theirs}>
                  <p className={entry.failed ? "error" : undefined}>{entry.text}</p>
                  {entry.books?.map(({ book, reason }) => (
                    <Link key={book.id} href={bookPath(book)} className={styles.book} onClick={() => window.innerWidth < 720 && dialog.current?.close()}>
                      <span className={styles.cover}><Cover book={book} /></span>
                      <span>
                        <strong>{book.title}</strong>
                        <span className={styles.price}>{price(book.priceVnd!)}</span>
                        {reason && <span className={styles.reason}>{reason}</span>}
                      </span>
                    </Link>
                  ))}
                </div>
              ))}
              {waiting && <p className={styles.theirs}>Đang tìm trong kho…</p>}
            </div>
            <form onSubmit={submit}>
              <label htmlFor="chat-text" className={styles.hidden}>Câu hỏi của bạn</label>
              <textarea
                id="chat-text"
                ref={input}
                rows={2}
                maxLength={MAX_LENGTH}
                value={text}
                placeholder="Tả cuốn sách bạn muốn tìm"
                onChange={(event) => setText(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
                    event.preventDefault();
                    ask(text);
                  }
                }}
              />
              <button className="button" disabled={waiting || !text.trim()}>Gửi</button>
            </form>
          </>
        )}
      </dialog>
    </>
  );
}
