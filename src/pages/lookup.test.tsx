import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, useLocation } from 'react-router'
import { beforeEach, expect, test, vi } from 'vitest'
import { App } from '../App.tsx'
import { StoreProvider } from '../components/StoreProvider.tsx'
import { setQuantity } from '../lib/cart.ts'
import { testStore, failure, fakeServer } from '../test-server.ts'

const store = { ...testStore, phone: '0900000000' }
const bank = { bankName: 'Ngân hàng Mẫu', accountNumber: '0000 0000 0000', accountHolder: 'NGUYEN THI MAU' }
const order = {
  code: '7KQ4M9XT',
  placedAt: '2026-12-27T02:14:00Z',
  status: 'NEW',
  paymentStatus: 'UNPAID',
  paymentMethod: 'BANK_TRANSFER',
  items: [{ title: 'Nhà giả kim', condition: 'GOOD', price: 55000, quantity: 1 }],
  subtotal: 55000,
  deliveryFee: 30000,
  total: 85000,
  recipientName: 'N••••• T•• M••',
  phone: '•••• ••• 123',
  address: '••••••, Thành phố Hồ Chí Minh',
  bank,
}

beforeEach(() => {
  // jsdom has no dialogs.
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true
  }
  HTMLDialogElement.prototype.close = function () {
    this.open = false
  }
})

const Address = () => <output data-testid="address">{JSON.stringify(useLocation())}</output>

function open(answers: Parameters<typeof fakeServer>[0] = {}, path = '/tra-cuu') {
  vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
  const server = fakeServer({ 'GET /store': { body: store }, ...answers })
  render(
    <MemoryRouter initialEntries={[path]}>
      <StoreProvider>
        <App />
        <Address />
      </StoreProvider>
    </MemoryRouter>,
  )
  return server
}

async function enterCode() {
  await userEvent.type(await screen.findByLabelText('Mã đơn hàng'), ' 7kq4m9xt ')
  await userEvent.click(screen.getByRole('button', { name: 'Tra cứu' }))
}

async function enterPhone() {
  await userEvent.type(await screen.findByLabelText('Số điện thoại'), '0900 000 123')
  await userEvent.click(screen.getByRole('button', { name: 'Xem đơn hàng' }))
}

async function lookUp() {
  await enterCode()
  await enterPhone()
}

test('shows why the delivery was free', async () => {
  open({ 'POST /orders/lookup': { body: { ...order, subtotal: 550000, deliveryFee: 0, freeDeliveryFrom: 500000, total: 550000 } } })
  await lookUp()
  expect(await screen.findByText('Miễn phí ship cho đơn hàng từ 500.000 ₫')).toBeInTheDocument()
})

test('shows an unpaid order without putting its code or phone number in the address', async () => {
  const lookup = vi.fn(() => ({ body: order }))
  open({ 'POST /orders/lookup': lookup })
  await lookUp()

  expect(await screen.findByRole('heading', { name: order.code })).toHaveFocus()
  expect(lookup).toHaveBeenCalledWith({ code: order.code, phone: '0900 000 123' })
  expect(screen.getByText('Đặt lúc 27/12/2026 09:14')).toBeInTheDocument()
  expect(screen.getByText('Chưa thanh toán')).toBeInTheDocument()
  expect(screen.getByRole('heading', { name: 'Đơn chưa thanh toán' })).toBeInTheDocument()
  expect(screen.getByText('0000 0000 0000')).toBeInTheDocument()
  expect(screen.getByRole('row', { name: /Tổng cộng/ })).toHaveTextContent('85.000 ₫')
  expect(screen.getByText('N••••• T•• M••')).toBeInTheDocument()
  expect(screen.getByText(/Cần đổi hoặc hủy đơn/)).toHaveTextContent('0900 000 000')
  expect(screen.getByTestId('address')).not.toHaveTextContent(/7KQ4M9XT|123/)
})

