import { adminApi } from "@/lib/api";
import type { Category } from "@/lib/types";
import { BookEditor } from "../BookEditor";

export default async function NewBook() {
  return <BookEditor categories={await adminApi<Category[]>("/api/categories")} />;
}
