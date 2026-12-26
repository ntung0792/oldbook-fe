import type { Metadata } from "next";
import { Be_Vietnam_Pro, Literata } from "next/font/google";
import Link from "next/link";
import { connection } from "next/server";
import { Chat } from "@/components/Chat";
import { chatAvailable } from "@/lib/api";
import { site } from "@/lib/site";
import "./globals.css";
import styles from "./layout.module.css";

const body = Be_Vietnam_Pro({ subsets: ["vietnamese", "latin"], weight: ["400", "500", "600"], variable: "--font-body" });
const title = Literata({ subsets: ["vietnamese", "latin"], variable: "--font-title" });

export const metadata: Metadata = {
  title: { default: site.name, template: `%s | ${site.name}` },
  description: site.tagline,
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  await connection(); // settings are read when the server runs, not when it is built
  const chat = await chatAvailable();
  return (
    <html lang="vi" className={`${body.variable} ${title.variable}`}>
      <body>
        <a href="#noi-dung" className={styles.skip}>Đến nội dung chính</a>
        {site.demo && (
          <aside aria-label="Lưu ý" className={styles.demo}>Trang demo: sách và giá chỉ là dữ liệu mẫu, không bán thật.</aside>
        )}
        <header className={styles.header}>
          <div className={styles.inner}>
            <Link href="/" className={styles.brand}>{site.name}</Link>
            <nav aria-label="Chính" className={styles.nav}>
              <Link href="/">Kho sách</Link>
              <Link href="/gioi-thieu">Giới thiệu</Link>
            </nav>
          </div>
        </header>
        <main id="noi-dung" className={styles.main}>{children}</main>
        <footer className={styles.footer}>
          <div className={styles.inner}>
            <span>{site.name}</span>
            <nav aria-label="Cuối trang" className={styles.nav}>
              <Link href="/gioi-thieu">Giới thiệu và liên hệ</Link>
              <Link href="/quyen-rieng-tu">Quyền riêng tư</Link>
            </nav>
          </div>
        </footer>
        {chat && <Chat />}
      </body>
    </html>
  );
}