test.each([
  ['NEW', 'Chờ xác nhận', 1],
  ['CONFIRMED', 'Đã xác nhận', 2],
  ['SHIPPED', 'Đang giao', 3],
  ['COMPLETED', 'Hoàn thành', 4],
])('shows how far a %s order has come', async (status, label, reached) => {
  open({ 'POST /orders/lookup': { body: { ...order, status, paymentStatus: 'PAID', bank: undefined } } })
  await lookUp()
  const steps = await screen.findAllByRole('listitem')
  expect(steps).toHaveLength(4)
  expect(steps.filter((step) => step.className === 'reached')).toHaveLength(reached)
  expect(steps[reached - 1]).toHaveAttribute('aria-current', 'step')
  expect(steps[reached - 1]).toHaveTextContent(label)
  expect(screen.getByText('Đã thanh toán')).toBeInTheDocument()
  expect(screen.queryByText('Ngân hàng Mẫu')).not.toBeInTheDocument()
})

test('shows how to follow a parcel, only while it is on its way', async () => {
  const shipped = { ...order, status: 'SHIPPED', shippingCode: 'GHN8K2M4T7', carrier: 'Giao Hàng Nhanh', bank: undefined }
  const server = open({ 'POST /orders/lookup': { body: shipped } })
  await lookUp()
  expect(await screen.findByRole('heading', { name: 'Đơn đang được giao' })).toBeInTheDocument()
  expect(screen.getByText('GHN8K2M4T7')).toBeInTheDocument()
  expect(screen.getByText('Giao Hàng Nhanh')).toBeInTheDocument()
  // Only this way there is a clipboard in the test.
  await userEvent.setup().click(screen.getByRole('button', { name: 'Sao chép mã vận đơn' }))
  expect(await navigator.clipboard.readText()).toBe('GHN8K2M4T7')

  server['POST /orders/lookup'] = { body: { ...shipped, status: 'COMPLETED' } }
  await userEvent.click(screen.getByRole('link', { name: 'Tra cứu đơn' }))
  await screen.findByLabelText('Mã đơn hàng')
  await lookUp()
  await screen.findByRole('heading', { name: order.code })
  expect(screen.queryByText('GHN8K2M4T7')).not.toBeInTheDocument()
})

test('shows a cancelled order without steps', async () => {
  const cancelled = { ...order, status: 'CANCELLED', bank: undefined, cancelReason: 'Sách bị hỏng' }
  open({ 'POST /orders/lookup': { body: cancelled } })
  await lookUp()
  expect(await screen.findByText('Đơn này đã bị hủy.')).toBeInTheDocument()
  expect(screen.getByText('Lý do: Sách bị hỏng')).toBeInTheDocument()
  expect(screen.getByText(/Nếu cần hỗ trợ/)).toHaveTextContent('0900 000 000')
  expect(screen.queryByRole('listitem')).not.toBeInTheDocument()
  expect(screen.queryByText(/Cần đổi hoặc hủy đơn/)).not.toBeInTheDocument()
})

test('keeps the entered values when nothing matches', async () => {
  open({ 'POST /orders/lookup': failure(404, 'NOT_FOUND') })
  await lookUp()
  expect(await screen.findByRole('alert')).toHaveTextContent('Số điện thoại hoặc mã đơn hàng không đúng.')
  expect(screen.getByRole('dialog')).toHaveTextContent(order.code)
  expect(screen.getByLabelText('Số điện thoại')).toHaveValue('0900 000 123')

  await userEvent.click(screen.getByRole('button', { name: 'Quay lại' }))
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  expect(screen.getByLabelText('Mã đơn hàng')).toHaveValue(' 7kq4m9xt ')
  expect(screen.getByText(/Mất mã đơn hàng/)).toHaveTextContent('0900 000 000')
  await userEvent.click(screen.getByRole('button', { name: 'Tra cứu' }))
  expect(screen.getByRole('dialog')).toBeInTheDocument()
})

test('stops after too many attempts', async () => {
  open({ 'POST /orders/lookup': failure(429, 'TOO_MANY_ATTEMPTS') })
  await lookUp()
  expect(await screen.findByRole('alert')).toHaveTextContent('Bạn đã thử quá nhiều lần.')
  expect(screen.getByLabelText('Số điện thoại')).toBeDisabled()
  expect(screen.getByRole('button', { name: 'Xem đơn hàng' })).toBeDisabled()
})

