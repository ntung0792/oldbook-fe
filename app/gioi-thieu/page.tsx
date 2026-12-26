import type { Metadata } from "next";
import Link from "next/link";
import { contacts, site } from "@/lib/site";
import styles from "../text.module.css";

export const metadata: Metadata = { title: "Giới thiệu và liên hệ" };

export default function About() {
  const channels = contacts();
  return (
    <article className={styles.text}>
      <h1>Giới thiệu và liên hệ</h1>
      {site.demo ? (
        <>
          <p>
            {site.name} là một dự án cá nhân, làm để giới thiệu cách một tiệm sách cũ nhỏ có thể dùng trợ lý AI giúp
            người đọc tìm sách.
          </p>
          <p>
            Sách, giá và mô tả trên trang là dữ liệu mẫu. Trang không bán hàng, không nhận đặt hàng và không nhận thanh
            toán.
          </p>
        </>
      ) : (
        <p>
          {site.name} bán sách cũ. Mỗi mục trên trang là một cuốn sách thật, chỉ có một bản. Bạn chọn được cuốn ưng ý thì
          liên hệ tiệm và báo mã sách để hỏi mua. Trang không nhận thanh toán trực tuyến.
        </p>
      )}
      <h2>Tìm sách</h2>
      <p>
        Bạn có thể <Link href="/">tìm theo tên, tác giả hoặc ISBN</Link>. Nếu trợ lý tìm sách đang bật, bạn cứ tả điều
        mình muốn đọc, trợ lý sẽ gợi ý những cuốn đang có.
      </p>
      <h2>Liên hệ</h2>
      {channels.length > 0 ? (
        <div className={styles.channels}>
          {channels.map((channel) => <a key={channel.href} className="button" href={channel.href}>{channel.name}</a>)}
        </div>
      ) : (
        <p>Trang chưa mở kênh liên hệ.</p>
      )}
      {site.owner && <p>Người vận hành trang: {site.owner}</p>}
    </article>
  );
}
