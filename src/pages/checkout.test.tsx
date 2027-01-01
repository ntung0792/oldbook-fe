import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { beforeEach, expect, test, vi } from 'vitest'
import { App } from '../App.tsx'
import { StoreProvider } from '../components/StoreProvider.tsx'
import { removeFromCart, setQuantity } from '../lib/cart.ts'
import { fillIn as prefill, normalizePhone } from '../lib/checkout.ts'
import { testStore, failure, fakeServer } from '../test-server.ts'

const books = {
  1: { id: 1, title: 'Nhà giả kim', author: 'Paulo Coelho', condition: 'GOOD', price: 55000, coverUrl: '/photos/a.jpg' },
  2: { id: 2, title: 'Mắt biếc', author: 'Nguyễn Nhật Ánh', condition: 'LIKE_NEW', price: 62000, coverUrl: '/photos/b.jpg' },
}

/** The number of copies that the store has, by book. */
let stock: Record<number, number>
/** The server delivers for free from this amount. */
let freeFrom: number
let store = { ...testStore, checkoutOpen: true, deliveryFee: 30000 as number | undefined, phone: '0900000000' }

const checkCart = (body: unknown) => {
  const { items } = body as { items: { bookId: 1 | 2; quantity: number }[] }
  const subtotal = items.reduce((sum, { bookId, quantity }) => sum + books[bookId].price * quantity, 0)
  const free = subtotal >= freeFrom
  return {
    body: {
      items: items.map(({ bookId }) => ({ bookId, available: stock[bookId], book: books[bookId] })),
      subtotal,
      deliveryFee: free ? 0 : store.deliveryFee,
      freeDeliveryFrom: free ? freeFrom : undefined,
      checkoutOpen: store.checkoutOpen,
      maxCopies: 10,
      tooManyCopies: false,
    },
  }
}

function open(path: string, answers: Parameters<typeof fakeServer>[0] = {}) {
  const server = fakeServer({ 'GET /store': { body: store }, 'POST /cart/check': checkCart, ...answers })
  render(
    <MemoryRouter initialEntries={[path]}>
      <StoreProvider>
        <App />
      </StoreProvider>
    </MemoryRouter>,
  )
  return server
}

beforeEach(() => {
  removeFromCart(1, 2)
  stock = { 1: 1, 2: 3 }
  freeFrom = 500000
  store = { ...testStore, checkoutOpen: true, deliveryFee: 30000, phone: '0900000000' }
})

const button = (name: string) => screen.getByRole('button', { name })

async function fillIn({ phone = '0900 000 123' } = {}) {
  await userEvent.type(await screen.findByLabelText('Họ tên người nhận'), 'Nguyễn Thị Mẫu')
  await userEvent.type(screen.getByLabelText('Số điện thoại'), phone)
  await userEvent.selectOptions(screen.getByLabelText('Tỉnh hoặc thành phố'), 'Thành phố Hồ Chí Minh')
  await userEvent.type(screen.getByLabelText('Phường hoặc xã'), 'Phường Bến Thành')
  await userEvent.type(screen.getByLabelText('Số nhà, tên đường'), '12 Đường Mẫu')
  await userEvent.click(screen.getByLabelText(/Chuyển khoản ngân hàng/))
  await userEvent.click(button('Xem lại đơn hàng'))
}

/** Opens the second step with both books in the cart. */
async function review(answers: Parameters<typeof fakeServer>[0]) {
  setQuantity(1, 'Nhà giả kim', 1)
  setQuantity(2, 'Mắt biếc', 1)
  const server = open('/dat-hang', answers)
  await fillIn()
  await screen.findByRole('heading', { name: 'Xem lại và đặt hàng' })
  return server
}

test('adds a book to the cart, up to the number of copies', async () => {
  const page = { ...books[1], category: 'Văn học', quantity: 2, photos: [{ smallUrl: '/s.jpg', largeUrl: '/l.jpg' }] }
  open('/sach/1', { 'GET /books/1': { body: page } })
  await userEvent.click(await screen.findByRole('button', { name: 'Thêm vào giỏ' }))
  expect(screen.getByRole('link', { name: 'Giỏ hàng 1' })).toBeInTheDocument()
  await userEvent.click(button('Thêm vào giỏ'))
  expect(screen.getByText(/Trong giỏ có 2 cuốn/)).toBeInTheDocument()
  expect(button('Thêm vào giỏ')).toBeDisabled()
  expect(JSON.parse(localStorage.getItem('cart')!)).toEqual([{ bookId: 1, title: 'Nhà giả kim', quantity: 2 }])
})

