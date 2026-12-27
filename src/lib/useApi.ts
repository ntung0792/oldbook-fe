import { useEffect, useState } from 'react'
import { api } from './api.ts'

type Result<T> = { path?: string; data?: T; error?: unknown }

/** Loads data from the server when a page opens, and again when the path changes or `reload` is called. */
export function useApi<T>(path: string) {
  const [result, setResult] = useState<Result<T>>({})
  const [version, setVersion] = useState(0)

  useEffect(() => {
    // An answer that arrives after the page moved on is ignored.
    let current = true
    api<T>('GET', path).then(
      (data) => current && setResult({ path, data }),
      (error: unknown) => current && setResult({ path, error }),
    )
    return () => {
      current = false
    }
  }, [path, version])

  // The previous data stays visible during a reload, but never appears under another path.
  const { data, error } = result.path === path ? result : {}
  return { data, error, reload: () => setVersion((v) => v + 1) }
}
