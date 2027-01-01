import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, useLocation } from 'react-router'
import { beforeAll, expect, test, vi } from 'vitest'
import { App } from '../../App.tsx'
import { StoreProvider } from '../../components/StoreProvider.tsx'
import { failure, fakeServer, testStore } from '../../test-server.ts'

const order = {
  code: '7KQ4M9XT',
  version: 3,
  placedAt: '2026-12-27T02:14:00Z',
  status: 'NEW',
  paymentStatus: 'UNPAID',
  paymentMethod: 'BANK_TRANSFER',
  transferOverdue: false,
  items: [
    { title: 'Số đỏ', condition: 'FAIR', price: 38000, quantity: 2 },
    { title: 'Tắt đèn', condition: 'FAIR', price: 35000, quantity: 1 },
  ],
  subtotal: 111000,
  deliveryFee: 30000,
  total: 141000,
  recipientName: 'Nguyễn Thị Mẫu',
  phone: '0900000123',
  province: 'Thành phố Hồ Chí Minh',
  ward: 'Phường Bến Thành',
  street: '12 Đường Mẫu',
  deliveryNote: 'Gọi trước khi giao',
  emails: [] as object[],
  events: [{ type: 'PLACED', at: '2026-12-27T02:14:00Z' }],
}
const row = { ...order, transferOverdue: true }
const cash = { paymentMethod: 'CASH_ON_DELIVERY' }
const paid = { paymentStatus: 'PAID' }
const ORDER = `/admin/orders/${order.code}`

beforeAll(() => {
  // jsdom cannot open dialogs.
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true
  }
  HTMLDialogElement.prototype.close = function () {
    this.open = false
  }
})

const Address = () => <output data-testid="address">{useLocation().pathname + useLocation().search}</output>

function open(path: string, answers: Parameters<typeof fakeServer>[0]) {
  const server = fakeServer({ 'GET /admin/session': { body: { username: 'chutiem' } }, ...answers })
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

const openOrder = async (change: object = {}, answers: Parameters<typeof fakeServer>[0] = {}) => {
  const server = open(`/quan-ly/don-hang/${order.code}`, { [`GET ${ORDER}`]: { body: { ...order, ...change } }, ...answers })
  await screen.findByRole('heading', { name: order.code })
  return server
}

const button = (name: string) => screen.getByRole('button', { name })
const press = (name: string) => userEvent.click(button(name))
const inDialog = (name: string) => userEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name }))

// The list

test('opens the order list first and marks a late transfer', async () => {
  open('/quan-ly', {
    'GET /admin/orders/new-count': { body: { count: 3 } },
    'POST /admin/orders/search': { body: { orders: [row], total: 1, pages: 1 } },
  })
  const line = await screen.findByRole('row', { name: /7KQ4M9XT/ })
  expect(line).toHaveTextContent('Chờ chuyển khoản quá 48 giờ')
  expect(line).toHaveTextContent('Nguyễn Thị Mẫu0900 000 123')
  expect(line).toHaveTextContent('141.000 ₫')
  expect(within(line).getByRole('link')).toHaveAttribute('href', `/quan-ly/don-hang/${order.code}`)
  expect(screen.getByText('1 đơn, mới nhất trước')).toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'Đơn hàng 3' })).toBeInTheDocument()
})

