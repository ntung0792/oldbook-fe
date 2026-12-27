import { afterEach, expect, test, vi } from 'vitest'
import { api, ApiError } from './api.ts'
import { errorMessage, fieldMessage } from './messages.ts'

const answer = (body: string | null, status: number) =>
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(body, { status })))

const failure = () => api('GET', '/books').catch((error: unknown) => error)

afterEach(() => vi.unstubAllGlobals())

test('sends and reads JSON, with the value that protects against other sites', async () => {
  document.cookie = 'XSRF-TOKEN=abc-123'
  answer('{"id":1}', 200)
  expect(await api('POST', '/books', { title: 'Số đỏ' })).toEqual({ id: 1 })
  expect(fetch).toHaveBeenCalledWith('/api/books', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-XSRF-TOKEN': 'abc-123' },
    body: '{"title":"Số đỏ"}',
  })
})

test('accepts an empty answer', async () => {
  answer(null, 204)
  expect(await api('DELETE', '/books/1')).toBeUndefined()
})

test('turns error codes into Vietnamese messages', async () => {
  answer('{"code":"INVALID_INPUT","fields":[{"field":"title","code":"REQUIRED"}]}', 400)
  const error = await failure()
  expect(error).toBeInstanceOf(ApiError)
  expect(errorMessage(error)).toBe('Có mục cần sửa trước khi tiếp tục.')
  expect(fieldMessage(error, 'title')).toBe('Mục này không được để trống.')
  expect(fieldMessage(error, 'price')).toBeUndefined()
})

test('never shows technical details', async () => {
  answer('<html>502 Bad Gateway</html>', 502)
  expect(errorMessage(await failure())).toBe('Có lỗi xảy ra. Vui lòng thử lại sau.')
  answer('{"code":"SOMETHING_NEW","fields":[]}', 409)
  expect(errorMessage(await failure())).toBe('Có lỗi xảy ra. Vui lòng thử lại sau.')
})

test('explains a lost connection', async () => {
  vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')))
  expect(errorMessage(await failure())).toBe('Không kết nối được. Hãy kiểm tra mạng rồi thử lại.')
})
