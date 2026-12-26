"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";
import { Cover } from "@/components/Cover";
import { bookPath } from "@/lib/format";
import { send, SendError } from "@/lib/send";
import { statusName, type Book, type BookStatus, type Category } from "@/lib/types";
import styles from "../../admin.module.css";

const MAX_COVER = 10 * 1024 * 1024;

/** "50.000" and "50 000" mean fifty thousand. Anything else goes to the backend as typed, to be refused there. */
function amount(text: string) {
  const typed = text.trim();
  if (typed === "") return null;
  if (/^\d+$/.test(typed)) return Number(typed);
  return /^\d{1,3}([. ]\d{3})+$/.test(typed) ? Number(typed.replace(/[. ]/g, "")) : typed;
}

export function BookEditor({ initial, categories }: { initial?: Book; categories: Category[] }) {
  const router = useRouter();
  const form = useRef<HTMLFormElement>(null);
  const [book, setBook] = useState(initial);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState<{ text: string; bad?: boolean }>();
  const [busy, setBusy] = useState(false);

  async function run(work: () => Promise<string>) {
    setBusy(true);
    setErrors({});
    setMessage(undefined);
    try {
      setMessage({ text: await work() });
    } catch (problem) {
      const failure = problem as SendError;
      if (failure.status === 401) return router.push("/quan-tri/dang-nhap");
      setErrors(failure.fields ?? {});
      setMessage({ text: failure.message, bad: true });
    } finally {
      setBusy(false);
    }
  }

  async function save() {
    const values = Object.fromEntries(new FormData(form.current!)) as Record<string, string>;
    const input = {
      ...values,
      priceVnd: amount(values.priceVnd),
      categoryId: values.categoryId ? Number(values.categoryId) : null,
      publicationYear: values.publicationYear.trim() || null,
      version: book?.version,
    };
    const saved = book
      ? await send<Book>("PUT", `/api/admin/books/${book.id}`, input)
      : await send<Book>("POST", "/api/admin/books", input);
    setBook(saved);
    if (!book) window.history.replaceState(null, "", `/quan-tri/sach/${saved.id}`);
    return saved;
  }

  const submit = (event: FormEvent) => {
    event.preventDefault();
    run(async () => {
      await save();
      return "Đã lưu.";
    });
  };

  const changeStatus = (status: BookStatus) =>
    run(async () => {
      const saved = await save();
      setBook(await send<Book>("PUT", `/api/admin/books/${saved.id}/status`, { status }));
      return `Đã chuyển sang "${statusName[status]}".`;
    });

  const changeCover = (file?: File) =>
    run(async () => {
      const path = `/api/admin/books/${book!.id}/cover`;
      if (!file) {
        setBook(await send<Book>("DELETE", path));
        return "Đã gỡ ảnh bìa.";
      }
      if (file.size > MAX_COVER) throw new SendError(413, "Ảnh lớn hơn 10 MB.", { file: "Ảnh lớn hơn 10 MB." });
      const data = new FormData();
      data.append("file", file);
      setBook(await send<Book>("PUT", path, data));
      return "Đã lưu ảnh bìa.";
    });

  const remove = () => {
    if (!window.confirm(`Xóa vĩnh viễn "${book!.title}" (${book!.reference})?\n\nThao tác này không thể hoàn tác.`)) return;
    run(async () => {
      await send("DELETE", `/api/admin/books/${book!.id}`);
      router.push("/quan-tri");
      router.refresh();
      return "Đã xóa.";
    });
  };

  const field = (name: string) => ({
    name,
    "aria-invalid": errors[name] ? true : undefined,
    "aria-describedby": errors[name] ? `${name}-error` : undefined,
  });
  const error = (name: string) => errors[name] && <span id={`${name}-error`} className="error">{errors[name]}</span>;

  return (
    <div className={styles.editor}>
      <form ref={form} onSubmit={submit} noValidate>
        <h1>{book ? book.title : "Thêm sách"}</h1>
        {book && (
          <p className={styles.details}>
            {book.reference} · <span className={styles.status} data-status={book.status}>{statusName[book.status]}</span>
            {book.status !== "DRAFT" && <> · <Link href={bookPath(book)}>Xem trang sách</Link></>}
          </p>
        )}
        <label>Tên sách<input {...field("title")} defaultValue={book?.title} />{error("title")}</label>
        <label>Tác giả<input {...field("author")} defaultValue={book?.author ?? ""} />{error("author")}</label>
        <div className={styles.pair}>
          <label>Giá (₫)<input {...field("priceVnd")} inputMode="numeric" defaultValue={book?.priceVnd ?? ""} />{error("priceVnd")}</label>
          <label>
            Thể loại
            <select {...field("categoryId")} defaultValue={book?.category?.id ?? ""}>
              <option value="">Chưa chọn</option>
              {categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
            </select>
            {error("categoryId")}
          </label>
        </div>
        <label>Mô tả<textarea {...field("description")} rows={8} defaultValue={book?.description ?? ""} />{error("description")}</label>
        <div className={styles.pair}>
          <label>Nhà xuất bản<input {...field("publisher")} defaultValue={book?.publisher ?? ""} />{error("publisher")}</label>
          <label>Năm xuất bản<input {...field("publicationYear")} inputMode="numeric" defaultValue={book?.publicationYear ?? ""} />{error("publicationYear")}</label>
          <label>Ngôn ngữ<input {...field("language")} defaultValue={book?.language ?? (book ? "" : "Tiếng Việt")} />{error("language")}</label>
          <label>ISBN<input {...field("isbn")} defaultValue={book?.isbn ?? ""} />{error("isbn")}</label>
        </div>
        {message && <p role={message.bad ? "alert" : "status"} className={message.bad ? "error" : styles.good}>{message.text}</p>}
        <div className={styles.actions}>
          <button className="button" disabled={busy}>Lưu</button>
          {book?.status !== "AVAILABLE" && (
            <button type="button" className="button quiet" disabled={busy} onClick={() => changeStatus("AVAILABLE")}>
              {book?.status === "SOLD" ? "Bán lại" : "Đăng bán"}
            </button>
          )}
          {book?.status === "AVAILABLE" && (
            <button type="button" className="button quiet" disabled={busy} onClick={() => changeStatus("SOLD")}>Đánh dấu đã bán</button>
          )}
          {book && book.status !== "DRAFT" && (
            <button type="button" className="button quiet" disabled={busy} onClick={() => changeStatus("DRAFT")}>Chuyển về nháp</button>
          )}
          {book && <button type="button" className="button danger" disabled={busy} onClick={remove}>Xóa vĩnh viễn</button>}
        </div>
      </form>
      <aside>
        <h2>Ảnh bìa</h2>
        {book ? (
          <>
            <Cover book={book} eager />
            <label>
              {book.cover ? "Thay ảnh" : "Chọn ảnh"} (JPEG hoặc PNG, tối đa 10 MB)
              <input
                type="file"
                accept="image/jpeg,image/png"
                disabled={busy}
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  event.target.value = "";
                  if (file) changeCover(file);
                }}
              />
            </label>
            {error("file")}
            {book.cover && <button className="button quiet" disabled={busy} onClick={() => changeCover()}>Gỡ ảnh bìa</button>}
          </>
        ) : (
          <p>Lưu sách trước, rồi thêm ảnh.</p>
        )}
      </aside>
    </div>
  );
}
