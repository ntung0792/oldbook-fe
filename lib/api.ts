import "server-only";
import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";

const backend = process.env.BACKEND_URL ?? "http://localhost:8080";

async function read<T>(path: string, headers?: HeadersInit): Promise<T> {
  const response = await fetch(backend + path, { headers, cache: "no-store", signal: AbortSignal.timeout(10_000) });
  if (response.status === 401) redirect("/quan-tri/dang-nhap");
  // 400 means the address itself is wrong, for example letters where a number belongs.
  if (response.status === 404 || response.status === 400) notFound();
  if (!response.ok) throw new Error(`Backend returned ${response.status}`);
  return response.json();
}

/** Reads live public data. A 404 shows the not-found page, any other failure the error page. */
export const api = <T>(path: string) => read<T>(path);

/** Reads as the signed-in administrator, or goes to the sign-in page. */
export async function adminApi<T>(path: string) {
  return read<T>(path, { Cookie: (await cookies()).toString() });
}

/** Whether to show the chat. If the backend cannot say, the chat stays hidden. */
export async function chatAvailable() {
  try {
    const response = await fetch(`${backend}/api/chat/status`, { cache: "no-store", signal: AbortSignal.timeout(3_000) });
    return response.ok && ((await response.json()) as { available: boolean }).available;
  } catch {
    return false;
  }
}

/** Builds a query string from the values that are set. */
export function query(values: Record<string, string | number | undefined>) {
  const set = Object.entries(values).filter(([, value]) => value !== undefined && value !== "");
  return set.length ? "?" + new URLSearchParams(set.map(([key, value]) => [key, String(value)])) : "";
}
