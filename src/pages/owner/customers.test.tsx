import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, useLocation } from 'react-router'
import { beforeAll, expect, test, vi } from 'vitest'
import { App } from '../../App.tsx'
import { StoreProvider } from '../../components/StoreProvider.tsx'
import { failure, fakeServer } from '../../test-server.ts'

const customer = {
  id: 7,
  name: 'Nguyễn Thị Mẫu',
  phone: '0900000123',
  googleLinked: false,
  address: { province: 'Huế', ward: 'Phường Mẫu', street: '12 Đường Mẫu' },
  registeredAt: '2026-12-20T03:00:00Z',
  disabled: false,
}
const withGoogle = { ...customer, id: 8, name: 'Trần Văn Thử', phone: undefined, googleLinked: true, googleEmail: 'thu@example.com' }
const order = {
  code: '7KQ4M9XT',
  placedAt: '2026-12-27T02:14:00Z',
  recipientName: customer.name,
  phone: customer.phone,
  paymentMethod: 'CASH_ON_DELIVERY',
  status: 'SHIPPED',
  paymentStatus: 'UNPAID',
  total: 147000,
  transferOverdue: false,
}
const temporary = { password: 'K7QM-4XTR-9WHD', validUntil: '2026-12-28T03:30:00Z' }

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
  fakeServer({
    'GET /admin/session': { body: { username: 'chutiem' } },
    'GET /admin/customers/7': { body: customer },
    'POST /admin/orders/search': { body: { orders: [], total: 0, pages: 0 } },
    ...answers,
  })
  render(
    <MemoryRouter initialEntries={[path]}>
      <StoreProvider>
        <App />
        <Address />
      </StoreProvider>
    </MemoryRouter>,
  )
}

const press = async (name: string) => userEvent.click(await screen.findByRole('button', { name }))
const inDialog = (name: string) => userEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name }))

// The list

test('lists all accounts, also from the menu', async () => {
  const rows = [
    { ...customer, orders: 4 },
    { ...withGoogle, orders: 0, disabled: true },
    { ...withGoogle, id: 9, contactPhone: '0900000789', orders: 0, disabled: false },
  ]
  open('/quan-ly/cai-dat', {
    'GET /admin/settings': failure(500, 'INTERNAL_ERROR'),
    'POST /admin/customers/list': { body: { customers: rows, total: 3, pages: 1 } },
  })
  await userEvent.click(await screen.findByRole('link', { name: 'Khách hàng' }))
  expect(await screen.findByText('3 tài khoản, mới nhất trước')).toBeInTheDocument()
  const [first, second, third] = screen.getAllByRole('listitem')
  expect(first).toHaveTextContent('Nguyễn Thị Mẫu0900 000 1234 đơnTạo 20/12/2026Đang hoạt động')
  expect(within(first).getByRole('link')).toHaveAttribute('href', '/quan-ly/khach-hang/7')
  expect(second).toHaveTextContent('Trần Văn Thửthu@example.comGoogleChưa có đơnTạo 20/12/2026Đã khóa')
  expect(third).toHaveTextContent('Trần Văn Thử0900 000 789Google')
})

test('searches, but keeps the text out of the address', async () => {
  const list = vi.fn(() => ({ body: { customers: [{ ...customer, orders: 1 }], total: 21, pages: 2 } }))
  open('/quan-ly/khach-hang', { 'POST /admin/customers/list': list })
  await userEvent.type(await screen.findByLabelText('Tìm khách'), ' 0900 000 123 {Enter}')
  await waitFor(() => expect(list).toHaveBeenLastCalledWith({ q: '0900 000 123', page: 1 }))
  await userEvent.click(await screen.findByRole('link', { name: 'Trang sau' }))
  await waitFor(() => expect(list).toHaveBeenLastCalledWith({ q: '0900 000 123', page: 2 }))
  expect(screen.getByTestId('address')).toHaveTextContent('/quan-ly/khach-hang?trang=2')
  // A new search starts on the first page again.
  await userEvent.type(screen.getByLabelText('Tìm khách'), '4{Enter}')
  await waitFor(() => expect(list).toHaveBeenLastCalledWith({ q: '0900 000 1234', page: 1 }))
})

test('says when there are no accounts, or none that match', async () => {
  open('/quan-ly/khach-hang', { 'POST /admin/customers/list': { body: { customers: [], total: 0, pages: 0 } } })
  expect(await screen.findByText('Chưa có tài khoản nào.')).toBeInTheDocument()
  await userEvent.type(screen.getByLabelText('Tìm khách'), 'x{Enter}')
  expect(await screen.findByText('Không tìm thấy tài khoản nào.')).toBeInTheDocument()
})

// One customer

