import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { expect, test, vi } from 'vitest'
import { App } from '../../App.tsx'
import { StoreProvider } from '../../components/StoreProvider.tsx'
import { demoStore, failure, fakeServer } from '../../test-server.ts'

const open = (path = '/quan-ly/cai-dat') =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <StoreProvider>
        <App />
      </StoreProvider>
    </MemoryRouter>,
  )

const demoSettings = {
  mode: 'DEMO',
  name: 'Tiệm Sách Cũ',
  phone: '0900 000 000',
  email: null,
  deliveryFee: 30000,
  bank: { bankName: 'Ngân hàng Demo', accountNumber: '0000 0000 0000', accountHolder: 'TAI KHOAN GIA' },
}
const realSettings = {
  ...demoSettings,
  mode: 'REAL',
  deliveryFee: null,
  bank: { bankName: null, accountNumber: null, accountHolder: null },
}
const signedIn = { 'GET /admin/session': { body: { username: 'chutiem' } } }
const signedOut = { 'GET /admin/session': failure(401, 'SIGN_IN_REQUIRED') }

const signIn = async () => {
  await userEvent.type(await screen.findByLabelText('Tên đăng nhập'), 'chutiem')
  await userEvent.type(screen.getByLabelText('Mật khẩu'), 'mat khau dai{Enter}')
}

test('asks for sign-in first, then opens the page that was asked for', async () => {
  const post = vi.fn(() => ({ body: { username: 'chutiem' } }))
  fakeServer({ ...signedOut, 'POST /admin/session': post, 'GET /admin/settings': { body: demoSettings } })
  open()
  expect(await screen.findByRole('heading', { name: 'Đăng nhập quản lý' })).toBeInTheDocument()
  expect(screen.getByText('Trang demo.')).toBeInTheDocument()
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

test('signs out', async () => {
  fakeServer({ ...signedIn, 'GET /admin/settings': { body: demoSettings }, 'DELETE /admin/session': { status: 204 } })
  open()
  await userEvent.click(await screen.findByRole('button', { name: 'Đăng xuất' }))
  expect(await screen.findByRole('heading', { name: 'Đăng nhập quản lý' })).toBeInTheDocument()
})

test('returns to sign-in when the session has ended', async () => {
  fakeServer({
    ...signedIn,
    'GET /admin/settings': { body: demoSettings },
    'PUT /admin/settings': failure(401, 'SIGN_IN_REQUIRED'),
  })
  open()
  await userEvent.click(await screen.findByRole('button', { name: 'Lưu cài đặt' }))
  expect(await screen.findByRole('heading', { name: 'Đăng nhập quản lý' })).toBeInTheDocument()
})

test('locks the bank details in demo mode and does not send them', async () => {
  const put = vi.fn(() => ({ body: demoSettings }))
  fakeServer({ ...signedIn, 'GET /admin/settings': { body: demoSettings }, 'PUT /admin/settings': put })
  open()
  expect(await screen.findByLabelText('Ngân hàng')).toBeDisabled()
  expect(screen.getByLabelText('Số tài khoản')).toHaveValue('0000 0000 0000')
  expect(screen.getByLabelText('Phí giao hàng mỗi đơn (₫)')).toHaveValue('30.000')
  await userEvent.click(screen.getByRole('button', { name: 'Lưu cài đặt' }))
  expect(await screen.findByRole('status')).toHaveTextContent('Đã lưu cài đặt.')
  expect(put).toHaveBeenCalledWith({ name: 'Tiệm Sách Cũ', phone: '0900 000 000', email: '', deliveryFee: 30000 })
})

test('saves the bank details in real mode and updates the store name everywhere', async () => {
  const saved = { ...realSettings, name: 'Tiệm Mới', deliveryFee: 0 }
  const put = vi.fn(() => ({ body: saved }))
  const answers = fakeServer({
    'GET /store': { body: { ...demoStore, mode: 'REAL' } },
    ...signedIn,
    'GET /admin/settings': { body: realSettings },
    'PUT /admin/settings': put,
  })
  open()
  const fee = await screen.findByLabelText('Phí giao hàng mỗi đơn (₫)')
  expect(screen.queryByText('Trang demo.')).not.toBeInTheDocument()
  expect(fee).toHaveAccessibleDescription(/Khách chưa thể đặt hàng/)
  await userEvent.type(fee, '0')
  await userEvent.type(screen.getByLabelText('Ngân hàng'), 'Ngân hàng A')
  answers['GET /store'] = { body: { ...demoStore, mode: 'REAL', name: 'Tiệm Mới' } }
  await userEvent.click(screen.getByRole('button', { name: 'Lưu cài đặt' }))

  await waitFor(() => expect(document.title).toBe('Tiệm Mới'))
  expect(put).toHaveBeenCalledWith(
    expect.objectContaining({
      deliveryFee: 0,
      bank: { bankName: 'Ngân hàng A', accountNumber: '', accountHolder: '' },
    }),
  )
  expect(fee).toHaveAccessibleDescription('Chỉ áp dụng cho đơn đặt sau khi lưu.')
})

test('shows errors next to the fields and keeps the entered values', async () => {
  fakeServer({
    ...signedIn,
    'GET /admin/settings': { body: demoSettings },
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

test('changes the password', async () => {
  const answers = fakeServer({
    ...signedIn,
    'GET /admin/settings': { body: demoSettings },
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
  fakeServer({ ...signedIn, 'GET /admin/settings': { body: demoSettings }, 'DELETE /admin/sessions': signOut })
  open()
  await userEvent.click(await screen.findByRole('button', { name: 'Đăng xuất mọi thiết bị' }))
  await userEvent.click(
    within(screen.getByRole('dialog')).getByRole('button', { name: 'Đăng xuất mọi thiết bị' }),
  )
  expect(await screen.findByRole('heading', { name: 'Đăng nhập quản lý' })).toBeInTheDocument()
  expect(signOut).toHaveBeenCalledTimes(1)
})