test('gets new orders with the refresh button, and removes all filters', async () => {
  const search = vi.fn(() => ({ body: { orders: [row], total: 1, pages: 1 } }))
  const server = open('/quan-ly/don-hang?trang-thai=NEW&tu-ngay=2026-12-20&trang=2', {
    'GET /admin/orders/new-count': { body: { count: 1 } },
    'POST /admin/orders/search': search,
  })
  expect(await screen.findByRole('row', { name: /7KQ4M9XT/ })).toBeInTheDocument()
  expect(screen.getByText(/^Cập nhật lúc \d\d:\d\d:\d\d$/)).toBeInTheDocument()

  expect(search).toHaveBeenLastCalledWith({ q: '', status: 'NEW', from: '2026-12-20', page: 2 })
  // Filled in, but not searched yet.
  await userEvent.type(screen.getByLabelText('Tìm đơn'), '0900')
  fireEvent.change(screen.getByLabelText('Đến ngày'), { target: { value: '19/12/2026' } })
  await press('Tìm')
  expect(screen.getByText('Ngày hợp lệ từ 20/12/2026')).toBeInTheDocument()

  const orders = [{ ...row, code: 'NEWCODE2' }, row]
  search.mockReturnValue({ body: { orders, total: 2, pages: 1 } })
  server['GET /admin/orders/new-count'] = { body: { count: 2 } }
  await press('Làm mới')
  expect(await screen.findByRole('row', { name: /NEWCODE2/ })).toBeInTheDocument()
  expect(await screen.findByRole('link', { name: 'Đơn hàng 2' })).toBeInTheDocument()
  expect(search).toHaveBeenLastCalledWith({ q: '', page: 1 })
  expect(screen.getByTestId('address')).toHaveTextContent(/^\/quan-ly\/don-hang$/)
  for (const label of ['Tìm đơn', 'Trạng thái đơn', 'Từ ngày', 'Đến ngày']) expect(screen.getByLabelText(label)).toHaveValue('')
  expect(screen.queryByText(/Ngày hợp lệ/)).not.toBeInTheDocument()

  // Works again without any filter.
  const before = search.mock.calls.length
  await press('Làm mới')
  await waitFor(() => expect(search.mock.calls.length).toBeGreaterThan(before))
})

test('searches and filters, but keeps the phone number out of the address', async () => {
  const search = vi.fn(() => ({ body: { orders: [row], total: 21, pages: 2 } }))
  open('/quan-ly/don-hang', { 'POST /admin/orders/search': search })
  await userEvent.type(await screen.findByLabelText('Tìm đơn'), '0900 000 123{Enter}')
  await waitFor(() => expect(search).toHaveBeenLastCalledWith({ q: '0900 000 123', page: 1 }))
  await userEvent.selectOptions(screen.getByLabelText('Trạng thái đơn'), 'Đang giao')
  await userEvent.selectOptions(screen.getByLabelText('Thanh toán'), 'Đã thanh toán')
  const filters = { q: '0900 000 123', status: 'SHIPPED', paymentStatus: 'PAID' }
  await waitFor(() => expect(search).toHaveBeenLastCalledWith({ ...filters, page: 1 }))
  await userEvent.click(await screen.findByRole('link', { name: 'Trang sau' }))
  await waitFor(() => expect(search).toHaveBeenLastCalledWith({ ...filters, page: 2 }))
  expect(screen.getByTestId('address')).not.toHaveTextContent('0900')
  expect(screen.getByLabelText('Tìm đơn')).toHaveValue('0900 000 123')
})

