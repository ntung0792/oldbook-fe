import { vi } from 'vitest'
import type { Store } from './lib/store.ts'

export const testStore: Store = {
  name: 'Tiệm Sách Cũ',
  checkoutOpen: false,
  emailsOn: false,
  chatOn: false,
  paymentMethods: ['CASH_ON_DELIVERY', 'BANK_TRANSFER'],
}

export type Answer = { status?: number; body?: unknown }
type Answers = Record<string, Answer | ((body: unknown) => Answer)>

/**
 * Replaces the server in a test. The keys look like "GET /store". The returned object can be changed during the
 * test to give another answer later.
 */
export function fakeServer(answers: Answers): Answers {
  const all: Answers = {
    'GET /store': { body: testStore },
    'GET /customer/session': { body: { signedIn: false } },
    // Google sign-in is off, unless a test says so.
    'GET /customer/google': { body: {} },
    // No music, so no radio, unless a test says so.
    'GET /music': { body: [] },
    'GET /admin/orders/new-count': { body: { count: 0 } },
    // Access cannot be renewed, unless a test says so.
    'POST /customer/session/refresh': failure(401, 'SIGN_IN_REQUIRED'),
    'POST /admin/session/refresh': failure(401, 'SIGN_IN_REQUIRED'),
    ...answers,
  }
  vi.stubGlobal('fetch', (url: string, init: RequestInit) => {
    const key = `${init.method} ${url.replace('/api', '')}`
    const answer = all[key]
    if (!answer) throw new Error(`The test has no answer for ${key}`)
    const sent = typeof init.body === 'string' ? JSON.parse(init.body) : init.body
    const { status = 200, body } = typeof answer === 'function' ? answer(sent) : answer
    return Promise.resolve(new Response(body === undefined ? null : JSON.stringify(body), { status }))
  })
  return all
}

export const failure = (status: number, code: string, fields: { field: string; code: string }[] = []) => ({
  status,
  body: { code, fields },
})
