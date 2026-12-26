import Link from "next/link";
import { Cover } from "@/components/Cover";
import { Pages } from "@/components/Pages";
import { api, query } from "@/lib/api";
import { bookPath, price } from "@/lib/format";
import { site } from "@/lib/site";
import type { BookCard, Category, PageOf } from "@/lib/types";
import styles from "./catalogue.module.css";

export default async function Home({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const { q, category, sort, page } = await searchParams;
  const filter = { q, category, sort };
  const [books, categories] = await Promise.all([
    api<PageOf<BookCard>>("/api/books" + query({ ...filter, page })),
    api<Category[]>("/api/categories"),
  ]);
  const filtered = Boolean(q || category);

  return (
    <>
      <h1>{site.tagline}</h1>
      <form className={styles.search} role="search">
        <label className={styles.words}>
          Tìm sách
          <input name="q" type="search" defaultValue={q} placeholder="Tên sách, tác giả hoặc ISBN" />
        </label>
        <label>
          Thể loại
          <select name="category" defaultValue={category ?? ""}>
            <option value="">Tất cả</option>
            {categories.map((item) => <option key={item.id} value={item.slug}>{item.name}</option>)}
          </select>
        </label>
        <label>
          Sắp xếp
          <select name="sort" defaultValue={sort ?? ""}>
            <option value="">Mới lên kệ</option>
            <option value="price-asc">Giá thấp đến cao</option>
            <option value="price-desc">Giá cao đến thấp</option>
          </select>
        </label>
        <button className="button">Tìm</button>
      </form>

      <p className={styles.count}>
        {books.total} cuốn đang có{filtered && <> theo lựa chọn của bạn. <Link href="/">Xem tất cả</Link></>}
      </p>
      {books.items.length === 0 && (
        <p className={styles.empty}>
          {filtered ? "Chưa có cuốn nào khớp. Bạn thử từ khóa ngắn hơn hoặc bỏ thể loại nhé." : "Kệ sách đang trống. Mời bạn quay lại sau."}
        </p>
      )}
      <ul className={styles.grid}>
        {books.items.map((book, index) => (
          <li key={book.id}>
            <Link href={bookPath(book)}>
              <Cover book={book} eager={index < 6} />
              <span className={styles.title}>{book.title}</span>
              <span className={styles.author}>{book.author}</span>
              <span className={styles.price}>{price(book.priceVnd!)}</span>
            </Link>
          </li>
        ))}
      </ul>
      <Pages page={books.page} totalPages={books.totalPages} href={(n) => "/" + query({ ...filter, page: n })} />
    </>
  );
}
