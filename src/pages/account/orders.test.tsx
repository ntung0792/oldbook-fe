import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { beforeEach, expect, test, vi } from 'vitest'
import { App } from '../../App.tsx'
import { StoreProvider } from '../../components/StoreProvider.tsx'
import { removeFromCart, setQuantity } from '../../lib/cart.ts'
import { demoStore, failure, fakeServer } from '../../test-server.ts'

const code = 'DEMO-7KQ4M9XT'
const book = { title: 'Nhà giả kim', condition: 'GOOD', price: 55000, quantity: 1 }
const row = {
  code,
  placedAt: '2026-12-27T02:14:00Z',
  items: [book, { ...book, title: 'Mắt biếc', quantity: 2 }],
  total: 209000,
  status: 'NEW',
  paymentStatus: 'UNPAID',
}
const bank = { bankName: 'Ngân hàng Demo', accountNumber: '0000 0000 0000', accountHolder: 'TAI KHOAN GIA' }
const order = {
  ...row,
  items: [book],
  subtotal: 55000,
  deliveryFee: 30000,
  total: 85000,
  paymentMethod: 'BANK_TRANSFER',
  recipientName: 'Nguyễn Thị Mẫu',
  phone: '0900000123',
  province: 'Thành phố Hồ Chí Minh',
  ward: 'Phường Bến Thành',
  street: '12 Đường Mẫu',
  deliveryNote: 'Gọi trước khi giao',
  bank,
}
const address = { province: 'Thành phố Hồ Chí Minh', ward: 'Phường Bến Thành', street: '12 Đường Mẫu' }
const account = { name: 'Nguyễn Thị Mẫu', phone: '0900000123', address }

const signedIn = { body: { signedIn: true } }
const guest = { body: { signedIn: false } }
// The parameter lets the tests look at what was sent.
const placed: (sent: unknown) => { status: number; body: unknown } = () => ({ status: 201, body: { code } })

function open(path: string, answers: Parameters<typeof fakeServer>[0] = {}) {
  const server = fakeServer({
    'GET /store': { body: { ...demoStore, checkoutOpen: true, deliveryFee: 30000, phone: '0900000000' } },
    'GET /customer/session': signedIn,
    'GET /customer/account': { body: account },
    'POST /cart/check': {
      body: {
        items: [{ bookId: 1, available: 1, book: { ...book, id: 1, author: 'Paulo Coelho', coverUrl: '/a.jpg' } }],
        subtotal: 55000,
        deliveryFee: 30000,
        checkoutOpen: true,
        maxCopies: 10,
        tooManyCopies: false,
      },
    },
    [`GET /orders/${code}/confirmation`]: { body: { ...order } },
    ...answers,
  })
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
  vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
  removeFromCart(1)
})

const click = async (role: 'button' | 'link', name: string) =>
  userEvent.click(await screen.findByRole(role, { name }))

async function signIn() {
  await userEvent.type(await screen.findByLabelText('Số điện thoại'), '0900000123')
  await userEvent.type(screen.getByLabelText('Mật khẩu'), 'mat khau cua mau')
  await userEvent.click(screen.getByRole('button', { name: 'Đăng nhập' }))
}

/** Opens the second step as a signed-in customer. */
async function review(answers: Parameters<typeof fakeServer>[0]) {
  setQuantity(1, 'Nhà giả kim', 1)
  const server = open('/dat-hang', answers)
  await userEvent.click(await screen.findByLabelText(/Chuyển khoản ngân hàng/))
  await click('button', 'Xem lại đơn hàng')
  await screen.findByRole('heading', { name: 'Xem lại và đặt hàng' })
  return server
}

test('lists the orders and opens the next page', async () => {
  open('/tai-khoan/don-hang', {
    'GET /customer/orders?page=1': { body: { orders: [row], total: 11, pages: 2, unfinished: [code] } },
    'GET /customer/orders?page=2': {
      body: { orders: [{ ...row, code: 'DEMO-OLD', items: [book] }], total: 11, pages: 2, unfinished: [code] },
    },
  })
  expect(await screen.findByText('11 đơn, mới nhất trước')).toBeInTheDocument()
  expect(screen.getByRole('link', { name: code })).toHaveAttribute('href', `/tai-khoan/don-hang/${code}`)
  expect(screen.getByRole('listitem')).toHaveTextContent(
    `${code}27/12/2026 09:14Nhà giả kim và 2 cuốn khác209.000 ₫Chờ xác nhậnChưa thanh toán`,
  )
  expect(screen.getByRole('link', { name: 'tra cứu bằng mã đơn và số điện thoại' })).toHaveAttribute('href', '/tra-cuu')
  await click('link', 'Trang sau')
  expect(await screen.findByRole('link', { name: 'DEMO-OLD' })).toBeInTheDocument()
  expect(screen.getByText('Nhà giả kim')).toBeInTheDocument()
})

test('explains an empty list', async () => {
  open('/tai-khoan/don-hang', {
    'GET /customer/orders?page=1': { body: { orders: [], total: 0, pages: 0, unfinished: [] } },
  })
  expect(await screen.findByRole('heading', { name: 'Bạn chưa có đơn nào' })).toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'Xem sách đang bán' })).toHaveAttribute('href', '/')
})

test('loads the list again after a failure', async () => {
  const server = open('/tai-khoan/don-hang', { 'GET /customer/orders?page=1': failure(500, 'INTERNAL_ERROR') })
  expect(await screen.findByRole('alert')).toHaveTextContent('Chưa tải được đơn hàng.')
  server['GET /customer/orders?page=1'] = { body: { orders: [row], total: 1, pages: 1, unfinished: [] } }
  await click('button', 'Thử lại')
  expect(await screen.findByRole('link', { name: code })).toBeInTheDocument()
})

