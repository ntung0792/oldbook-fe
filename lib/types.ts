export type BookStatus = "DRAFT" | "AVAILABLE" | "SOLD";

export type Category = { id: number; name: string; slug: string };

export type BookCard = {
  id: number;
  slug: string;
  reference: string;
  title: string;
  author: string | null;
  priceVnd: number | null;
  cover: string | null;
  status: BookStatus;
};

export type Book = BookCard & {
  category: Category | null;
  description: string | null;
  publisher: string | null;
  publicationYear: number | null;
  language: string | null;
  isbn: string | null;
  version: number;
};

export type PageOf<T> = { items: T[]; page: number; totalPages: number; total: number };

export const statusName: Record<BookStatus, string> = {
  DRAFT: "Bản nháp",
  AVAILABLE: "Đang bán",
  SOLD: "Đã bán",
};
