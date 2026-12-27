import { createContext, useContext } from 'react'

export type StoreInfo = {
  name: string
  demo: boolean
  phone?: string
  email?: string
}

/** The store details shown on every page. These values are used until the server supplies the real ones. */
export const StoreContext = createContext<StoreInfo>({ name: 'Tiệm Sách Cũ', demo: true })

export const useStore = () => useContext(StoreContext)
