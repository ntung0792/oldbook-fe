import type { BookCard } from "./types";

const vnd = new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" });

export const price = (value: number) => vnd.format(value);

export const bookPath = (book: Pick<BookCard, "id" | "slug">) => `/sach/${book.id}-${book.slug}`;