test('needs the code first, and then the phone number', async () => {
  open()
  await userEvent.click(await screen.findByRole('button', { name: 'Tra cứu' }))
  expect(screen.getByText('Mục này không được để trống.')).toBeInTheDocument()
  expect(screen.getByLabelText('Mã đơn hàng')).toHaveFocus()
  expect(screen.queryByLabelText('Số điện thoại')).not.toBeInTheDocument()

  await enterCode()
  await userEvent.click(await screen.findByRole('button', { name: 'Xem đơn hàng' }))
  expect(await screen.findByText('Mục này không được để trống.')).toBeInTheDocument()
  expect(screen.getByLabelText('Số điện thoại')).toHaveFocus()
})

test('a link asks a visitor only for the phone number', async () => {
  const lookup = vi.fn(() => ({ body: order }))
  open({ 'POST /orders/lookup': lookup }, `/tra-cuu#${order.code}`)
  expect(await screen.findByRole('dialog', { name: 'Nhập số điện thoại' })).toHaveTextContent(order.code)
  expect(lookup).not.toHaveBeenCalled()
  await enterPhone()
  expect(await screen.findByRole('heading', { name: order.code })).toHaveFocus()
  expect(lookup).toHaveBeenCalledExactlyOnceWith({ code: order.code, phone: '0900 000 123' })
})

const signedIn = { 'GET /customer/session': { body: { signedIn: true } } }
const ownOrder = {
  ...order,
  recipientName: 'Nguyễn Thị Mẫu',
  phone: '0900000123',
  province: 'Huế',
  ward: 'Phường Mẫu',
  street: '12 Đường Mẫu',
}

test.each(['form', 'link'])('opens an order of the signed-in customer directly from a %s', async (from) => {
  open({ ...signedIn, 'GET /customer/orders/7KQ4M9XT': { body: ownOrder } }, from === 'link' ? '/tra-cuu#7KQ4M9XT' : '/tra-cuu')
  if (from === 'form') await enterCode()
  expect(await screen.findByRole('heading', { name: order.code })).toBeInTheDocument()
  expect(screen.getByText('Nguyễn Thị Mẫu')).toBeInTheDocument()
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
})

test('asks a signed-in customer for the phone number of any other order', async () => {
  open({
    ...signedIn,
    'GET /customer/orders/7KQ4M9XT': failure(404, 'NOT_FOUND'),
    'POST /orders/lookup': { body: order },
  })
  await lookUp()
  expect(await screen.findByRole('heading', { name: order.code })).toBeInTheDocument()
  expect(screen.getByText('N••••• T•• M••')).toBeInTheDocument()
})

test('asks for the phone number when the sign-in has ended', async () => {
  open({ ...signedIn, 'GET /customer/orders/7KQ4M9XT': failure(401, 'SIGN_IN_REQUIRED') }, '/tra-cuu#7KQ4M9XT')
  expect(await screen.findByRole('dialog', { name: 'Nhập số điện thoại' })).toBeInTheDocument()
})

test('starts again from the menu', async () => {
  open({ 'POST /orders/lookup': { body: order } })
  await lookUp()
  await screen.findByRole('heading', { name: order.code })
  await userEvent.click(screen.getByRole('link', { name: 'Tra cứu đơn' }))
  expect(await screen.findByLabelText('Mã đơn hàng')).toHaveValue('')
})

test.each(['/tra-cuu', '/dang-nhap', '/gio-hang'])('%s has a link to the home page above its title', async (path) => {
  setQuantity(1, 'Nhà giả kim', 1)
  open({ 'GET /customer/me': failure(401, 'UNAUTHENTICATED'), 'POST /cart/check': failure(503, 'UNAVAILABLE') }, path)
  const link = await screen.findByRole('link', { name: 'Quay lại' })
  expect(link).toHaveAttribute('href', '/')
  expect(link.compareDocumentPosition(screen.getByRole('heading', { level: 1 }))).toBe(Node.DOCUMENT_POSITION_FOLLOWING)
})