test('searches by date, and refuses a first day after the last one', async () => {
  const search = vi.fn(() => ({ body: { orders: [row], total: 1, pages: 1 } }))
  open('/quan-ly/don-hang', { 'POST /admin/orders/search': search })
  fireEvent.change(await screen.findByLabelText('Từ ngày'), { target: { value: '20/12/2026' } })
  fireEvent.change(screen.getByLabelText('Đến ngày'), { target: { value: '19/12/2026' } })
  await userEvent.click(screen.getByRole('button', { name: 'Tìm' }))
  expect(screen.getByLabelText('Đến ngày')).toHaveAccessibleDescription('Ngày hợp lệ từ 20/12/2026')
  expect(screen.getByLabelText('Đến ngày')).toHaveFocus()
  expect(screen.getByLabelText('Từ ngày')).toBeValid()

  // The message moves to the day that was entered last.
  fireEvent.change(screen.getByLabelText('Từ ngày'), { target: { value: '21/12/2026' } })
  expect(screen.queryByText(/Ngày hợp lệ/)).not.toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: 'Tìm' }))
  expect(screen.getByLabelText('Từ ngày')).toHaveAccessibleDescription('Ngày hợp lệ đến 19/12/2026')
  expect(screen.getByLabelText('Từ ngày')).toHaveFocus()
  expect(screen.getByLabelText('Đến ngày')).toBeValid()
  expect(search).toHaveBeenCalledOnce()

  // The same day is fine.
  fireEvent.change(screen.getByLabelText('Từ ngày'), { target: { value: '20/12/2026' } })
  fireEvent.change(screen.getByLabelText('Đến ngày'), { target: { value: '20/12/2026' } })
  await userEvent.click(screen.getByRole('button', { name: 'Tìm' }))
  const day = { from: '2026-12-20', to: '2026-12-20' }
  await waitFor(() => expect(search).toHaveBeenLastCalledWith({ q: '', ...day, page: 1 }))
  expect(screen.getByLabelText('Đến ngày')).toBeValid()
  // The other filters keep the days.
  await userEvent.selectOptions(screen.getByLabelText('Trạng thái đơn'), 'Đang giao')
  await waitFor(() => expect(search).toHaveBeenLastCalledWith({ q: '', status: 'SHIPPED', ...day, page: 1 }))

  await press('Làm mới')
  await waitFor(() => expect(search).toHaveBeenLastCalledWith({ q: '', page: 1 }))
  expect(screen.getByLabelText('Từ ngày')).toHaveValue('')
})

test('removes filters that were not searched yet, and keeps the focus on the button', async () => {
  const search = vi.fn(() => ({ body: { orders: [row], total: 1, pages: 1 } }))
  open('/quan-ly/don-hang', { 'POST /admin/orders/search': search })
  await userEvent.type(await screen.findByLabelText('Tìm đơn'), '0900')
  await userEvent.type(screen.getByLabelText('Từ ngày'), '20/12/2026')
  await userEvent.type(screen.getByLabelText('Đến ngày'), '19/12/2026')
  await press('Tìm')
  expect(screen.getByText('Ngày hợp lệ từ 20/12/2026')).toBeInTheDocument()

  await press('Làm mới')
  for (const label of ['Tìm đơn', 'Từ ngày', 'Đến ngày']) expect(screen.getByLabelText(label)).toHaveValue('')
  expect(screen.queryByText(/Ngày hợp lệ/)).not.toBeInTheDocument()
  expect(button('Làm mới')).toHaveFocus()
  await waitFor(() => expect(search).toHaveBeenCalledTimes(2))
  expect(search).toHaveBeenLastCalledWith({ q: '', page: 1 })
})

test('shows days as dd/mm/yyyy, typed or chosen in the calendar', async () => {
  const search = vi.fn(() => ({ body: { orders: [row], total: 1, pages: 1 } }))
  open('/quan-ly/don-hang?tu-ngay=2026-12-20', { 'POST /admin/orders/search': search })
  expect(await screen.findByLabelText('Từ ngày')).toHaveValue('20/12/2026')
  const to = screen.getByLabelText('Đến ngày')
  await userEvent.type(to, '31/02/2027')
  await press('Tìm')
  expect(to).toHaveAccessibleDescription('Nhập ngày theo dạng dd/mm/yyyy.')
  expect(search).toHaveBeenCalledOnce()

  await userEvent.clear(to)
  await userEvent.type(to, '21122026')
  await userEvent.tab()
  expect(to).toHaveValue('21/12/2026')

  // jsdom has no calendar, so the test chooses the day itself.
  const calendar = to.parentElement!.querySelector<HTMLInputElement>('[type=date]')!
  calendar.showPicker = vi.fn()
  await press('Mở lịch: Đến ngày')
  expect(calendar.showPicker).toHaveBeenCalled()
  fireEvent.change(calendar, { target: { value: '2026-12-25' } })
  expect(to).toHaveValue('25/12/2026')
  await press('Tìm')
  await waitFor(() => expect(search).toHaveBeenLastCalledWith({ q: '', from: '2026-12-20', to: '2026-12-25', page: 1 }))
})

