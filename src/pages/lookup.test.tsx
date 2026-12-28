import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, useLocation } from 'react-router'
import { expect, test, vi } from 'vitest'
import { App } from '../App.tsx'
import { StoreProvider } from '../components/StoreProvider.tsx'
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

async function lookUp() {
  await userEvent.type(await screen.findByLabelText('Mã đơn hàng'), order.code)
  await userEvent.type(screen.getByLabelText(/^Số điện thoại/), '0900 000 123')
  await userEvent.click(screen.getByRole('button', { name: 'Tra cứu' }))
}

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
  open({ 'POST /orders/lookup': { body: { ...order, status: 'CANCELLED', bank: undefined } } })
  await lookUp()
  expect(await screen.findByText('Đơn này đã bị hủy.')).toBeInTheDocument()
  expect(screen.getByText(/Nếu cần hỗ trợ/)).toHaveTextContent('0900 000 000')
  expect(screen.queryByRole('listitem')).not.toBeInTheDocument()
  expect(screen.queryByText(/Cần đổi hoặc hủy đơn/)).not.toBeInTheDocument()
})

test('keeps the entered values when nothing matches', async () => {
  open({ 'POST /orders/lookup': failure(404, 'NOT_FOUND') })
  await lookUp()
  expect(await screen.findByRole('alert')).toHaveTextContent('Không tìm thấy đơn hàng khớp với thông tin này.')
  expect(screen.getByLabelText('Mã đơn hàng')).toHaveValue(order.code)
  expect(screen.getByLabelText(/^Số điện thoại/)).toHaveValue('0900 000 123')
  expect(screen.getByText(/Mất mã đơn hàng/)).toHaveTextContent('0900 000 000')
})

test('stops after too many attempts', async () => {
  open({ 'POST /orders/lookup': failure(429, 'TOO_MANY_ATTEMPTS') })
  await lookUp()
  expect(await screen.findByRole('alert')).toHaveTextContent('Bạn đã thử quá nhiều lần.')
  expect(screen.getByLabelText('Mã đơn hàng')).toBeDisabled()
  expect(screen.getByLabelText(/^Số điện thoại/)).toBeDisabled()
  expect(screen.getByRole('button', { name: 'Tra cứu' })).toBeDisabled()
})

test('marks a missing value', async () => {
  open({ 'POST /orders/lookup': failure(400, 'INVALID_INPUT', [{ field: 'code', code: 'REQUIRED' }]) })
  await userEvent.click(await screen.findByRole('button', { name: 'Tra cứu' }))
  expect(await screen.findByText('Mục này không được để trống.')).toBeInTheDocument()
  expect(screen.getByLabelText('Mã đơn hàng')).toHaveFocus()
})

const { recipientName: _name, phone: _phone, address: _address, ...withoutRecipient } = order

test('opens the order of a link directly, without the recipient', async () => {
  const lookup = vi.fn(() => ({ body: withoutRecipient }))
  open({ 'POST /orders/lookup': lookup }, `/tra-cuu#${order.code}`)
  expect(await screen.findByRole('heading', { name: order.code })).toHaveFocus()
  expect(lookup).toHaveBeenCalledExactlyOnceWith({ code: order.code })
  expect(screen.getByText('Nhà giả kim')).toBeInTheDocument()
  expect(screen.getByText('Thông tin người nhận được ẩn để bảo vệ bạn.')).toBeInTheDocument()
  expect(screen.queryByText('Người nhận')).not.toBeInTheDocument()

  await userEvent.click(screen.getByRole('link', { name: 'Tra cứu đơn' }))
  expect(await screen.findByLabelText('Mã đơn hàng')).toHaveValue('')
})

test('lets the customer correct a link that does not work', async () => {
  const server = open({ 'POST /orders/lookup': failure(404, 'NOT_FOUND') }, '/tra-cuu#7KQ4M9X')
  expect(await screen.findByRole('alert')).toHaveTextContent('Không tìm thấy đơn hàng khớp với thông tin này.')
  expect(screen.getByLabelText('Mã đơn hàng')).toHaveValue('7KQ4M9X')

  server['POST /orders/lookup'] = { body: withoutRecipient }
  await userEvent.type(screen.getByLabelText('Mã đơn hàng'), 'T')
  await userEvent.click(screen.getByRole('button', { name: 'Tra cứu' }))
  expect(await screen.findByRole('heading', { name: order.code })).toBeInTheDocument()
})

test('starts again from the menu', async () => {
  open({ 'POST /orders/lookup': { body: order } })
  await lookUp()
  await screen.findByRole('heading', { name: order.code })
  await userEvent.click(screen.getByRole('link', { name: 'Tra cứu đơn' }))
  expect(await screen.findByLabelText('Mã đơn hàng')).toHaveValue('')
})
