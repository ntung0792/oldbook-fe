/** Sends changes from the browser, with the cross-site token the backend asks for. */

export class SendError extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly fields: Record<string, string>,
  ) {
    super(message);
  }
}

const token = () => document.cookie.match(/(?:^|; )XSRF-TOKEN=([^;]+)/)?.[1];

/** Asks for the token. Safari's engine can show a new cookie to the page a moment after the answer arrives. */
async function fetchToken() {
  if ((await fetch("/api/auth/me")).status >= 500) return;
  for (let waited = 0; !token() && waited < 2000; waited += 50) await new Promise((next) => setTimeout(next, 50));
}

export async function send<T = void>(method: string, path: string, body?: unknown): Promise<T> {
  let response: Response;
  try {
    if (!token() && path !== "/api/chat") await fetchToken();
    const headers: Record<string, string> = { "X-XSRF-TOKEN": decodeURIComponent(token() ?? "") };
    const raw = body instanceof FormData || body instanceof URLSearchParams || body === undefined;
    if (!raw) headers["Content-Type"] = "application/json";
    response = await fetch(path, { method, headers, body: raw ? (body as BodyInit | undefined) : JSON.stringify(body) });
  } catch {
    throw new SendError(0, "Không kết nối được. Vui lòng thử lại.", {});
  }
  if (response.ok) return (response.status === 204 ? undefined : await response.json()) as T;

  const problem = await response.json().catch(() => ({}));
  const fields: Record<string, string> = {};
  for (const error of problem.errors ?? []) fields[error.field] ??= error.message;
  throw new SendError(response.status, problem.detail ?? "Có lỗi xảy ra. Vui lòng thử lại.", fields);
}