test('shows one order with all details', async () => {
  open(`/tai-khoan/don-hang/${code}`, { [`GET /customer/orders/${code}`]: { body: order } })
  expect(await screen.findByRole('heading', { name: code })).toBeInTheDocument()
  for (const text of ['0900 000 123', '12 Đường Mẫu, Phường Bến Thành, Thành phố Hồ Chí Minh', 'Gọi trước khi giao']) {
    expect(screen.getByText(text)).toBeInTheDocument()
  }
  expect(screen.getByRole('heading', { name: 'Đơn chưa thanh toán' })).toBeInTheDocument()
  expect(screen.getByText(/Cần đổi hoặc hủy đơn/)).toHaveTextContent('0900 000 000')
  expect(screen.queryByText(/được ẩn/)).not.toBeInTheDocument()
  expect(screen.getByRole('link', { name: '‹ Đơn của tôi' })).toHaveAttribute('href', '/tai-khoan/don-hang')
})

test('says the same for an unknown order and an order of someone else', async () => {
  open('/tai-khoan/don-hang/DEMO-OTHER', { 'GET /customer/orders/DEMO-OTHER': failure(404, 'NOT_FOUND') })
  expect(await screen.findByRole('heading', { name: 'Không tìm thấy đơn hàng' })).toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'Xem đơn của tôi' })).toBeInTheDocument()
})

test('fills in the account at checkout and saves the order in it', async () => {
  const place = vi.fn(placed)
  await review({ 'POST /orders': place })
  expect(screen.getByText('0900 000 123')).toBeInTheDocument()
  await click('button', 'Đặt hàng')
  expect(await screen.findByText(/Đơn này cũng có trong/)).toBeInTheDocument()
  expect(place.mock.calls[0][0]).toMatchObject({ ...address, phone: '0900000123', forAccount: true })
})

test('offers signing in to a guest, and keeps what was already entered', async () => {
  setQuantity(1, 'Nhà giả kim', 1)
  open('/dat-hang', { 'GET /customer/session': guest, 'POST /customer/session': signedIn })
  await userEvent.type(await screen.findByLabelText('Họ tên người nhận'), 'Trần Văn Thử')
  await userEvent.type(screen.getByLabelText('Phường hoặc xã'), 'Phường Khác')
  expect(screen.getByText(/Bạn cũng có thể đặt hàng không cần tài khoản/)).toBeInTheDocument()
  await userEvent.click(screen.getAllByRole('link', { name: 'Đăng nhập' })[1])
  await signIn()

  expect(await screen.findByText(/Đã điền sẵn từ tài khoản/)).toBeInTheDocument()
  expect(screen.getByLabelText('Họ tên người nhận')).toHaveValue('Trần Văn Thử')
  expect(screen.getByLabelText('Số điện thoại')).toHaveValue('0900 000 123')
  // The ward was entered, so the rest of the account's address would not belong to it.
  expect(screen.getByLabelText('Phường hoặc xã')).toHaveValue('Phường Khác')
  expect(screen.getByLabelText('Số nhà, tên đường')).toHaveValue('')
})

test('opens an empty form when the account cannot be loaded', async () => {
  setQuantity(1, 'Nhà giả kim', 1)
  open('/dat-hang', { 'GET /customer/account': failure(500, 'INTERNAL_ERROR') })
  expect(await screen.findByLabelText('Họ tên người nhận')).toHaveValue('')
  expect(screen.queryByText(/Đã điền sẵn|Đã có tài khoản/)).not.toBeInTheDocument()
})

test('never turns an order into a guest order by itself', async () => {
  const server = await review({ 'POST /orders': failure(401, 'SIGN_IN_REQUIRED') })
  await click('button', 'Đặt hàng')
  expect(await screen.findByRole('alert')).toHaveTextContent('Phiên đăng nhập đã kết thúc, đơn hàng chưa được tạo.')
  expect(screen.getByRole('button', { name: 'Đặt hàng' })).toBeDisabled()

  const place = vi.fn(placed)
  server['POST /orders'] = place
  await click('button', 'Đặt không cần tài khoản')
  expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  expect(screen.getByRole('heading', { level: 1 })).toHaveFocus()
  expect(place).not.toHaveBeenCalled()
  await click('button', 'Đặt hàng')
  await waitFor(() => expect(place).toHaveBeenCalled())
  expect(place.mock.calls[0][0]).toMatchObject({ forAccount: false })
  expect(await screen.findByRole('heading', { name: 'Đã đặt hàng' })).toBeInTheDocument()
  expect(screen.queryByText(/Đơn này cũng có trong/)).not.toBeInTheDocument()
})

test('returns to the review after signing in again', async () => {
  const server = await review({ 'POST /orders': failure(401, 'SIGN_IN_REQUIRED'), 'POST /customer/session': signedIn })
  await click('button', 'Đặt hàng')
  await click('link', 'Đăng nhập lại')
  await signIn()
  expect(await screen.findByRole('heading', { name: 'Xem lại và đặt hàng' })).toBeInTheDocument()
  const place = vi.fn(placed)
  server['POST /orders'] = place
  await click('button', 'Đặt hàng')
  await waitFor(() => expect(place).toHaveBeenCalled())
  expect(place.mock.calls[0][0]).toMatchObject({ ...address, forAccount: true })
})