test('shows the details and the orders of a customer', async () => {
  const search = vi.fn(() => ({ body: { orders: [order], total: 1, pages: 1 } }))
  open('/quan-ly/khach-hang/7', { 'POST /admin/orders/search': search })
  expect(await screen.findByRole('heading', { name: 'Đơn hàng (1)' })).toBeInTheDocument()
  expect(search).toHaveBeenCalledWith({ customerId: 7, page: 1 })
  expect(screen.getByText('0900 000 123')).toBeInTheDocument()
  expect(screen.getByText('Chưa liên kết')).toBeInTheDocument()
  expect(screen.getByText('12 Đường Mẫu, Phường Mẫu, Huế')).toBeInTheDocument()
  expect(screen.getByRole('listitem')).toHaveTextContent('7KQ4M9XT27/12/2026 09:14147.000 ₫Đang giaoChưa thanh toán')
  expect(screen.getByRole('link', { name: order.code })).toHaveAttribute('href', '/quan-ly/don-hang/7KQ4M9XT')
})

test('shows the contact number of a Google account, but offers no temporary password for it', async () => {
  const body = { ...withGoogle, contactPhone: '0900000789' }
  open('/quan-ly/khach-hang/8', { 'GET /admin/customers/8': { body } })
  expect(await screen.findByText('0900 000 789')).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Tạo mật khẩu tạm' })).not.toBeInTheDocument()
})

test('offers no temporary password for an account that only uses Google', async () => {
  open('/quan-ly/khach-hang/8', { 'GET /admin/customers/8': { body: withGoogle } })
  expect(await screen.findByText('thu@example.com')).toBeInTheDocument()
  expect(screen.getByText(/không có mật khẩu để đặt lại/)).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Tạo mật khẩu tạm' })).not.toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Khóa tài khoản' })).toBeInTheDocument()
})

test('says when a customer does not exist, for example after the account was deleted', async () => {
  open('/quan-ly/khach-hang/9', { 'GET /admin/customers/9': failure(404, 'NOT_FOUND') })
  expect(await screen.findByText('Không tìm thấy khách hàng này.')).toBeInTheDocument()
  expect(screen.getByRole('link', { name: '‹ Tất cả khách hàng' })).toBeInTheDocument()
})

// Helping and disabling

test('lets the owner create a temporary password, which is shown once', async () => {
  const create = vi.fn(() => ({ body: temporary }))
  open('/quan-ly/khach-hang/7', { 'POST /admin/customers/7/temporary-password': create })
  expect(await screen.findByText('Gọi lại số 0900 000 123 trước khi cấp mật khẩu tạm.')).toBeInTheDocument()

  await press('Tạo mật khẩu tạm')
  expect(screen.getByRole('dialog')).toHaveTextContent('Mật khẩu hiện tại của Nguyễn Thị Mẫu sẽ ngừng hoạt động ngay')
  await inDialog('Quay lại')
  expect(create).not.toHaveBeenCalled()

  await press('Tạo mật khẩu tạm')
  await inDialog('Tạo mật khẩu tạm')
  expect(await screen.findByText(temporary.password)).toBeInTheDocument()
  expect(screen.getByRole('heading', { name: 'Mật khẩu tạm của Nguyễn Thị Mẫu' })).toHaveFocus()
  expect(screen.getByText('28/12/2026 10:30')).toBeInTheDocument()
  expect(JSON.stringify({ ...localStorage, ...sessionStorage })).not.toContain(temporary.password)

  // The browser can keep the page when the owner leaves it.
  act(() => void window.dispatchEvent(new Event('pagehide')))
  expect(screen.queryByText(temporary.password)).not.toBeInTheDocument()
})

test('lets the owner disable an account and enable it again', async () => {
  const change = vi.fn((_sent: unknown) => ({ status: 204 }))
  open('/quan-ly/khach-hang/7', { 'PUT /admin/customers/7/status': change })
  expect(await screen.findByText('Đang hoạt động')).toBeInTheDocument()

  await press('Khóa tài khoản')
  expect(screen.getByRole('dialog')).toHaveTextContent('không thể đăng nhập nữa.Các đơn đã đặt vẫn giữ nguyên.')
  await inDialog('Quay lại')
  expect(change).not.toHaveBeenCalled()

  await press('Khóa tài khoản')
  await inDialog('Khóa tài khoản')
  expect(await screen.findByText('Đã khóa tài khoản.')).toBeInTheDocument()
  expect(change).toHaveBeenLastCalledWith({ disabled: true })
  expect(screen.getByText('Đã khóa')).toBeInTheDocument()
  // A temporary password would not open the account.
  expect(screen.queryByRole('button', { name: 'Tạo mật khẩu tạm' })).not.toBeInTheDocument()

  await press('Mở khóa tài khoản')
  await inDialog('Mở khóa tài khoản')
  expect(await screen.findByText('Đang hoạt động')).toBeInTheDocument()
  expect(change).toHaveBeenLastCalledWith({ disabled: false })
})

test('keeps the dialog open when disabling fails', async () => {
  open('/quan-ly/khach-hang/7', { 'PUT /admin/customers/7/status': failure(500, 'INTERNAL_ERROR') })
  await press('Khóa tài khoản')
  await inDialog('Khóa tài khoản')
  expect(await within(screen.getByRole('dialog')).findByRole('alert')).toHaveTextContent('Có lỗi xảy ra.')
  expect(screen.getByText('Đang hoạt động')).toBeInTheDocument()
})
