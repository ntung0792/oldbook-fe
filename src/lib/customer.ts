import { createContext, useContext } from 'react'
import { useLocation } from 'react-router'
import type { components } from '../api/schema.d.ts'

export type CustomerState = {
  /** Undefined until the server has answered. */
  signedIn?: boolean
  /** The customer used a temporary password. Until a new one is set, signedIn is false. */
  newPasswordRequired: boolean
  /** The customer was signed in on this page, and the session ended by itself. */
  ended: boolean
  setSignedIn: (signedIn: boolean) => void
  /** For the server's answer, which can also ask for a new password. */
  setSession: (session: components['schemas']['CustomerSession']) => void
}

/** Whether a customer is signed in. CustomerProvider supplies it to all customer pages. */
export const CustomerContext = createContext<CustomerState | null>(null)

export function useCustomer(): CustomerState {
  const state = useContext(CustomerContext)
  if (!state) throw new Error('CustomerProvider is missing')
  return state
}

const signInPages = ['/dang-nhap', '/dang-ky', '/quen-mat-khau', '/dat-lai-mat-khau']

/**
 * The state for a link to signing in or registering. It remembers the current page, so the customer can return to
 * it afterwards. It is not part of the address, so a link from elsewhere cannot choose that page.
 */
export function useReturnState(): unknown {
  const { pathname, search, hash, state } = useLocation()
  return signInPages.includes(pathname) ? state : { from: pathname + search + hash }
}

/** The page to open after signing in. */
export function useReturnPage(): string | undefined {
  const state = useLocation().state as { from?: string } | null
  // An address with two slashes at the start would lead to another website.
  return state?.from?.startsWith('//') ? undefined : state?.from
}