test('changes quantities and shows the total', async () => {
  setQuantity(1, 'Nhà giả kim', 1)
  setQuantity(2, 'Mắt biếc', 1)
  open('/gio-hang')
  const second = within(await screen.findByRole('group', { name: 'Số lượng Mắt biếc' }))
  expect(screen.getByRole('row', { name: /Tổng cộng/ })).toHaveTextContent('147.000 ₫')
  await userEvent.click(second.getByRole('button', { name: 'Thêm một cuốn' }))
  expect(screen.getByRole('row', { name: /Tổng cộng/ })).toHaveTextContent('209.000 ₫')
  expect(screen.getByText('Chỉ còn 1 cuốn')).toBeInTheDocument()
  expect(screen.getByText(/Sách trong giỏ chưa được giữ/)).toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'Tiến hành đặt hàng' })).toHaveAttribute('href', '/dat-hang')
})

test('explains free delivery from the first step to the last, and says nothing below the amount', async () => {
  freeFrom = 170000
  setQuantity(1, 'Nhà giả kim', 1)
  setQuantity(2, 'Mắt biếc', 1)
  const post = vi.fn(() => ({ status: 201, body: { code: 'X' } }))
  open('/gio-hang', { 'POST /orders': post, 'GET /orders/X/confirmation': failure(404, 'NOT_FOUND') })
  const message = 'Miễn phí ship cho đơn hàng từ 170.000 ₫'
  const fee = () => screen.getByRole('row', { name: /Phí giao hàng/ })
  const more = within(await screen.findByRole('group', { name: 'Số lượng Mắt biếc' }))
  expect(fee()).toHaveTextContent('30.000 ₫')
  expect(screen.queryByText(/Miễn phí ship/)).not.toBeInTheDocument()

  await userEvent.click(more.getByRole('button', { name: 'Thêm một cuốn' }))
  expect(await screen.findByText(message)).toBeInTheDocument()
  expect(screen.getByRole('row', { name: /Tổng cộng/ })).toHaveTextContent('179.000 ₫')
  await userEvent.click(screen.getByRole('link', { name: 'Tiến hành đặt hàng' }))
  expect(await screen.findByText(message)).toBeInTheDocument()
  await fillIn()
  expect(await screen.findByRole('heading', { name: 'Xem lại và đặt hàng' })).toBeInTheDocument()
  expect(fee()).toHaveTextContent(message)
  await userEvent.click(button('Đặt hàng'))
  await waitFor(() => expect(post).toHaveBeenCalledWith(expect.objectContaining({ deliveryFee: 0 })))
})

test('asks to remove a sold book before checkout', async () => {
  stock[1] = 0
  setQuantity(1, 'Nhà giả kim', 1)
  setQuantity(2, 'Mắt biếc', 1)
  open('/gio-hang')
  expect(await screen.findByText('Xóa “Nhà giả kim” khỏi giỏ để đặt hàng.')).toBeInTheDocument()
  expect(button('Tiến hành đặt hàng')).toBeDisabled()
  expect(screen.getByRole('row', { name: /Tiền sách/ })).toHaveTextContent('62.000 ₫')
  await userEvent.click(button('Xóa khỏi giỏ: Nhà giả kim'))
  expect(screen.getByRole('link', { name: 'Tiến hành đặt hàng' })).toBeInTheDocument()
  await userEvent.click(button('Xóa khỏi giỏ: Mắt biếc'))
  expect(screen.getByRole('heading', { name: 'Giỏ hàng đang trống' })).toBeInTheDocument()
  for (const link of screen.getAllByRole('link', { name: 'Quay lại' })) expect(link).toHaveAttribute('href', '/')
})

test('asks to lower a quantity that is no longer available', async () => {
  stock[2] = 1
  setQuantity(2, 'Mắt biếc', 3)
  open('/gio-hang')
  expect(await screen.findByText('Giảm số lượng “Mắt biếc” để đặt hàng.')).toBeInTheDocument()
  await userEvent.click(button('Bớt một cuốn'))
  expect(screen.getByRole('link', { name: 'Tiến hành đặt hàng' })).toBeInTheDocument()
})

