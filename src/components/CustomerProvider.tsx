import { useEffect, useMemo, useState, type ReactNode } from 'react'
import type { components } from '../api/schema.d.ts'
import { SIGNED_OUT } from '../lib/api.ts'
import { CustomerContext } from '../lib/customer.ts'
import { useApi } from '../lib/useApi.ts'

/** Asks once who is signed in. After that, the pages report every change. */
export function CustomerProvider({ children }: { children: ReactNode }) {
  const { data, error } = useApi<components['schemas']['CustomerSession']>('/customer/session')
  const [changed, setChanged] = useState<{ signedIn: boolean; ended: boolean }>()

  useEffect(() => {
    const signedOut = () => setChanged({ signedIn: false, ended: true })
    window.addEventListener(SIGNED_OUT, signedOut)
    return () => window.removeEventListener(SIGNED_OUT, signedOut)
  }, [])

  // Without an answer, the customer can still use the store as a guest.
  const signedIn = changed?.signedIn ?? (error === undefined ? data?.signedIn : false)
  const ended = changed?.ended ?? false
  const state = useMemo(
    () => ({ signedIn, ended, setSignedIn: (now: boolean) => setChanged({ signedIn: now, ended: false }) }),
    [signedIn, ended],
  )
  return <CustomerContext value={state}>{children}</CustomerContext>
}
