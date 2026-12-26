import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import { Cover } from "@/components/Cover";
import { api } from "@/lib/api";
import { price } from "@/lib/format";
import { contacts, site } from "@/lib/site";
import type { Book } from "@/lib/types";
import styles from "../../catalogue.module.css";
import { CopyReference } from "./CopyReference";

type Props = { params: Promise<{ address: string }> };

/** The number at the start of "123-ten-sach" identifies the book, so old links survive a new title. */
const load = cache(async (address: string) => {
  const id = address.match(/^\d{1,15}(?=-|$)/)?.[0];
  if (!id) notFound();
  return api<Book>(`/api/books/${id}`);
});

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const book = await load((await params).address);
  const summary = book.description?.replace(/\s+/g, " ").slice(0, 155);
  return { title: `${book.title} - ${book.author}`, description: summary ?? `${book.title} của ${book.author} tại ${site.name}.` };
}

export default async function BookPage({ params }: Props) {
  const book = await load((await params).address);
  const channels = contacts(`Tôi quan tâm đến sách ${book.title} (${book.reference})`);
  const facts = [
    ["Thể loại", book.category?.name],
    ["Nhà xuất bản", book.publisher],
    ["Năm xuất bản", book.publicationYear],
    ["Ngôn ngữ", book.language],
    ["ISBN", book.isbn],
  ].filter(([, value]) => value);

  return (
    <article className={styles.book}>
      <Cover book={book} eager />
      <div className={styles.about}>
        <h1>{book.title}</h1>
        <p className={styles.author}>{book.author}</p>
        <p className={styles.price}>{price(book.priceVnd!)}</p>
        {book.status === "SOLD" ? (
          <p className={styles.sold}>Đã bán</p>
        ) : (
          <section className={styles.contact} aria-label="Liên hệ mua sách">
            {channels.length > 0 ? (
              <>
                <p>Muốn mua cuốn này? Liên hệ tiệm và báo mã sách.</p>
                <div className={styles.channels}>
                  {channels.map((channel) => <a key={channel.href} className="button" href={channel.href}>{channel.name}</a>)}
                </div>
              </>
            ) : (
              <p>{site.demo ? "Đây là sách mẫu của trang demo nên chưa đặt mua được." : "Tiệm chưa mở kênh liên hệ."}</p>
            )}
            <CopyReference reference={book.reference} />
          </section>
        )}
        {book.description && <p className={styles.description}>{book.description}</p>}
        <dl className={styles.facts}>
          {facts.map(([name, value]) => (
            <div key={name} style={{ display: "contents" }}><dt>{name}</dt><dd>{value}</dd></div>
          ))}
        </dl>
      </div>
    </article>
  );
}