test('sends orders above 10 copies to the store', async () => {
  stock[2] = 20
  setQuantity(2, 'Mắt biếc', 11)
  open('/gio-hang')
  expect(await screen.findByText(/tối đa 10 cuốn.*0900 000 000/)).toBeInTheDocument()
  expect(button('Tiến hành đặt hàng')).toBeDisabled()
})

test('explains mistakes next to the fields and keeps everything entered', async () => {
  setQuantity(1, 'Nhà giả kim', 1)
  open('/dat-hang')
  expect(await screen.findByLabelText('Họ tên người nhận')).toBeInTheDocument()
  await userEvent.click(button('Xem lại đơn hàng'))
  expect(screen.getByRole('alert')).toHaveTextContent('Có 6 mục cần sửa trước khi tiếp tục.')
  expect(screen.getByLabelText('Họ tên người nhận')).toHaveFocus()
  expect(screen.getByRole('radiogroup')).toHaveAccessibleDescription('Chọn cách thanh toán.')

  await fillIn({ phone: '0900 000' })
  expect(screen.getByRole('alert')).toHaveTextContent('Có 1 mục cần sửa trước khi tiếp tục.')
  expect(screen.getByLabelText('Số điện thoại')).toHaveAccessibleDescription(
    'Số di động phải có 10 chữ số và bắt đầu bằng 03, 05, 07, 08 hoặc 09.',
  )
  expect(screen.getByLabelText('Phường hoặc xã')).toHaveValue('Phường Bến Thành')
})

test('orders exactly what was reviewed, then empties the cart', async () => {
  const sent: Record<string, unknown>[] = []
  await review({
    'POST /orders': (body) => {
      sent.push(body as Record<string, unknown>)
      return { status: 201, body: { code: '7KQ4M9XT' } }
    },
    'GET /orders/7KQ4M9XT/confirmation': {
      body: {
        code: '7KQ4M9XT',
        placedAt: '2026-12-27T02:14:00Z',
        items: [{ title: 'Nhà giả kim', condition: 'GOOD', price: 55000, quantity: 1 }],
        subtotal: 55000,
        deliveryFee: 30000,
        total: 85000,
        paymentMethod: 'BANK_TRANSFER',
        bank: { bankName: 'Ngân hàng Mẫu', accountNumber: '0000 0000 0000', accountHolder: 'NGUYEN THI MAU', qrCode: 'data:image/png;base64,x' },
      },
    },
  })
  expect(screen.getByText('12 Đường Mẫu, Phường Bến Thành, Thành phố Hồ Chí Minh')).toBeInTheDocument()
  expect(screen.getByRole('row', { name: /Tổng cộng/ })).toHaveTextContent('147.000 ₫')
  await userEvent.dblClick(button('Đặt hàng'))

  expect(await screen.findByRole('heading', { name: 'Đã đặt hàng' })).toBeInTheDocument()
  expect(screen.getAllByText('7KQ4M9XT')).toHaveLength(2)
  expect(screen.getByRole('img', { name: 'Mã QR để chuyển khoản' })).toHaveAttribute('src', 'data:image/png;base64,x')
  expect(screen.getByRole('link', { name: 'Lưu ảnh mã QR' })).toHaveAttribute('download', 'ma-qr.png')
  expect(screen.getByRole('link', { name: 'Giỏ hàng' })).toBeInTheDocument()
  // The double click never sent a different key, so the server creates one order.
  expect(new Set(sent.map((order) => order.idempotencyKey)).size).toBe(1)
  expect(sent[0]).toMatchObject({
    phone: '0900000123',
    paymentMethod: 'BANK_TRANSFER',
    deliveryFee: 30000,
    items: [
      { bookId: 1, quantity: 1, price: 55000 },
      { bookId: 2, quantity: 1, price: 62000 },
    ],
  })
  // Nothing personal stays behind.
  expect(JSON.stringify({ ...localStorage, ...sessionStorage })).not.toMatch(/Mẫu|0900/)
})

test('asks for an email address only when the store sends emails', async () => {
  setQuantity(1, 'Nhà giả kim', 1)
  open('/dat-hang')
  await screen.findByLabelText('Họ tên người nhận')
  expect(screen.queryByLabelText(/Email/)).not.toBeInTheDocument()
  expect(screen.getByText(/Tiệm chỉ dùng/)).toHaveTextContent('tên, số điện thoại và địa chỉ')
})

