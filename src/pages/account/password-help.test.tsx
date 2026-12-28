import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { expect, test, vi } from 'vitest'
import { App } from '../../App.tsx'
import { StoreProvider } from '../../components/StoreProvider.tsx'
import { SIGNED_OUT } from '../../lib/api.ts'
import type { Store } from '../../lib/store.ts'
import { testStore, failure, fakeServer } from '../../test-server.ts'

const account = { name: 'Nguyễn Thị Mẫu', phone: '0900000123' }
const forced = { body: { signedIn: true, newPasswordRequired: true } }

function open(path: string, answers: Parameters<typeof fakeServer>[0] = {}, store: Partial<Store> = {}) {
  const server = fakeServer({
    'GET /store': { body: { ...testStore, phone: '0900000000', email: 'lienhe@example.com', ...store } },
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

const click = async (name: string) => userEvent.click(await screen.findByRole('button', { name }))

async function signIn() {
  await userEvent.type(await screen.findByLabelText('Số điện thoại / Email / Nick name'), '0900 000 123')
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
  expect(screen.getByRole('link', { name: 'Quay lại đăng nhập' })).toHaveAttribute('href', '/dang-nhap')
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

test('tells a customer with a disabled account whom to ask', async () => {
  open('/dang-nhap', { 'POST /customer/session': failure(401, 'ACCOUNT_DISABLED') })
  await signIn()
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'Tài khoản này đã bị khóa.Gọi tiệm theo số 0900 000 000 để được giúp. Bạn vẫn có thể đặt hàng không cần tài khoản.',
  )
})