test('ignores days in the address that are not days', async () => {
  const search = vi.fn(() => ({ body: { orders: [row], total: 1, pages: 1 } }))
  open('/quan-ly/don-hang?tu-ngay=x&den-ngay=2026-12-20', { 'POST /admin/orders/search': search })
  await waitFor(() => expect(search).toHaveBeenCalledWith({ q: '', to: '2026-12-20', page: 1 }))
})

test('says when there are no orders, or none that match', async () => {
  open('/quan-ly/don-hang', { 'POST /admin/orders/search': { body: { orders: [], total: 0, pages: 0 } } })
  expect(await screen.findByText('Chưa có đơn hàng nào.')).toBeInTheDocument()
  await userEvent.type(screen.getByLabelText('Tìm đơn'), 'x{Enter}')
  expect(await screen.findByText(/Không tìm thấy đơn phù hợp/)).toBeInTheDocument()
})

// The next step

const MARK = 'Đánh dấu đã thanh toán'
const UNDO = 'Đổi lại thành chưa thanh toán'

test.each([
  ['new, transfer missing', {}, [MARK, 'Hủy đơn'], ['Xác nhận đơn']],
  ['new, transfer received', paid, ['Xác nhận đơn', UNDO, 'Hủy đơn'], []],
  ['new cash', cash, ['Xác nhận đơn', MARK, 'Hủy đơn'], []],
  ['new cash, paid', { ...cash, ...paid }, ['Xác nhận đơn', UNDO, 'Hủy đơn'], []],
  ['confirmed transfer', { status: 'CONFIRMED', ...paid }, ['Chuyển sang Đang giao', 'Hủy đơn'], []],
  ['confirmed cash', { status: 'CONFIRMED', ...cash }, ['Chuyển sang Đang giao', MARK, 'Hủy đơn'], []],
  ['confirmed cash, paid', { status: 'CONFIRMED', ...cash, ...paid }, ['Chuyển sang Đang giao', UNDO, 'Hủy đơn'], []],
  ['shipped cash', { status: 'SHIPPED', ...cash }, [MARK, 'Giao không thành công'], ['Hoàn thành đơn']],
  ['shipped cash, paid', { status: 'SHIPPED', ...cash, ...paid }, ['Hoàn thành đơn', UNDO, 'Giao không thành công'], []],
  ['shipped transfer', { status: 'SHIPPED', ...paid }, ['Hoàn thành đơn', 'Giao không thành công'], []],
  ['completed', { status: 'COMPLETED', ...paid }, [], []],
  ['cancelled', { status: 'CANCELLED' }, [], []],
])('offers the right actions: %s', async (_, change, possible, blocked) => {
  await openOrder(change)
  const panel = screen.getByRole('heading', { name: /Việc cần làm|Đơn đã/ }).closest('section')!
  const buttons = within(panel).queryAllByRole<HTMLButtonElement>('button')
  const names = (disabled: boolean) => buttons.filter((b) => b.disabled === disabled).map((b) => b.textContent)
  expect(names(false)).toEqual(possible)
  expect(names(true)).toEqual(blocked)
  if (blocked.length > 0) expect(button(blocked[0])).toHaveAccessibleDescription(/cần thanh toán trước khi/)
  const correctable = !('status' in change) || change.status === 'CONFIRMED'
  expect(screen.queryAllByRole('button', { name: 'Sửa thông tin nhận hàng' })).toHaveLength(correctable ? 1 : 0)
})