test('checks the optional email address and sends it with the order', async () => {
  store = { ...store, emailsOn: true }
  setQuantity(1, 'Nhà giả kim', 1)
  const place = vi.fn((_sent: unknown) => failure(500, 'INTERNAL_ERROR'))
  open('/dat-hang', { 'POST /orders': place })
  const email = await screen.findByLabelText('Email (không bắt buộc)')
  expect(email).toHaveAccessibleDescription(/báo khi đơn được xác nhận, được giao hoặc bị hủy/)
  await userEvent.type(email, 'mau@example')
  await fillIn()
  expect(email).toHaveAccessibleDescription('Email chưa đúng. Hãy sửa hoặc để trống.')
  expect(email).toHaveFocus()
  await userEvent.type(email, '.com{Enter}')
  expect(await screen.findByText('mau@example.com')).toBeInTheDocument()
  await userEvent.click(button('Đặt hàng'))
  await waitFor(() => expect(place).toHaveBeenCalled())
  expect(place.mock.calls[0]).toMatchObject([{ email: 'mau@example.com' }])
})

test('asks for the email address in a tab that was open before the store sent emails', async () => {
  setQuantity(1, 'Nhà giả kim', 1)
  open('/gio-hang', {
    'GET /store': () => ({ body: store }),
    'GET /customer/session': { body: { signedIn: true } },
    'GET /customer/account': { body: { name: 'Nguyễn Thị Mẫu', google: { email: 'mau@example.com' } } },
  })
  const checkout = await screen.findByRole('link', { name: 'Tiến hành đặt hàng' })
  store = { ...store, emailsOn: true }
  await userEvent.click(checkout)
  expect(await screen.findByLabelText(/Email/)).toHaveValue('mau@example.com')
})

test('keeps the page open when the store settings cannot be loaded again', async () => {
  setQuantity(1, 'Nhà giả kim', 1)
  const server = open('/gio-hang')
  const checkout = await screen.findByRole('link', { name: 'Tiến hành đặt hàng' })
  const failed = vi.fn(() => failure(500, 'INTERNAL_ERROR'))
  server['GET /store'] = failed
  await userEvent.click(checkout)
  await userEvent.type(await screen.findByLabelText('Họ tên người nhận'), 'Mẫu')
  expect(failed).toHaveBeenCalled()
  expect(screen.getByLabelText('Họ tên người nhận')).toHaveValue('Mẫu')
})

test('fills in the email address of Google, but not again after the customer removed it', async () => {
  store = { ...store, emailsOn: true }
  setQuantity(1, 'Nhà giả kim', 1)
  open('/dat-hang', {
    'GET /customer/session': { body: { signedIn: true } },
    'GET /customer/account': { body: { name: 'Nguyễn Thị Mẫu', google: { email: 'mau@example.com' } } },
  })
  const email = await screen.findByLabelText(/Email/)
  expect(email).toHaveValue('mau@example.com')
  await userEvent.clear(email)
  await userEvent.click(screen.getByRole('link', { name: /Giỏ hàng/ }))
  await userEvent.click(await screen.findByRole('link', { name: 'Tiến hành đặt hàng' }))
  expect(await screen.findByLabelText(/Email/)).toHaveValue('')
})

test('goes back step by step without losing anything', async () => {
  await review({})
  await userEvent.click(screen.getByRole('link', { name: 'Quay lại' }))
  expect(await screen.findByLabelText('Họ tên người nhận')).toHaveValue('Nguyễn Thị Mẫu')
  await userEvent.clear(screen.getByLabelText('Số nhà, tên đường'))
  await userEvent.type(screen.getByLabelText('Số nhà, tên đường'), '34 Đường Khác')
  await userEvent.click(screen.getByRole('link', { name: 'Quay lại' }))
  expect(await screen.findByRole('heading', { name: 'Giỏ hàng' })).toBeInTheDocument()
  await userEvent.click(screen.getByRole('link', { name: 'Tiến hành đặt hàng' }))
  expect(await screen.findByLabelText('Số nhà, tên đường')).toHaveValue('34 Đường Khác')
  expect(screen.getByLabelText(/Chuyển khoản ngân hàng/)).toBeChecked()
})

