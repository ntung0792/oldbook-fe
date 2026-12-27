import { useEffect, useMemo, useState, type ReactNode } from 'react'
import type { components } from '../api/schema.d.ts'
import { SIGNED_OUT } from '../lib/api.ts'
import { CustomerContext } from '../lib/customer.ts'
import { useApi } from '../lib/useApi.ts'

type Session = components['schemas']['CustomerSession']

const guest: Session = { signedIn: false, newPasswordRequired: false }

/** Asks once who is signed in. After that, the pages report every change. */
export function CustomerProvider({ children }: { children: ReactNode }) {
  const { data, error } = useApi<Session>('/customer/session')
  const [changed, setChanged] = useState<{ session: Session; ended: boolean }>()

  useEffect(() => {
    const signedOut = () => setChanged({ session: guest, ended: true })
    window.addEventListener(SIGNED_OUT, signedOut)
    return () => window.removeEventListener(SIGNED_OUT, signedOut)
  }, [])

  // Without an answer, the customer can still use the store as a guest.
  const session = changed?.session ?? (error === undefined ? data : guest)
  const newPasswordRequired = session?.newPasswordRequired ?? false
  const signedIn = session && session.signedIn && !newPasswordRequired
  const ended = changed?.ended ?? false
  const state = useMemo(
    () => ({
      signedIn,
      newPasswordRequired,
      ended,
      setSignedIn: (now: boolean) => setChanged({ session: { ...guest, signedIn: now }, ended: false }),
      setSession: (now: Session) => setChanged({ session: now, ended: false }),
    }),
    [signedIn, newPasswordRequired, ended],
  )
  return <CustomerContext value={state}>{children}</CustomerContext>
}
