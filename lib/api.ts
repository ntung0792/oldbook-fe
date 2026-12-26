import "server-only";
import { notFound } from "next/navigation";

const backend = process.env.BACKEND_URL ?? "http://localhost:8080";

/** Reads live data from the backend. A 404 shows the not-found page, any other failure the error page. */
export async function api<T>(path: string): Promise<T> {
  const response = await fetch(backend + path, { cache: "no-store", signal: AbortSignal.timeout(10_000) });
  if (response.status === 404) notFound();
  if (!response.ok) throw new Error(`Backend returned ${response.status}`);
  return response.json();
}
