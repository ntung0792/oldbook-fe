import { act, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, useLocation } from 'react-router'
import { beforeEach, expect, test, vi } from 'vitest'
import { StoreContext, type Store } from '../lib/store.ts'
import { failure, fakeServer, testStore } from '../test-server.ts'
import { Corner } from './Chat.tsx'

const book = { id: 7, title: 'Hoàng tử bé', author: 'Saint-Exupéry', condition: 'GOOD', price: 45000, coverUrl: '/photos/a.jpg' }
const answer = (text: string, books: unknown[] = []) => ({ body: { answer: text, books } })

let phone = false

beforeEach(() => {
  sessionStorage.clear()
  phone = false
  vi.stubGlobal('matchMedia', () => ({ matches: phone }))
  // jsdom has no dialogs.
  function show(this: HTMLDialogElement) {
    this.open = true
  }
  HTMLDialogElement.prototype.show = vi.fn(show)
  HTMLDialogElement.prototype.showModal = vi.fn(show)
  HTMLDialogElement.prototype.close = function () {
    this.open = false
  }
})

const Address = () => <output data-testid="address">{useLocation().pathname}</output>

function page(store: Partial<Store> = {}) {
  return render(
    <StoreContext value={{ store: { ...testStore, chatOn: true, phone: '0900000000', ...store }, reload: () => {} }}>
      <MemoryRouter>
        <Corner />
        <Address />
      </MemoryRouter>
    </StoreContext>,
  )
}

const openButton = () => screen.getByRole('button', { name: 'Chat với trợ lý AI' })
const field = () => screen.getByRole('textbox', { name: 'Câu hỏi' })
const talk = () => screen.getByRole('log')
const ask = (text: string) => userEvent.type(field(), `${text}{Enter}`)

/** An answer that arrives when the test says so. */
function later() {
  let resolve!: (response: Response) => void
  const promise = new Promise<Response>((r) => (resolve = r))
  return { promise, resolve }
}

test('has no chat button when the chat is off', () => {
  page({ chatOn: false })
  expect(screen.queryByRole('button', { name: 'Chat với trợ lý AI' })).not.toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Lên đầu trang' })).toBeInTheDocument()
})

test('opens beside the page, and closes with Escape', async () => {
  page()
  await userEvent.click(openButton())
  const dialog = screen.getByRole('dialog', { name: 'Trợ lý AI' })
  expect(dialog).toHaveTextContent('Trợ lý AI, có thể trả lời sai. Vui lòng không nhập thông tin cá nhân.')
  expect(HTMLDialogElement.prototype.showModal).not.toHaveBeenCalled()
  expect(field()).toHaveFocus()
  await userEvent.keyboard('{Escape}')
  expect(dialog).not.toBeInTheDocument()
  expect(openButton()).toHaveFocus()
})

test('covers the page on a phone, and gives way to a book', async () => {
  phone = true
  fakeServer({ 'POST /chat': answer('Có một cuốn.', [book]) })
  page()
  await userEvent.click(openButton())
  expect(HTMLDialogElement.prototype.showModal).toHaveBeenCalled()
  await ask('Có Hoàng tử bé không?')
  await userEvent.click(await screen.findByRole('link', { name: /Hoàng tử bé/ }))
  expect(screen.getByTestId('address')).toHaveTextContent('/sach/7')
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
})

test('answers with books that open, and stays open beside them', async () => {
  fakeServer({ 'POST /chat': answer('Dòng một\n<b>Dòng hai</b>', [book]) })
  page()
  await userEvent.click(openButton())
  await ask('Có Hoàng tử bé không?')
  const link = await screen.findByRole('link', { name: /Hoàng tử bé/ })
  expect(link).toHaveTextContent('Hoàng tử béSaint-Exupéry45.000 ₫Tốt')
  // Plain text, never HTML.
  expect(screen.getByText(/Dòng một/)).toHaveTextContent('Dòng một <b>Dòng hai</b>')
  expect(field()).toHaveValue('')
  await userEvent.click(link)
  expect(screen.getByTestId('address')).toHaveTextContent('/sach/7')
  expect(screen.getByRole('dialog')).toBeInTheDocument()
})

test('starts with example questions, and waits for one answer at a time', async () => {
  const reply = later()
  const send = vi.fn(() => reply.promise)
  vi.stubGlobal('fetch', send)
  page()
  await userEvent.click(openButton())
  expect(screen.queryByRole('button', { name: 'Xóa cuộc trò chuyện' })).not.toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: 'Đặt hàng như thế nào?' }))
  expect(talk()).toHaveTextContent('Bạn hỏi: Đặt hàng như thế nào?Đang tìm câu trả lời')
  expect(talk()).toHaveFocus()
  expect(screen.queryByRole('button', { name: 'Có những cách thanh toán nào?' })).not.toBeInTheDocument()
  expect(screen.getByText(/Chưa hài lòng/)).toBeInTheDocument()

  // The next question stays in the field until the answer is there.
  await ask('Còn gì nữa?')
  expect(field()).toHaveValue('Còn gì nữa?')
  expect(send).toHaveBeenCalledTimes(1)
  await act(async () => reply.resolve(new Response(JSON.stringify(answer('Bạn thêm sách vào giỏ.').body))))
  expect(await screen.findByText(/Bạn thêm sách vào giỏ/)).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: 'Gửi' }))
  expect(send).toHaveBeenCalledTimes(2)
})

