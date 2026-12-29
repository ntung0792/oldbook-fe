import type { components } from '../api/schema.d.ts'

export type FieldError = { field: string; code: string }

/** Current values that explain a conflict. */
export type ErrorDetails = {
  quantity?: number
  books?: { bookId: number; available: number }[]
  prices?: { bookId: number; price: number }[]
  deliveryFee?: number
  freeDeliveryFrom?: number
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

/**
 * Sends a request to the server, for example `api<Book>('GET', '/books/1')`. Files are sent as FormData.
 *
 * Access lasts only a few minutes at a time. When the server asks for sign-in, this renews the access and sends the
 * request once more. The server did nothing with the first request, so nothing happens twice.
 */
export async function api<T>(method: string, path: string, body?: unknown): Promise<T> {
  try {
    return await send<T>(method, path, body)
  } catch (error) {
    if (!isSignedOut(error)) throw error
  }
  try {
    await renewAccess(path.startsWith('/admin') ? '/admin' : '/customer')
    return await send<T>(method, path, body)
  } catch (error) {
    if (isSignedOut(error)) window.dispatchEvent(new Event(SIGNED_OUT))
    throw error
  }
}

const isSignedOut = (error: unknown) => error instanceof ApiError && error.code === 'SIGN_IN_REQUIRED'

/** The renewals that are running, so several requests at the same moment share one. */
const renewals = new Map<string, Promise<void>>()

/** The proof is in a cookie that only the server can read. The owner and customers have their own. */
function renewAccess(area: '/admin' | '/customer'): Promise<void> {
  const running = renewals.get(area)
  if (running) return running
  const renewal = send<void>('POST', `${area}/session/refresh`).finally(() => renewals.delete(area))
  renewals.set(area, renewal)
  return renewal
}

async function send<T>(method: string, path: string, body?: unknown): Promise<T> {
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
    throw new ApiError(response.status, data?.code ?? 'INTERNAL_ERROR', data?.fields, data?.details)
  }
  return data as T
}