test('marks an order as paid and moves on to the next step', async () => {
  const events = [{ type: 'PAID', at: '2026-12-27T04:20:00Z' }, ...order.events]
  const put = vi.fn(() => ({ body: { ...order, ...paid, version: 4, events } }))
  const count = vi.fn(() => ({ body: { count: 1 } }))
  await openOrder({}, { [`PUT ${ORDER}/payment`]: put, 'GET /admin/orders/new-count': count })
  const counted = count.mock.calls.length
  await press(MARK)
  await waitFor(() => expect(button('Xác nhận đơn')).toBeEnabled())
  expect(put).toHaveBeenCalledWith({ version: 3, paymentStatus: 'PAID' })
  expect(screen.getByRole('heading', { name: 'Việc cần làm' })).toHaveFocus()
  expect(screen.getAllByRole('listitem').at(-2)).toHaveTextContent('Đã thanh toán27/12/2026 11:20')
  expect(count.mock.calls.length).toBeGreaterThan(counted)
})

test('asks before a step that cannot be undone', async () => {
  const put = vi.fn(() => ({ body: { ...order, ...cash, status: 'CONFIRMED', version: 4 } }))
  await openOrder(cash, { [`PUT ${ORDER}/status`]: put })
  await press('Xác nhận đơn')
  expect(screen.getByRole('dialog', { name: `Xác nhận đơn ${order.code}?` })).toHaveTextContent('Không thể hoàn tác.')
  expect(button('Quay lại')).toHaveFocus()
  await inDialog('Quay lại')
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  expect(put).not.toHaveBeenCalled()
  await press('Xác nhận đơn')
  await inDialog('Xác nhận đơn')
  expect(await screen.findByRole('button', { name: 'Chuyển sang Đang giao' })).toBeInTheDocument()
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  expect(put).toHaveBeenCalledWith({ version: 3, status: 'CONFIRMED' })
})

// Shipping

const emailsOn = { 'GET /store': { body: { ...testStore, emailsOn: true } } }
const confirmed = { status: 'CONFIRMED', ...paid }
const shipped = { status: 'SHIPPED', ...paid, shippingCode: 'GHN8K2M4T7', carrier: 'Giao Hàng Nhanh' }

test('needs the shipping code before an order is on its way', async () => {
  const put = vi.fn(() => ({ body: { ...order, ...shipped, version: 4 } }))
  await openOrder({ ...confirmed, email: 'mau@example.com' }, { ...emailsOn, [`PUT ${ORDER}/status`]: put })
  await press('Chuyển sang Đang giao')
  const code = screen.getByLabelText('Mã vận đơn')
  expect(code).toHaveFocus()
  expect(screen.getByRole('dialog')).toHaveTextContent('Khách sẽ nhận email có mã này tại mau@example.com.')
  await inDialog('Chuyển sang Đang giao')
  expect(code).toHaveAccessibleDescription('Nhập mã vận đơn.')
  expect(put).not.toHaveBeenCalled()

  await userEvent.type(code, ' GHN8K2M4T7 ')
  await userEvent.type(screen.getByLabelText(/Đơn vị vận chuyển/), 'Giao Hàng Nhanh')
  await inDialog('Chuyển sang Đang giao')
  expect(await screen.findByRole('heading', { name: 'Vận chuyển' })).toBeInTheDocument()
  expect(screen.getByText('GHN8K2M4T7')).toBeInTheDocument()
  expect(put).toHaveBeenCalledWith({
    version: 3,
    status: 'SHIPPED',
    shippingCode: 'GHN8K2M4T7',
    carrier: 'Giao Hàng Nhanh',
  })
})

test('explains a shipping code that the server refuses', async () => {
  const refused = failure(400, 'INVALID_INPUT', [{ field: 'shippingCode', code: 'INVALID' }])
  await openOrder(confirmed, { [`PUT ${ORDER}/status`]: refused })
  await press('Chuyển sang Đang giao')
  // Without an address nobody gets an email.
  expect(screen.getByRole('dialog')).toHaveTextContent('Khách xem mã này khi tra cứu đơn.')
  await userEvent.type(screen.getByLabelText('Mã vận đơn'), 'mã')
  await inDialog('Chuyển sang Đang giao')
  expect(await screen.findByText(/chữ không dấu/)).toBeInTheDocument()
})

