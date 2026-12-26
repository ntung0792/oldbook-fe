import Link from "next/link";
import styles from "./Pages.module.css";

export function Pages({ page, totalPages, href }: { page: number; totalPages: number; href: (page: number) => string }) {
  if (totalPages <= 1) return null;
  return (
    <nav aria-label="Phân trang" className={styles.pages}>
      {page > 1 && <Link className="button quiet" href={href(page - 1)}>Trang trước</Link>}
      <span>Trang {page} / {totalPages}</span>
      {page < totalPages && <Link className="button quiet" href={href(page + 1)}>Trang sau</Link>}
    </nav>
  );
}
