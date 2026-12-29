import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { expect, test, vi } from 'vitest'
import { App } from '../../App.tsx'
import { StoreProvider } from '../../components/StoreProvider.tsx'
import { cutOutQrCode } from '../../lib/qr.ts'
import { testStore, failure, fakeServer, type Answer } from '../../test-server.ts'

// The test environment has no pictures. The browser tests use the real function.
vi.mock('../../lib/qr.ts', () => ({ cutOutQrCode: vi.fn() }))

const open = (path = '/quan-ly/cai-dat') =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <StoreProvider>
        <App />
      </StoreProvider>
    </MemoryRouter>,
  )

const filledSettings = {
  name: 'Tiệm Sách Cũ',
  phone: '0900 000 000',
  email: null,
  deliveryFee: 30000,
  bank: { bankName: 'Ngân hàng Mẫu', accountNumber: '0000 0000 0000', accountHolder: 'NGUYEN THI MAU' },
}
const newSettings = {
  ...filledSettings,
  deliveryFee: null,
  bank: { bankName: null, accountNumber: null, accountHolder: null },
}
const signedIn = { 'GET /admin/session': { body: { username: 'chutiem' } } }
const homePage = { 'POST /books/search': { body: { books: [], total: 0, pages: 0 } } }
const signedOut = { 'GET /admin/session': failure(401, 'SIGN_IN_REQUIRED') }

const signIn = async () => {
  await userEvent.type(await screen.findByLabelText('Tên đăng nhập'), 'chutiem')
  await userEvent.type(screen.getByLabelText('Mật khẩu'), 'mat khau dai{Enter}')
}

test('asks for sign-in first, then opens the page that was asked for', async () => {
  const post = vi.fn(() => ({ body: { username: 'chutiem' } }))
  fakeServer({ ...signedOut, 'POST /admin/session': post, 'GET /admin/settings': { body: filledSettings } })
  open()
  expect(await screen.findByRole('heading', { name: 'Đăng nhập quản lý' })).toBeInTheDocument()
  await signIn()
  expect(await screen.findByRole('heading', { name: 'Cài đặt' })).toBeInTheDocument()
  expect(post).toHaveBeenCalledWith({ username: 'chutiem', password: 'mat khau dai' })
})

test('explains a failed sign-in and keeps what was entered', async () => {
  fakeServer({ ...signedOut, 'POST /admin/session': failure(401, 'SIGN_IN_FAILED') })
  open()
  await signIn()
  expect(await screen.findByRole('alert')).toHaveTextContent('Thông tin đăng nhập không đúng.')
  expect(screen.getByLabelText('Tên đăng nhập')).toHaveValue('chutiem')
  expect(screen.getByLabelText('Mật khẩu')).toHaveValue('mat khau dai')
})

test('locks the form after too many attempts', async () => {
  fakeServer({ ...signedOut, 'POST /admin/session': failure(429, 'TOO_MANY_ATTEMPTS') })
  open()
  await signIn()
  expect(await screen.findByRole('alert')).toHaveTextContent('Vui lòng thử lại sau 15 phút.')
  expect(screen.getByLabelText('Mật khẩu')).toBeDisabled()
  expect(screen.getByRole('button', { name: 'Đăng nhập' })).toBeDisabled()
})

test('opens the home page after signing out', async () => {
  fakeServer({
    ...signedIn,
    ...homePage,
    'GET /admin/settings': { body: filledSettings },
    'DELETE /admin/session': { status: 204 },
  })
  open()
  await userEvent.click(await screen.findByRole('button', { name: 'Đăng xuất' }))
  expect(await screen.findByRole('link', { name: 'Đăng nhập' })).toBeInTheDocument()
  expect(screen.queryByText('Quản lý cửa hàng')).not.toBeInTheDocument()
})

test('stays on the page when signing out fails', async () => {
  fakeServer({
    ...signedIn,
    'GET /admin/settings': { body: filledSettings },
    'DELETE /admin/session': failure(500, 'INTERNAL_ERROR'),
  })
  open()
  await userEvent.click(await screen.findByRole('button', { name: 'Đăng xuất' }))
  expect(await screen.findByRole('alert')).toBeInTheDocument()
  expect(screen.getByRole('heading', { name: 'Cài đặt' })).toBeInTheDocument()
})

test('returns to sign-in when the session has ended', async () => {
  fakeServer({
    ...signedIn,
    'GET /admin/settings': { body: filledSettings },
    'PUT /admin/settings': failure(401, 'SIGN_IN_REQUIRED'),
  })
  open()
  await userEvent.click(await screen.findByRole('button', { name: 'Lưu cài đặt' }))
  expect(await screen.findByRole('heading', { name: 'Đăng nhập quản lý' })).toBeInTheDocument()
})

