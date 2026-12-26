import { adminApi } from "@/lib/api";
import type { Book, Category } from "@/lib/types";
import { BookEditor } from "../BookEditor";

export default async function EditBook({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [book, categories] = await Promise.all([
    adminApi<Book>(`/api/admin/books/${encodeURIComponent(id)}`),
    adminApi<Category[]>("/api/categories"),
  ]);
  return <BookEditor key={book.id} initial={book} categories={categories} />;
}
