import { createContext, useContext } from 'react'
import type { components } from '../api/schema.d.ts'

export type Store = components['schemas']['PublicStore']

type StoreState = {
  store: Store
  /** Loads the store details again after the owner changed them. */
  reload: () => void
}

/** The store details shown on every page. StoreProvider supplies them. */
export const StoreContext = createContext<StoreState | null>(null)

export function useStoreState(): StoreState {
  const state = useContext(StoreContext)
  if (!state) throw new Error('StoreProvider is missing')
  return state
}

export const useStore = () => useStoreState().store