test('corrects the shipping code', async () => {
  const put = vi.fn(() => ({ body: { ...order, ...shipped, shippingCode: 'GHN-9', carrier: undefined, version: 4 } }))
  await openOrder({ ...shipped, email: 'mau@example.com' }, { ...emailsOn, [`PUT ${ORDER}/shipping`]: put })
  await press('Sửa mã vận đơn')
  const code = screen.getByLabelText('Mã vận đơn')
  expect(code).toHaveValue('GHN8K2M4T7')
  await userEvent.clear(code)
  await userEvent.type(code, 'GHN-9')
  await userEvent.clear(screen.getByLabelText(/Đơn vị vận chuyển/))
  await inDialog('Lưu và gửi email')
  expect(await screen.findByText('GHN-9')).toBeInTheDocument()
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  expect(put).toHaveBeenCalledWith({ version: 3, shippingCode: 'GHN-9', carrier: '' })
})

test.each([
  ['on its way without a code', { status: 'SHIPPED', ...paid }, 'Chưa có', true],
  ['completed', { ...shipped, status: 'COMPLETED' }, 'GHN8K2M4T7', false],
  ['confirmed', confirmed, undefined, false],
])('shows the shipping code of an order: %s', async (_, change, code, correctable) => {
  await openOrder(change)
  if (code) expect(screen.getByText(code)).toBeInTheDocument()
  else expect(screen.queryByRole('heading', { name: 'Vận chuyển' })).not.toBeInTheDocument()
  expect(screen.queryAllByRole('button', { name: 'Sửa mã vận đơn' })).toHaveLength(correctable ? 1 : 0)
})

// Emails

test('shows what happened to each email for the customer', async () => {
  await openOrder({
    email: 'mau@example.com',
    emails: [
      { kind: 'COMPLETED', state: 'WAITING' },
      { kind: 'SHIPPED', state: 'RETRYING' },
      { kind: 'CONFIRMED', state: 'FAILED' },
      { kind: 'NEW_ORDER', state: 'SENT', sentAt: '2026-12-27T02:14:06Z' },
      { kind: 'PLACED', state: 'SENT', sentAt: '2026-12-27T02:14:05Z' },
    ],
  })
  const box = screen.getByRole('heading', { name: 'Email cho khách' }).closest('section')!
  expect(within(box).getAllByRole('listitem').map((item) => item.textContent)).toEqual([
    'Đã hoàn thànhĐang chờ gửi',
    'Đang giaoChưa gửi được. Tiệm đang thử lại.',
    'Đã xác nhận đơnKhông gửi được. Hãy gọi cho khách.',
    'Đã nhận đơnĐã gửi 27/12/2026 09:14',
  ])
})

test('looks again while an email is waiting, without hiding other changes', async () => {
  vi.useFakeTimers({ shouldAdvanceTime: true })
  try {
    const server = await openOrder({ emails: [{ kind: 'PLACED', state: 'WAITING' }] })
    expect(screen.getByText('Đang chờ gửi')).toBeInTheDocument()
    const emails = [{ kind: 'PLACED', state: 'SENT', sentAt: '2026-12-27T02:14:05Z' }]
    server[`GET ${ORDER}`] = { body: { ...order, status: 'CANCELLED', version: 4, emails } }
    await vi.advanceTimersByTimeAsync(6000)
    expect(await screen.findByText('Đã gửi 27/12/2026 09:14')).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Đơn đã hủy' })).not.toBeInTheDocument()
  } finally {
    vi.useRealTimers()
  }
})

// Cancelling

test('warns about the refund when a paid order is cancelled', async () => {
  const put = vi.fn(() => ({ body: { ...order, ...paid, status: 'CANCELLED', version: 4 } }))
  await openOrder({ status: 'CONFIRMED', ...paid }, { [`PUT ${ORDER}/status`]: put })
  await press('Hủy đơn')
  const dialog = screen.getByRole('dialog', { name: `Hủy đơn ${order.code}?` })
  expect(dialog).toHaveTextContent('3 cuốn sách sẽ trở lại kho. Không thể hoàn tác.')
  expect(dialog).toHaveTextContent('Khách đã thanh toán 141.000 ₫.')
  expect(screen.getByLabelText('Lý do hủy')).toHaveFocus()
  await userEvent.type(screen.getByLabelText('Lý do hủy'), 'Hết sách')
  await inDialog('Hủy đơn')
  expect(await screen.findByText(/Sách đã trở lại kho/)).toBeInTheDocument()
  expect(put).toHaveBeenCalledWith({ version: 3, status: 'CANCELLED', cancelReason: 'Hết sách' })
})

