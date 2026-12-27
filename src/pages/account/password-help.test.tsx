import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { beforeEach, expect, test, vi } from 'vitest'
import { App } from '../../App.tsx'
import { StoreProvider } from '../../components/StoreProvider.tsx'
import { SIGNED_OUT } from '../../lib/api.ts'
import type { Store } from '../../lib/store.ts'
import { demoStore, failure, fakeServer } from '../../test-server.ts'

const customer = { id: 7, name: 'Nguyễn Thị Mẫu', phone: '0900000123', registeredAt: '2026-12-20T03:00:00Z' }
const temporary = { password: 'K7QM-4XTR-9WHD', validUntil: '2026-12-28T03:30:00Z' }
const account = { name: customer.name, phone: customer.phone }
const forced = { body: { signedIn: true, newPasswordRequired: true } }

function open(path: string, answers: Parameters<typeof fakeServer>[0] = {}, store: Partial<Store> = {}) {
  const server = fakeServer({
    'GET /store': { body: { ...demoStore, phone: '0900000000', email: 'lienhe@example.com', ...store } },
    'GET /admin/session': { body: { username: 'chutiem' } },
    'GET /customer/account': { body: account },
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
  // jsdom does not open dialogs.
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true
  }
  HTMLDialogElement.prototype.close = function () {
    this.open = false
  }
})

const click = async (name: string) => userEvent.click(await screen.findByRole('button', { name }))

async function signIn() {
  await userEvent.type(await screen.findByLabelText('Số điện thoại'), '0900 000 123')
  await userEvent.type(screen.getByLabelText('Mật khẩu'), 'k7qm4xtr9whd')
  await click('Đăng nhập')
}

async function setNewPassword(password: string) {
  for (const label of ['Mật khẩu mới', 'Nhập lại mật khẩu mới']) {
    await userEvent.clear(await screen.findByLabelText(label))
    await userEvent.type(screen.getByLabelText(label), password)
  }
  await click('Lưu và tiếp tục')
}

test.each<[string, Partial<Store>, string]>([
  ['the phone number', {}, 'Gọi tiệm theo số 0900 000 000 và cho biết'],
  ['the email address', { phone: undefined }, 'Viết cho tiệm theo địa chỉ lienhe@example.com và cho biết'],
  ['no contact', { phone: undefined, email: undefined }, 'Liên hệ tiệm và cho biết'],
])('explains what to do after forgetting the password, with %s', async (_, store, text) => {
  open('/quen-mat-khau', {}, store)
  expect((await screen.findAllByRole('listitem'))[0]).toHaveTextContent(text)
  expect(screen.getByText('Trang demo không có người trực điện thoại.')).toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'Quay lại đăng nhập' })).toHaveAttribute('href', '/dang-nhap')
})

test('leaves out the demo warning in real mode', async () => {
  open('/quen-mat-khau', {}, { mode: 'REAL' })
  expect(await screen.findAllByRole('listitem')).toHaveLength(4)
  expect(screen.queryByText(/demo/)).not.toBeInTheDocument()
})

test('asks for a new password after a temporary one, then opens the page that was asked for', async () => {
  const save = vi.fn((_sent: unknown) => failure(400, 'INVALID_INPUT', [{ field: 'newPassword', code: 'TOO_COMMON' }]))
  const server = open('/tai-khoan', { 'POST /customer/session': forced, 'PUT /customer/password': save })
  await signIn()
  expect(await screen.findByRole('heading', { name: 'Đặt mật khẩu mới' })).toHaveFocus()
  // Nothing of the account works yet, so the header still offers signing in.
  expect(screen.getByRole('link', { name: 'Đăng nhập' })).toBeInTheDocument()

  await setNewPassword('12345678')
  expect(await screen.findByText(/quá dễ đoán/)).toBeInTheDocument()
  expect(save).toHaveBeenCalledWith({ newPassword: '12345678' })

  server['PUT /customer/password'] = { status: 204 }
  await setNewPassword('mua thu ha noi')
  expect(await screen.findByRole('heading', { name: 'Thông tin nhận hàng' })).toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'Tài khoản' })).toBeInTheDocument()
})

