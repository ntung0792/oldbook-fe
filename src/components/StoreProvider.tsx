import { useEffect, type ReactNode } from 'react'
import { errorMessage } from '../lib/messages.ts'
import { StoreContext, type Store } from '../lib/store.ts'
import { useApi } from '../lib/useApi.ts'

/** Loads the store details before showing any page, so a page never shows the wrong name or demo notice. */
export function StoreProvider({ children }: { children: ReactNode }) {
  const { data: store, error, reload } = useApi<Store>('/store')

  useEffect(() => {
    if (store) document.title = store.name
  }, [store])

  if (store) return <StoreContext value={{ store, reload }}>{children}</StoreContext>
  if (error === undefined) return null
  return (
    <main className="wrap site-main">
      <div className="narrow stack">
        <h1>Chưa mở được trang</h1>
        <p role="alert">{errorMessage(error)}</p>
        <button className="button" onClick={reload}>
          Thử lại
        </button>
      </div>
    </main>
  )
}