test('needs a reason to cancel', async () => {
  const put = vi.fn(() => ({ body: { ...order, status: 'CANCELLED', version: 4, cancelReason: 'Sách bị hỏng khi đóng gói' } }))
  await openOrder({}, { [`PUT ${ORDER}/status`]: put })
  await press('Hủy đơn')
  const reason = screen.getByLabelText('Lý do hủy')
  await userEvent.type(reason, '   ')
  await inDialog('Hủy đơn')
  expect(await screen.findByText('Nhập lý do hủy đơn.')).toBeInTheDocument()
  expect(reason).toHaveFocus()
  expect(put).not.toHaveBeenCalled()
  await userEvent.type(reason, 'Sách bị hỏng khi đóng gói')
  await inDialog('Hủy đơn')
  await screen.findByRole('heading', { name: 'Đơn đã hủy' })
  expect(put).toHaveBeenCalledWith({ version: 3, status: 'CANCELLED', cancelReason: 'Sách bị hỏng khi đóng gói' })
  expect(screen.getByText(/Sách bị hỏng khi đóng gói/)).toBeInTheDocument()
})

test('lets the owner keep the copies of a failed delivery out of stock', async () => {
  const events = [{ type: 'SHIPPED', at: '2026-12-27T05:00:00Z' }, ...order.events]
  const put = vi.fn(() => ({ body: { ...order, ...cash, status: 'CANCELLED', version: 4, events } }))
  await openOrder({ status: 'SHIPPED', ...cash }, { [`PUT ${ORDER}/status`]: put })
  await press('Giao không thành công')
  const dialog = screen.getByRole('dialog', { name: 'Giao không thành công?' })
  expect(dialog).not.toHaveTextContent('hoàn tiền')
  expect(screen.getByLabelText('Đã nhận lại đủ, đưa trở lại kho')).toBeChecked()
  await userEvent.type(screen.getByLabelText('Lý do hủy'), 'Khách không nhận hàng')
  await userEvent.click(screen.getByLabelText('Không đưa trở lại kho'))
  await inDialog('Hủy đơn')
  await screen.findByRole('heading', { name: 'Đơn đã hủy' })
  expect(put).toHaveBeenCalledWith({
    version: 3,
    status: 'CANCELLED',
    returnToStock: false,
    cancelReason: 'Khách không nhận hàng',
  })
  // The server does not say what the owner chose, so the page must not promise anything.
  expect(screen.queryByText(/Sách đã trở lại kho/)).not.toBeInTheDocument()
})

test('keeps the dialog open when the server cannot be reached', async () => {
  await openOrder(cash, { [`PUT ${ORDER}/status`]: failure(500, 'INTERNAL_ERROR') })
  await press('Hủy đơn')
  await userEvent.type(screen.getByLabelText('Lý do hủy'), 'Hết sách')
  await inDialog('Hủy đơn')
  expect(await within(screen.getByRole('dialog')).findByRole('alert')).toHaveTextContent('Có lỗi xảy ra.')
})

// Changed elsewhere

test('shows the current order when it changed in the meantime', async () => {
  const current = { ...order, ...cash, status: 'CANCELLED', version: 5 }
  const conflict = { status: 409, body: { code: 'ORDER_CHANGED', fields: [], details: { order: current } } }
  await openOrder(cash, { [`PUT ${ORDER}/status`]: conflict })
  await userEvent.type(screen.getByLabelText('Ghi chú riêng'), 'Chưa lưu')
  await press('Xác nhận đơn')
  await inDialog('Xác nhận đơn')
  expect(await screen.findByRole('alert')).toHaveTextContent('Chưa lưu: đơn này vừa được thay đổi ở nơi khác.')
  expect(screen.getByRole('heading', { name: 'Đơn đã hủy' })).toBeInTheDocument()
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  expect(screen.getByLabelText('Ghi chú riêng')).toHaveValue('Chưa lưu')
})

