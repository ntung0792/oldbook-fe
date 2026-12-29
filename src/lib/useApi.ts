import { useEffect, useState } from 'react'
import { api } from './api.ts'

type Result<T> = { request?: string; data?: T; loadedAt?: Date; error?: unknown }

/**
 * Loads data from the server when a page opens, and again when the path changes or `reload` is called.
 * With a body, it asks with POST. A new `refresh` value also loads the data again.
 */
export function useApi<T>(path: string, body?: unknown, refresh?: string) {
  const [result, setResult] = useState<Result<T>>({})
  const [version, setVersion] = useState(0)
  // As text, because an object would look different each time the page is shown.
  const sent = JSON.stringify(body)
  const request = path + (sent ?? '')

  useEffect(() => {
    // An answer that arrives after the page moved on is ignored.
    let current = true
    api<T>(sent ? 'POST' : 'GET', path, sent && JSON.parse(sent)).then(
      (data) => current && setResult({ request, data, loadedAt: new Date() }),
      (error: unknown) => current && setResult((last) => ({ request, error, data: last.data })),
    )
    return () => {
      current = false
    }
  }, [path, sent, request, version, refresh])

  // The previous data stays visible during a reload, but never appears under another path.
  const { data, error } = result.request === request ? result : {}
  return {
    data: error === undefined ? data : undefined,
    error,
    /** The last data that arrived, even when it belongs to an earlier request. */
    latest: result.data,
    /** When the last data arrived. */
    loadedAt: result.loadedAt,
    reload: () => setVersion((v) => v + 1),
  }
}
