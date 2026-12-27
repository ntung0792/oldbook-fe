import type { components } from '../api/schema.d.ts'

export type FieldError = { field: string; code: string }

/** Current values that explain a conflict. */
export type ErrorDetails = {
  quantity?: number
  books?: { bookId: number; available: number }[]
  prices?: { bookId: number; price: number }[]
  deliveryFee?: number
  order?: components['schemas']['OwnerOrder']
}

/** Any request that did not succeed. The code comes from the server, or is NETWORK when it cannot be reached. */
export class ApiError extends Error {
  readonly status: number
  readonly code: string
  readonly fields: FieldError[]
  readonly details: ErrorDetails

  constructor(status: number, code: string, fields: FieldError[] = [], details: ErrorDetails = {}) {
    super(code)
    this.status = status
    this.code = code
    this.fields = fields
    this.details = details
  }
}

/** Sent to the window when the server says that the owner or customer is not signed in, or not any more. */
export const SIGNED_OUT = 'signed-out'

/** The server refuses a change without this value, because other sites cannot read it from the cookie. */
const requestToken = () => /(?:^|; )XSRF-TOKEN=([^;]*)/.exec(document.cookie)?.[1] ?? ''

/** Sends a request to the server, for example `api<Book>('GET', '/books/1')`. Files are sent as FormData. */
export async function api<T>(method: string, path: string, body?: unknown): Promise<T> {
  const json = body !== undefined && !(body instanceof FormData)
  let response: Response
  try {
    response = await fetch(`/api${path}`, {
      method,
      headers: {
        ...(json && { 'Content-Type': 'application/json' }),
        ...(method !== 'GET' && { 'X-XSRF-TOKEN': requestToken() }),
      },
      body: json ? JSON.stringify(body) : body,
    })
  } catch {
    throw new ApiError(0, 'NETWORK')
  }

  const text = await response.text()
  let data
  try {
    data = text ? JSON.parse(text) : undefined
  } catch {
    // The answer did not come from our server, for example while it restarts.
    throw new ApiError(response.status, 'INTERNAL_ERROR')
  }
  if (!response.ok) {
    if (data?.code === 'SIGN_IN_REQUIRED') window.dispatchEvent(new Event(SIGNED_OUT))
    throw new ApiError(response.status, data?.code ?? 'INTERNAL_ERROR', data?.fields, data?.details)
  }
  return data as T
}