test('asks to review a changed price and fee before ordering again', async () => {
  const server = await review({
    'POST /orders': {
      status: 409,
      body: { code: 'PRICE_CHANGED', fields: [], details: { prices: [{ bookId: 1, price: 60000 }], deliveryFee: 35000 } },
    },
  })
  await userEvent.click(button('Đặt hàng'))
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'Giá đã thay đổi, đơn hàng chưa được tạo.“Nhà giả kim” đổi từ 55.000 ₫ thành 60.000 ₫. ' +
      'Phí giao hàng đổi từ 30.000 ₫ thành 35.000 ₫. Hãy xem lại tổng cộng trước khi đặt.',
  )
  expect(screen.getByRole('row', { name: /Tổng cộng/ })).toHaveTextContent('157.000 ₫')

  const accepted = vi.fn(() => ({ status: 201, body: { code: 'X' } }))
  server['POST /orders'] = accepted
  server['GET /orders/X/confirmation'] = failure(404, 'NOT_FOUND')
  await userEvent.click(button('Đồng ý giá mới và đặt hàng'))
  await waitFor(() => expect(accepted).toHaveBeenCalled())
  expect(accepted.mock.calls[0]).toMatchObject([{ deliveryFee: 35000, items: [{ price: 60000 }, { price: 62000 }] }])
})

test('removes the message when a new price ends the free delivery', async () => {
  freeFrom = 100000
  await review({
    'POST /orders': {
      status: 409,
      body: { code: 'PRICE_CHANGED', fields: [], details: { prices: [{ bookId: 1, price: 30000 }], deliveryFee: 30000 } },
    },
  })
  expect(screen.getByText('Miễn phí ship cho đơn hàng từ 100.000 ₫')).toBeInTheDocument()
  await userEvent.click(button('Đặt hàng'))
  expect(await screen.findByRole('alert')).toHaveTextContent('Phí giao hàng đổi từ 0 ₫ thành 30.000 ₫')
  expect(screen.queryByText(/Miễn phí ship/)).not.toBeInTheDocument()
  expect(screen.getByRole('row', { name: /Tổng cộng/ })).toHaveTextContent('122.000 ₫')
})

test('names a book that was just sold, and keeps the delivery details', async () => {
  await review({
    'POST /orders': {
      status: 409,
      body: { code: 'BOOK_UNAVAILABLE', fields: [], details: { books: [{ bookId: 1, available: 0 }] } },
    },
  })
  await userEvent.click(button('Đặt hàng'))
  expect(await screen.findByRole('alert')).toHaveTextContent('“Nhà giả kim” vừa được người khác mua.')
  stock[1] = 0
  await userEvent.click(screen.getByRole('link', { name: 'Xem lại giỏ hàng' }))
  await userEvent.click(await screen.findByRole('button', { name: 'Xóa khỏi giỏ: Nhà giả kim' }))
  await userEvent.click(screen.getByRole('link', { name: 'Tiến hành đặt hàng' }))
  expect(await screen.findByLabelText('Họ tên người nhận')).toHaveValue('Nguyễn Thị Mẫu')
  expect(screen.getByLabelText('Tỉnh hoặc thành phố')).toHaveValue('Thành phố Hồ Chí Minh')
  expect(screen.getByLabelText(/Chuyển khoản ngân hàng/)).toBeChecked()
})

test.each([
  ['TOO_MANY_NEW_ORDERS', 429, 'Chưa thể đặt thêm đơn', /đang có 3 đơn chờ xác nhận/],
  ['TOO_MANY_ORDERS', 429, 'Chưa thể đặt thêm đơn', /5 đơn trong một giờ/],
  ['CHECKOUT_CLOSED', 409, 'Tạm chưa nhận đơn', /chưa thể nhận đơn/],
  ['PAYMENT_METHOD_UNAVAILABLE', 409, 'Xem lại và đặt hàng', /không còn nhận cách thanh toán này/],
])('explains the refusal %s', async (code, status, title, text) => {
  await review({ 'POST /orders': failure(status, code) })
  await userEvent.click(button('Đặt hàng'))
  expect(await screen.findByRole('alert')).toHaveTextContent(text)
  expect(screen.getByRole('heading', { level: 1, name: title })).toBeInTheDocument()
})

test('closes checkout while the store has no delivery fee', async () => {
  store = { ...store, checkoutOpen: false, deliveryFee: undefined }
  setQuantity(1, 'Nhà giả kim', 1)
  open('/dat-hang')
  expect(await screen.findByRole('heading', { name: 'Tạm chưa nhận đơn' })).toBeInTheDocument()
})

