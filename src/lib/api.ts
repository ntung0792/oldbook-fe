export type FieldError = { field: string; code: string }

/** Any request that did not succeed. The code comes from the server, or is NETWORK when it cannot be reached. */
export class ApiError extends Error {
  readonly status: number
  readonly code: string
  readonly fields: FieldError[]

  constructor(status: number, code: string, fields: FieldError[] = []) {
    super(code)
    this.status = status
    this.code = code
    this.fields = fields
  }
}

/** Sends a request to the server, for example `api<Book>('GET', '/books/1')`. */
export async function api<T>(method: string, path: string, body?: unknown): Promise<T> {
  let response: Response
  try {
    response = await fetch(`/api${path}`, {
      method,
      headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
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
    throw new ApiError(response.status, data?.code ?? 'INTERNAL_ERROR', data?.fields)
  }
  return data as T
}