// Delivery details and note

test('corrects the delivery details', async () => {
  const put = vi.fn(() => ({ body: { ...order, phone: '0900000456', version: 4 } }))
  await openOrder({}, { [`PUT ${ORDER}/delivery`]: put })
  await press('Sửa thông tin nhận hàng')
  const phone = screen.getByLabelText('Số điện thoại')
  expect(phone).toHaveValue('0900 000 123')
  await userEvent.clear(phone)
  await userEvent.type(phone, '0900{Enter}')
  await waitFor(() => expect(phone).toHaveAccessibleDescription(/bắt đầu bằng 03/))
  expect(put).not.toHaveBeenCalled()
  await userEvent.type(phone, ' 000 456{Enter}')
  expect(await screen.findByText('0900 000 456')).toBeInTheDocument()
  expect(button('Sửa thông tin nhận hàng')).toHaveFocus()
  expect(put).toHaveBeenCalledWith({
    version: 3,
    recipientName: 'Nguyễn Thị Mẫu',
    phone: '0900 000 456',
    email: '',
    province: 'Thành phố Hồ Chí Minh',
    ward: 'Phường Bến Thành',
    street: '12 Đường Mẫu',
    deliveryNote: 'Gọi trước khi giao',
  })
})

test('keeps the email address when other details are corrected, also after emails were turned off', async () => {
  const put = vi.fn(() => ({ body: { ...order, version: 4 } }))
  await openOrder({ email: 'mau@example.com' }, { [`PUT ${ORDER}/delivery`]: put })
  expect(screen.getByText('mau@example.com')).toBeInTheDocument()
  await press('Sửa thông tin nhận hàng')
  expect(screen.getByLabelText(/Email/)).toHaveValue('mau@example.com')
  await press('Lưu thay đổi')
  await waitFor(() => expect(put).toHaveBeenCalledWith(expect.objectContaining({ email: 'mau@example.com' })))
})

test('saves the private note', async () => {
  const put = vi.fn(() => ({ body: { ...order, ownerNote: 'Giao buổi tối', version: 4 } }))
  await openOrder({}, { [`PUT ${ORDER}/note`]: put })
  await userEvent.type(screen.getByLabelText('Ghi chú riêng'), 'Giao buổi tối')
  await press('Lưu ghi chú')
  expect(await screen.findByText('Đã lưu ghi chú.')).toBeInTheDocument()
  expect(put).toHaveBeenCalledWith({ version: 3, note: 'Giao buổi tối' })
})

test('says when an order does not exist', async () => {
  open('/quan-ly/don-hang/X', { 'GET /admin/orders/X': failure(404, 'NOT_FOUND') })
  expect(await screen.findByText('Không tìm thấy đơn hàng này.')).toBeInTheDocument()
})

test('says how many filters are in use, and tries again after an error', async () => {
  const server = open('/quan-ly/don-hang?trang-thai=NEW&thanh-toan=UNPAID', {
    'POST /admin/orders/search': failure(500, 'UNEXPECTED'),
  })
  const filters = await screen.findByRole('button', { name: 'Bộ lọc (2)' })
  expect(filters).toHaveAttribute('aria-expanded', 'false')
  await userEvent.click(filters)
  expect(filters).toHaveAttribute('aria-expanded', 'true')
  server['POST /admin/orders/search'] = { body: { orders: [row], total: 1, pages: 1 } }
  await userEvent.click(screen.getByRole('button', { name: 'Thử lại' }))
  expect(await screen.findByRole('link', { name: order.code })).toBeInTheDocument()
})