test('saves the bank details and updates the store name everywhere', async () => {
  const saved = { ...newSettings, name: 'Tiệm Mới', deliveryFee: 0 }
  const put = vi.fn(() => ({ body: saved }))
  const answers = fakeServer({
    'GET /store': { body: testStore },
    ...signedIn,
    'GET /admin/settings': { body: newSettings },
    'PUT /admin/settings': put,
  })
  open()
  const fee = await screen.findByLabelText('Phí giao hàng mỗi đơn (₫)')
  expect(fee).toHaveAccessibleDescription(/Khách chưa thể đặt hàng/)
  await userEvent.type(fee, '0')
  await userEvent.type(screen.getByLabelText('Ngân hàng'), 'Ngân hàng A')
  await userEvent.type(screen.getByLabelText(/Địa chỉ cửa hàng/), '12 Đường Mẫu')
  answers['GET /store'] = { body: { ...testStore, name: 'Tiệm Mới' } }
  await userEvent.click(screen.getByRole('button', { name: 'Lưu cài đặt' }))

  await waitFor(() => expect(document.title).toBe('Tiệm Mới'))
  expect(put).toHaveBeenCalledWith(
    expect.objectContaining({
      address: '12 Đường Mẫu',
      deliveryFee: 0,
      bank: { bankName: 'Ngân hàng A', accountNumber: '', accountHolder: '', qrCode: '' },
    }),
  )
  expect(fee).toHaveAccessibleDescription('Chỉ áp dụng cho đơn đặt sau khi lưu.')
})

test('changes the amount for free delivery, and turns it off', async () => {
  const put = vi.fn(() => ({ body: filledSettings }))
  const settings = { ...filledSettings, freeDeliveryFrom: 500000 }
  fakeServer({ ...signedIn, 'GET /admin/settings': { body: settings }, 'PUT /admin/settings': put })
  open()
  const amount = await screen.findByLabelText(/Miễn phí giao hàng cho đơn từ/)
  expect(amount).toHaveValue('500.000')
  const save = () => userEvent.click(screen.getByRole('button', { name: 'Lưu cài đặt' }))
  await userEvent.clear(amount)
  await userEvent.type(amount, '300.000')
  await save()
  await waitFor(() => expect(put).toHaveBeenLastCalledWith(expect.objectContaining({ freeDeliveryFrom: 300000 })))
  await userEvent.clear(amount)
  await save()
  await waitFor(() => expect(put).toHaveBeenLastCalledWith(expect.objectContaining({ freeDeliveryFrom: 0 })))
})

test('adds, replaces and removes the QR code of the bank account', async () => {
  const cutOut = vi.mocked(cutOutQrCode)
  const put = vi.fn(() => ({ body: filledSettings }))
  fakeServer({ ...signedIn, 'GET /admin/settings': { body: filledSettings }, 'PUT /admin/settings': put })
  const { container } = open()
  const add = await screen.findByRole('button', { name: 'Thêm ảnh' })
  const choose = () =>
    userEvent.upload(container.querySelector<HTMLInputElement>('input[type=file]')!, new File(['x'], 'a.png', { type: 'image/png' }))
  const save = async (qrCode: string) => {
    await userEvent.click(screen.getByRole('button', { name: 'Lưu cài đặt' }))
    expect(put).toHaveBeenLastCalledWith(
      expect.objectContaining({ bank: { ...filledSettings.bank, qrCode } }),
    )
  }

  cutOut.mockResolvedValueOnce(undefined)
  await choose()
  expect(await screen.findByRole('alert')).toHaveTextContent('Không tìm thấy mã QR trong ảnh này.')
  expect(add).toBeInTheDocument()

  cutOut.mockResolvedValueOnce('data:image/png;base64,first')
  await choose()
  const picture = await screen.findByRole('img', { name: 'Mã QR của tài khoản' })
  expect(picture).toHaveAttribute('src', 'data:image/png;base64,first')
  expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Đổi ảnh' })).toHaveFocus()
  await save('data:image/png;base64,first')

  cutOut.mockResolvedValueOnce('data:image/png;base64,second')
  await choose()
  await waitFor(() => expect(picture).toHaveAttribute('src', 'data:image/png;base64,second'))
  await save('data:image/png;base64,second')

  await userEvent.click(screen.getByRole('button', { name: 'Xóa ảnh' }))
  expect(screen.getByRole('button', { name: 'Thêm ảnh' })).toHaveFocus()
  await save('')
})