test('returns to the first step without delivery details, and to the cart without books', async () => {
  setQuantity(1, 'Nhà giả kim', 1)
  open('/dat-hang/xem-lai')
  expect(await screen.findByRole('heading', { name: 'Thông tin nhận hàng' })).toBeInTheDocument()
  removeFromCart(1)
  expect(await screen.findByRole('heading', { name: 'Giỏ hàng đang trống' })).toBeInTheDocument()
})

test.each([
  ['PAID', 'Đã thanh toán.', /không còn chờ chuyển khoản/],
  ['UNPAID', /không còn chờ chuyển khoản/, 'Đã thanh toán.'],
])('says what happened to a bank transfer that nobody waits for: %s', async (paymentStatus, shown, hidden) => {
  const order = { code: 'X', placedAt: '2026-12-27T02:14:00Z', items: [], subtotal: 0, deliveryFee: 0, total: 0 }
  open('/don-hang/X', { 'GET /orders/X/confirmation': { body: { ...order, paymentMethod: 'BANK_TRANSFER', paymentStatus } } })
  expect(await screen.findByText(shown)).toBeInTheDocument()
  expect(screen.queryByText(hidden)).not.toBeInTheDocument()
  expect(screen.queryByText(/Hãy lưu mã này/)).not.toBeInTheDocument()
})

test('sends another browser to order lookup', async () => {
  open('/don-hang/7KQ4M9XT', { 'GET /orders/7KQ4M9XT/confirmation': failure(404, 'NOT_FOUND') })
  expect(await screen.findByRole('link', { name: 'Tra cứu đơn hàng' })).toHaveAttribute('href', '/tra-cuu')
})

test('fills in the email address of Google after a guest signed in', () => {
  const account = { name: 'Nguyễn Thị Mẫu', emailVerified: false, google: { email: 'mau@example.com' } }
  const asGuest = { recipientName: '', phone: '', province: '', ward: '', street: '', deliveryNote: '', paymentMethod: '' }
  expect(prefill(asGuest, account).email).toBe('mau@example.com')
  expect(prefill({ ...asGuest, email: 'khac@example.com' }, account).email).toBe('khac@example.com')
})

test('fills in the verified address first, then the one that waits', () => {
  const account = { name: 'Mẫu', email: 'cu@example.com', pendingEmail: 'moi@example.com', google: { email: 'g@example.com' } }
  expect(prefill(undefined, { ...account, emailVerified: true }).email).toBe('cu@example.com')
  expect(prefill(undefined, { ...account, emailVerified: false }).email).toBe('moi@example.com')
})

test('fills in the contact number of a Google account', () => {
  expect(prefill(undefined, { name: 'Mẫu', emailVerified: false, contactPhone: '0900000123' }).phone).toBe('0900 000 123')
})

test('understands every phone format', () => {
  for (const phone of ['0900000123', '0900 000 123', '0900.000.123', '+84 900 000 123', '+84\u00a0900\u00a0000\u00a0123']) {
    expect(normalizePhone(phone)).toBe('0900000123')
  }
})

test('tries again when the cart could not be checked', async () => {
  setQuantity(1, 'Nhà giả kim', 1)
  const server = open('/gio-hang', { 'POST /cart/check': failure(500, 'UNEXPECTED') })
  const retry = await screen.findByRole('button', { name: 'Thử lại' })
  server['POST /cart/check'] = checkCart
  await userEvent.click(retry)
  expect(await screen.findByRole('link', { name: 'Tiến hành đặt hàng' })).toBeInTheDocument()
})

test('shows the order as one line that opens, in the first step on a phone', async () => {
  vi.stubGlobal('matchMedia', () => ({ matches: true, addEventListener() {}, removeEventListener() {} }))
  setQuantity(1, 'Nhà giả kim', 1)
  open('/dat-hang')
  const line = (await screen.findByText(/^Đơn hàng, 1 tựa sách/)).closest('summary')!
  expect(line).toHaveTextContent('85.000 ₫')
  // The same books and amounts are not repeated below the form.
  expect(screen.getAllByText(/Nhà giả kim/)).toHaveLength(1)
  expect(line.closest('details')).not.toHaveAttribute('open')
})