test('ignores an answer that arrives after the conversation was cleared', async () => {
  const reply = later()
  vi.stubGlobal('fetch', () => reply.promise)
  page()
  await userEvent.click(openButton())
  await ask('Có sách gì?')
  await userEvent.click(screen.getByRole('button', { name: 'Xóa cuộc trò chuyện' }))
  await act(async () => reply.resolve(new Response(JSON.stringify(answer('Quá muộn').body))))
  expect(talk()).toHaveTextContent('Chào bạn!')
  expect(talk()).not.toHaveTextContent('Quá muộn')
})

test('sends the last four turns, and keeps the conversation in this tab', async () => {
  const post = vi.fn(() => answer('Trả lời', [book]))
  fakeServer({ 'POST /chat': post })
  const { unmount } = page()
  await userEvent.click(openButton())
  for (let i = 1; i <= 5; i++) {
    await ask(`Câu ${i}`)
    await waitFor(() => expect(screen.getAllByText('Trả lời')).toHaveLength(i))
  }
  unmount()
  page()
  await userEvent.click(openButton())
  expect(screen.getByText('Câu 1')).toBeInTheDocument()
  await ask('Câu 6')
  await waitFor(() => expect(post).toHaveBeenCalledTimes(6))
  expect(post).toHaveBeenLastCalledWith({
    question: 'Câu 6',
    history: [2, 3, 4, 5].map((i) => ({ question: `Câu ${i}`, answer: 'Trả lời', bookIds: [7] })),
  })

  await userEvent.click(screen.getByRole('button', { name: 'Xóa cuộc trò chuyện' }))
  expect(talk()).toHaveTextContent('Chào bạn!')
  expect(sessionStorage.getItem('chat')).toBe('[]')
})

test('works when the saved conversation is damaged', async () => {
  sessionStorage.setItem('chat', '{"a"')
  page()
  await userEvent.click(openButton())
  expect(talk()).toHaveTextContent('Chào bạn!')
})

test('explains every error, and asks again', async () => {
  const answers = fakeServer({ 'POST /chat': failure(503, 'CHAT_UNAVAILABLE') })
  // The owner can write the number with spaces.
  page({ phone: '0900 000 000' })
  await userEvent.click(openButton())
  await ask('Có sách gì?')
  expect(await screen.findByRole('alert')).toHaveTextContent('Hệ thống chat đang gặp sự cố. Vui lòng liên hệ 0900 000 000 để được tư vấn.')
  // In the message and in the contact note.
  const phones = screen.getAllByRole('link', { name: '0900 000 000' })
  expect(phones.map((link) => link.getAttribute('href'))).toEqual(['tel:0900000000', 'tel:0900000000'])

  answers['POST /chat'] = answer('Có nhiều sách.')
  await userEvent.click(screen.getByRole('button', { name: 'Thử lại' }))
  expect(await screen.findByText('Có nhiều sách.')).toBeInTheDocument()
  expect(screen.queryByRole('alert')).not.toBeInTheDocument()

  answers['POST /chat'] = failure(429, 'TOO_MANY_ATTEMPTS')
  await ask('Nữa?')
  expect(await screen.findByRole('alert')).toHaveTextContent('Bạn đã hỏi khá nhiều. Vui lòng thử lại sau.')
  expect(screen.queryByRole('button', { name: 'Thử lại' })).not.toBeInTheDocument()

  answers['POST /chat'] = failure(400, 'INVALID_INPUT', [{ field: 'question', code: 'LENGTH' }])
  await ask('Nữa?')
  await waitFor(() => expect(field()).toHaveAccessibleDescription('Câu hỏi chưa phù hợp. Hãy viết lại, tối đa 500 ký tự.'))
})

test('mentions no phone number when the store has none', async () => {
  fakeServer({ 'POST /chat': failure(502, 'INTERNAL_ERROR') })
  page({ phone: undefined })
  await userEvent.click(openButton())
  await ask('Có sách gì?')
  expect(await screen.findByRole('alert')).toHaveTextContent('Hệ thống chat đang gặp sự cố. Vui lòng thử lại sau.')
  expect(screen.queryByText(/Chưa hài lòng/)).not.toBeInTheDocument()
})