test('shows errors next to the fields and keeps the entered values', async () => {
  fakeServer({
    ...signedIn,
    'GET /admin/settings': { body: filledSettings },
    'PUT /admin/settings': failure(400, 'INVALID_INPUT', [{ field: 'phone', code: 'INVALID' }]),
  })
  open()
  const phone = await screen.findByLabelText('Điện thoại liên hệ')
  await userEvent.clear(phone)
  await userEvent.type(phone, 'abc')
  await userEvent.click(screen.getByRole('button', { name: 'Lưu cài đặt' }))
  await waitFor(() => expect(phone).toHaveAccessibleDescription('Số điện thoại chưa đúng.'))
  expect(phone).toHaveValue('abc')
  expect(phone).toHaveFocus()

  const fee = screen.getByLabelText('Phí giao hàng mỗi đơn (₫)')
  await userEvent.clear(fee)
  await userEvent.type(fee, '1.5{Enter}')
  await waitFor(() => expect(fee).toHaveAccessibleDescription('Nhập số tiền, ví dụ 30.000.'))
})

test('saves the policies, and explains when they are too long', async () => {
  const put = vi.fn((): Answer => failure(400, 'INVALID_INPUT', [{ field: 'policies', code: 'LENGTH' }]))
  fakeServer({ ...signedIn, 'GET /admin/settings': { body: { ...filledSettings, policies: 'Đổi trả' } }, 'PUT /admin/settings': put })
  open()
  const policies = await screen.findByLabelText(/Chính sách của tiệm/)
  expect(policies).toHaveValue('Đổi trả')
  await userEvent.type(policies, '{Enter}Trong 3 ngày')
  const save = screen.getByRole('button', { name: 'Lưu cài đặt' })
  await userEvent.click(save)
  await waitFor(() => expect(policies).toHaveAccessibleDescription('Chính sách quá dài. Nhập tối đa 6.000 ký tự.'))
  expect(policies).toHaveFocus()
  expect(put).toHaveBeenLastCalledWith(expect.objectContaining({ policies: 'Đổi trả\nTrong 3 ngày' }))

  put.mockReturnValue({ body: filledSettings })
  await userEvent.clear(policies)
  await userEvent.click(save)
  expect(await screen.findByText('Đã lưu cài đặt.')).toBeInTheDocument()
  expect(put).toHaveBeenLastCalledWith(expect.objectContaining({ policies: '' }))
})

test('changes the password', async () => {
  const answers = fakeServer({
    ...signedIn,
    'GET /admin/settings': { body: filledSettings },
    'PUT /admin/password': failure(400, 'INVALID_INPUT', [{ field: 'currentPassword', code: 'INCORRECT' }]),
  })
  open()
  const form = (await screen.findByRole('heading', { name: 'Đổi mật khẩu của bạn' })).closest('form')!
  const field = (label: string) => within(form).getByLabelText(label)
  await userEvent.type(field('Mật khẩu hiện tại'), 'cu')
  await userEvent.type(field('Mật khẩu mới'), 'mat khau moi 1')
  await userEvent.type(field('Nhập lại mật khẩu mới'), 'mat khau moi 2{Enter}')
  await waitFor(() =>
    expect(field('Nhập lại mật khẩu mới')).toHaveAccessibleDescription('Hai mật khẩu mới chưa giống nhau.'),
  )
  await userEvent.type(field('Nhập lại mật khẩu mới'), '{Backspace}1{Enter}')
  await waitFor(() =>
    expect(field('Mật khẩu hiện tại')).toHaveAccessibleDescription('Mật khẩu hiện tại không đúng.'),
  )
  answers['PUT /admin/password'] = { status: 204 }
  await userEvent.type(field('Mật khẩu hiện tại'), '{Enter}')
  expect(await within(form).findByRole('status')).toHaveTextContent('Đã đổi mật khẩu.')
  expect(field('Mật khẩu mới')).toHaveValue('')
})

test('signs the owner out on all devices', async () => {
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true
  }
  HTMLDialogElement.prototype.close = function () {
    this.open = false
  }
  const signOut = vi.fn(() => ({ status: 204 }))
  fakeServer({
    ...signedIn,
    ...homePage,
    'GET /admin/settings': { body: filledSettings },
    'DELETE /admin/sessions': signOut,
  })
  open()
  await userEvent.click(await screen.findByRole('button', { name: 'Đăng xuất mọi thiết bị' }))
  await userEvent.click(
    within(screen.getByRole('dialog')).getByRole('button', { name: 'Đăng xuất mọi thiết bị' }),
  )
  expect(await screen.findByRole('link', { name: 'Đăng nhập' })).toBeInTheDocument()
  expect(signOut).toHaveBeenCalledTimes(1)
})
