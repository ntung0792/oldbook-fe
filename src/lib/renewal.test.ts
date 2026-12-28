import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { failure, fakeServer } from '../test-server.ts'
import { api, ApiError, SIGNED_OUT } from './api.ts'

const signInRequired = failure(401, 'SIGN_IN_REQUIRED')
const renewed = { status: 204 }

const onSignedOut = vi.fn()
beforeEach(() => {
  onSignedOut.mockClear()
  window.addEventListener(SIGNED_OUT, onSignedOut)
})
afterEach(() => window.removeEventListener(SIGNED_OUT, onSignedOut))

/** A server that refuses everything until the access is renewed. */
function expiredAccess(area: 'admin' | 'customer', answers: Parameters<typeof fakeServer>[0]) {
  const calls: string[] = []
  let valid = false
  const guarded = Object.entries(answers).map(([key, answer]) => [
    key,
    (body: unknown) => {
      calls.push(key)
      if (!valid) return signInRequired
      return typeof answer === 'function' ? answer(body) : answer
    },
  ])
  const server = fakeServer({
    ...Object.fromEntries(guarded),
    [`POST /${area}/session/refresh`]: () => {
      calls.push('refresh')
      valid = true
      return renewed
    },
  })
  return { server, calls }
}

test.each(['admin', 'customer'] as const)('renews expired access and repeats the request for %s', async (area) => {
  const saved = vi.fn()
  const { calls } = expiredAccess(area, {
    [`PUT /${area}/anything`]: (body) => {
      saved(body)
      return { body: { ok: true } }
    },
  })
  expect(await api('PUT', `/${area}/anything`, { name: 'Mẫu' })).toEqual({ ok: true })
  expect(calls).toEqual([`PUT /${area}/anything`, 'refresh', `PUT /${area}/anything`])
  expect(saved.mock.calls).toEqual([[{ name: 'Mẫu' }]])
  expect(onSignedOut).not.toHaveBeenCalled()
})

test('sends a file again after renewing', async () => {
  const received = vi.fn()
  expiredAccess('admin', {
    'POST /admin/photos': (body) => {
      received(body)
      return { body: { id: '1' } }
    },
  })
  const file = new FormData()
  file.append('file', new Blob(['photo']))
  await api('POST', '/admin/photos', file)
  expect(received).toHaveBeenCalledWith(file)
})

test('uses the customer access for an order', async () => {
  const { calls } = expiredAccess('customer', { 'POST /orders': { body: { code: 'DEMO-ABCDEFGH' } } })
  await api('POST', '/orders', { forAccount: true })
  expect(calls).toEqual(['POST /orders', 'refresh', 'POST /orders'])
})

test('renews once for several requests at the same moment, and again later', async () => {
  const { server, calls } = expiredAccess('customer', {
    'GET /customer/account': { body: 1 },
    'GET /customer/orders?page=1': { body: 2 },
  })
  expect(await Promise.all([api('GET', '/customer/account'), api('GET', '/customer/orders?page=1')])).toEqual([1, 2])
  expect(calls.filter((call) => call === 'refresh')).toHaveLength(1)

  let expired = true
  server['GET /customer/account'] = () => (expired ? signInRequired : { body: 3 })
  server['POST /customer/session/refresh'] = () => {
    expired = false
    return renewed
  }
  expect(await api('GET', '/customer/account')).toBe(3)
})

test('reports the end of the sign-in once when access cannot be renewed', async () => {
  fakeServer({ 'GET /customer/account': signInRequired })
  await expect(api('GET', '/customer/account')).rejects.toMatchObject({ code: 'SIGN_IN_REQUIRED' })
  expect(onSignedOut).toHaveBeenCalledTimes(1)
})

test('does not try forever', async () => {
  const refused = vi.fn(() => signInRequired)
  fakeServer({ 'GET /admin/settings': refused, 'POST /admin/session/refresh': renewed })
  await expect(api('GET', '/admin/settings')).rejects.toBeInstanceOf(ApiError)
  expect(refused).toHaveBeenCalledTimes(2)
  expect(onSignedOut).toHaveBeenCalledTimes(1)
})

test.each([
  ['a server error', { status: 502, body: 'Bad gateway' }, 'INTERNAL_ERROR'],
  [
    'a lost connection',
    () => {
      throw new TypeError('Failed to fetch')
    },
    'NETWORK',
  ],
])('signs nobody out because of %s while renewing', async (_, answer, code) => {
  fakeServer({ 'GET /customer/account': signInRequired, 'POST /customer/session/refresh': answer })
  await expect(api('GET', '/customer/account')).rejects.toMatchObject({ code })
  expect(onSignedOut).not.toHaveBeenCalled()
})

test('does not renew after a wrong password', async () => {
  const refresh = vi.fn(() => renewed)
  fakeServer({ 'POST /customer/session': failure(401, 'SIGN_IN_FAILED'), 'POST /customer/session/refresh': refresh })
  await expect(api('POST', '/customer/session', {})).rejects.toMatchObject({ code: 'SIGN_IN_FAILED' })
  expect(refresh).not.toHaveBeenCalled()
})
