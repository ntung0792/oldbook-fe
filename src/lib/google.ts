import { useState } from 'react'
import type { components } from '../api/schema.d.ts'
import { ApiError } from './api.ts'
import { useApi } from './useApi.ts'

export type GoogleSettings = components['schemas']['GoogleButton']

/** The small part of Google's script that the store uses. */
type GoogleScript = {
  initialize: (options: {
    client_id: string
    nonce?: string
    callback: (answer: { credential: string }) => void
  }) => void
  renderButton: (box: HTMLElement, options: Record<string, string | number>) => void
}

declare global {
  interface Window {
    google?: { accounts: { id: GoogleScript } }
  }
}

let loading: Promise<GoogleScript> | undefined

/** Loads Google's script once, when the first button needs it. After a failure, the next button tries again. */
export function loadGoogle(): Promise<GoogleScript> {
  loading ??= new Promise<GoogleScript>((resolve, reject) => {
    const script = document.createElement('script')
    script.src = 'https://accounts.google.com/gsi/client'
    script.async = true
    script.onload = () => (window.google ? resolve(window.google.accounts.id) : reject(new Error('No Google')))
    script.onerror = () => {
      script.remove()
      loading = undefined
      reject(new Error('Google cannot be reached'))
    }
    document.head.append(script)
  })
  return loading
}

/** What the button needs. Without a client ID, Google sign-in is off and nothing of it appears. */
export const useGoogle = () => useApi<GoogleSettings>('/customer/google')

/** Google's confirmation of who the customer is. Needed for some changes to the account. */
export function useGoogleProof() {
  const { data, reload } = useGoogle()
  const [credential, setCredential] = useState<string>()

  /** Runs a change with the confirmation. If the server refuses the confirmation, the button appears again. */
  async function confirmed(change: (credential?: string) => Promise<void>) {
    try {
      await change(credential)
    } catch (error) {
      if (isRefused(error)) {
        setCredential(undefined)
        reload()
      }
      throw error
    }
  }

  return { google: data, credential, setCredential, confirmed }
}

const refusals = ['GOOGLE_SIGN_IN_FAILED', 'GOOGLE_ACCOUNT_TAKEN', 'GOOGLE_ALREADY_LINKED']

const isRefused = (error: unknown) =>
  error instanceof ApiError && (refusals.includes(error.code) || error.fields.some((f) => f.field === 'credential'))