test.each(['/tai-khoan', '/tai-khoan/don-hang', '/dang-nhap'])(
  'leads from %s to setting a new password, also after reloading',
  async (path) => {
    open(path, { 'GET /customer/session': forced })
    expect(await screen.findByRole('heading', { name: 'Đặt mật khẩu mới' })).toBeInTheDocument()
  },
)

test('can sign out instead of setting a new password', async () => {
  const signOut = vi.fn(() => ({ status: 204 }))
  open('/tai-khoan', { 'GET /customer/session': forced, 'DELETE /customer/session': signOut })
  await click('Đăng xuất')
  expect(await screen.findByRole('heading', { name: 'Đăng nhập' })).toBeInTheDocument()
  expect(signOut).toHaveBeenCalled()
})

test('asks to sign in again when the session ends before the new password is set', async () => {
  open('/tai-khoan', { 'GET /customer/session': forced })
  await screen.findByRole('heading', { name: 'Đặt mật khẩu mới' })
  act(() => void window.dispatchEvent(new Event(SIGNED_OUT)))
  expect(await screen.findByText('Phiên đăng nhập đã kết thúc.')).toBeInTheDocument()
})

test('explains an expired temporary password', async () => {
  open('/dang-nhap', { 'POST /customer/session': failure(401, 'TEMPORARY_PASSWORD_EXPIRED') })
  await signIn()
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'Mật khẩu tạm đã hết hạn.Hãy gọi tiệm để nhận mật khẩu tạm mới.',
  )
})

test('lets the owner create a temporary password, which is shown once', async () => {
  const search = vi.fn((_sent: unknown) => ({ body: customer }))
  const create = vi.fn(() => ({ body: temporary }))
  open('/quan-ly/cai-dat/khach-quen-mat-khau', {
    'POST /admin/customers/search': search,
    'POST /admin/customers/7/temporary-password': create,
  })
  await userEvent.type(await screen.findByLabelText('Số điện thoại của khách'), '0900 000 123{Enter}')
  expect(await screen.findByText('20/12/2026')).toBeInTheDocument()
  expect(search).toHaveBeenCalledWith({ phone: '0900 000 123' })
  expect(screen.getByText('Gọi lại số 0900 000 123 trước khi tiếp tục.')).toBeInTheDocument()

  await click('Tạo mật khẩu tạm')
  expect(screen.getByRole('dialog')).toHaveTextContent('Mật khẩu hiện tại của Nguyễn Thị Mẫu sẽ ngừng hoạt động ngay')
  await click('Quay lại')
  expect(create).not.toHaveBeenCalled()

  await click('Tạo mật khẩu tạm')
  await userEvent.click(screen.getAllByRole('button', { name: 'Tạo mật khẩu tạm' })[1])
  expect(await screen.findByText(temporary.password)).toBeInTheDocument()
  expect(screen.getByRole('heading', { name: 'Mật khẩu tạm của Nguyễn Thị Mẫu' })).toHaveFocus()
  expect(screen.getByText('28/12/2026 10:30')).toBeInTheDocument()
  expect(JSON.stringify({ ...localStorage, ...sessionStorage })).not.toContain(temporary.password)

  // The browser can keep the page when the owner leaves it.
  act(() => void window.dispatchEvent(new Event('pagehide')))
  expect(screen.queryByText(temporary.password)).not.toBeInTheDocument()
})

test('says at the field that no account uses the number, and removes the earlier result', async () => {
  const server = open('/quan-ly/cai-dat/khach-quen-mat-khau', { 'POST /admin/customers/search': { body: customer } })
  const phone = await screen.findByLabelText('Số điện thoại của khách')
  await userEvent.type(phone, '0900000123{Enter}')
  await screen.findByText(customer.name)
  server['POST /admin/customers/search'] = failure(404, 'NOT_FOUND')
  await userEvent.type(phone, '9{Enter}')
  expect(await screen.findByText('Không có tài khoản nào dùng số này.')).toBeInTheDocument()
  expect(phone).toHaveFocus()
  expect(screen.queryByText(customer.name)).not.toBeInTheDocument()
})
