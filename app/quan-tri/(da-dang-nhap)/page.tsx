import Link from "next/link";
import { Pages } from "@/components/Pages";
import { adminApi, query } from "@/lib/api";
import { price } from "@/lib/format";
import { statusName, type BookCard, type BookStatus, type PageOf } from "@/lib/types";
import styles from "../admin.module.css";
import { MarkSold } from "./MarkSold";

export default async function AdminBooks({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const { q, status, page } = await searchParams;
  const books = await adminApi<PageOf<BookCard>>("/api/admin/books" + query({ q, status, page }));

  return (
    <>
      <h1>Tất cả sách</h1>
      <form className={styles.filter} role="search">
        <label>Tìm<input name="q" type="search" defaultValue={q} placeholder="Tên, tác giả, ISBN hoặc mã OB" /></label>
        <label>
          Trạng thái
          <select name="status" defaultValue={status ?? ""}>
            <option value="">Tất cả</option>
            {(Object.keys(statusName) as BookStatus[]).map((key) => <option key={key} value={key}>{statusName[key]}</option>)}
          </select>
        </label>
        <button className="button">Lọc</button>
      </form>
      <p>{books.total} cuốn</p>
      <ul className={styles.books}>
        {books.items.map((book) => (
          <li key={book.id}>
            <div>
              <Link href={`/quan-tri/sach/${book.id}`}>{book.title}</Link>
              <p className={styles.details}>
                {[book.reference, book.author, book.priceVnd && price(book.priceVnd)].filter(Boolean).join(" · ")}
              </p>
            </div>
            <span className={styles.status} data-status={book.status}>{statusName[book.status]}</span>
            {book.status === "AVAILABLE" && <MarkSold id={book.id} title={book.title} />}
          </li>
        ))}
      </ul>
      {books.items.length === 0 && <p>Không có cuốn nào phù hợp.</p>}
      <Pages page={books.page} totalPages={books.totalPages} href={(n) => "/quan-tri" + query({ q, status, page: n })} />
    </>
  );
}
