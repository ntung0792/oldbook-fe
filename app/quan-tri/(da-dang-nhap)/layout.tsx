import Link from "next/link";
import { adminApi } from "@/lib/api";
import styles from "../admin.module.css";
import { SignOut } from "./SignOut";

export default async function SignedInLayout({ children }: { children: React.ReactNode }) {
  await adminApi("/api/auth/me");
  return (
    <>
      <nav aria-label="Quản trị" className={styles.bar}>
        <Link href="/quan-tri">Tất cả sách</Link>
        <Link href="/quan-tri/sach/moi">Thêm sách</Link>
        <SignOut />
      </nav>
      {children}
    </>
  );
}
