import type { BookCard } from "@/lib/types";
import styles from "./Cover.module.css";

const cloths = ["#1d5a4a", "#7a2e22", "#2c4a6e", "#6b5320", "#51386b", "#3b4a45"];

/** The book's cover, or a plain cloth binding with its title when there is no picture. */
export function Cover({ book, eager }: { book: BookCard; eager?: boolean }) {
  if (book.cover) {
    return (
      // eslint-disable-next-line @next/next/no-img-element -- already resized by the backend
      <img
        className={styles.cover}
        src={`/photos/${book.cover}`}
        alt={`Bìa sách ${book.title}`}
        loading={eager ? "eager" : "lazy"}
      />
    );
  }
  return (
    <div className={`${styles.cover} ${styles.cloth}`} style={{ background: cloths[book.id % cloths.length] }} aria-hidden>
      <span className={styles.title}>{book.title}</span>
      <span className={styles.author}>{book.author}</span>
    </div>
  );
}
