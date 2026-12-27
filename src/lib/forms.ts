import { useEffect, useRef, useState, type SubmitEvent } from 'react'
import { ApiError } from './api.ts'

/**
 * Sends a form and keeps track of the result. The entered values stay in the fields, and after an error the first
 * field that needs a correction gets the focus.
 */
export function useSubmit(action: (values: FormData, form: HTMLFormElement) => Promise<void>) {
  const [state, setState] = useState<'idle' | 'pending' | 'done'>('idle')
  const [error, setError] = useState<unknown>()
  const form = useRef<HTMLFormElement>(null)

  useEffect(() => {
    if (error) form.current?.querySelector<HTMLElement>('[aria-invalid]')?.focus()
  }, [error])

  async function onSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    if (state === 'pending') return
    form.current = event.currentTarget
    setState('pending')
    setError(undefined)
    try {
      await action(new FormData(event.currentTarget), event.currentTarget)
      setState('done')
    } catch (e) {
      setError(e)
      setState('idle')
    }
  }

  return { onSubmit, error, pending: state === 'pending', done: state === 'done' }
}

/** An error for one field that is found before anything is sent. It looks the same as an error from the server. */
export const invalidField = (field: string, code: string) => new ApiError(400, 'INVALID_INPUT', [{ field, code }])

/** Reads an amount such as "30.000", "30000" or "30.000 ₫". An empty field gives null. */
export function readAmount(values: FormData, field: string): number | null {
  const text = String(values.get(field) ?? '')
    .replace(/[₫đ]\s*$/i, '')
    .trim()
  if (text === '') return null
  if (!/^(\d+|\d{1,3}([., ]\d{3})+)$/.test(text)) throw invalidField(field, 'INVALID')
  const amount = Number(text.replace(/\D/g, ''))
  // Larger numbers do not fit in the server's whole numbers.
  if (amount > 1_000_000_000) throw invalidField(field, 'RANGE')
  return amount
}
