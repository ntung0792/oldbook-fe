import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, useLocation, type InitialEntry } from 'react-router'
import { beforeEach, expect, test, vi } from 'vitest'
import { App } from '../../App.tsx'
import { StoreProvider } from '../../components/StoreProvider.tsx'
import { testStore, failure, fakeServer } from '../../test-server.ts'

const on = { body: { clientId: 'client', nonce: 'nonce-1' } }
const signedIn = { body: { signedIn: true, newPasswordRequired: false } }
const phoneAccount = { name: 'Nguyễn Thị Mẫu', phone: '0900000123' }
const googleAccount = { name: 'Trần Văn Mẫu', google: { email: 'mau@example.com' } }
const noOrders = { orders: [], total: 0, pages: 0, unfinished: [] }

type Options = { client_id: string; nonce: string; callback: (answer: { credential: string }) => void }
const google = {
  initialize: vi.fn<(options: Options) => void>(),
  renderButton: vi.fn<(box: HTMLElement, options: object) => void>(),
}

beforeEach(() => {
  google.initialize.mockReset()
  google.renderButton.mockReset()
  vi.stubGlobal('google', { accounts: { id: google } })
  // jsdom does not open dialogs.
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true
  }
  HTMLDialogElement.prototype.close = function () {
    this.open = false
  }
})

const script = () => document.querySelector('script[src="https://accounts.google.com/gsi/client"]')

/** The button is ready. jsdom loads no scripts, so this does it the first time. */
async function buttonShown(times = 1) {
  await waitFor(() => expect(script()).not.toBeNull())
  fireEvent.load(script()!)
  await waitFor(() => expect(google.renderButton).toHaveBeenCalledTimes(times))
}

/** What happens after the customer chose an account in Google's window. */
const googleAnswers = (credential = 'token') =>
  act(async () => google.initialize.mock.lastCall![0].callback({ credential }))

function Address() {
  return <output data-testid="address">{useLocation().pathname}</output>
}

function open(entry: InitialEntry, answers: Parameters<typeof fakeServer>[0] = {}) {
  const server = fakeServer({
    'GET /store': { body: { ...testStore, phone: '0900000000' } },
    'GET /customer/google': on,
    'GET /customer/account': { body: phoneAccount },
    'GET /customer/orders?page=1': { body: noOrders },
    ...answers,
  })
  render(
    <MemoryRouter initialEntries={[entry]}>
      <StoreProvider>
        <App />
        <Address />
      </StoreProvider>
    </MemoryRouter>,
  )
  return server
}

const click = async (name: string) => userEvent.click(await screen.findByRole('button', { name }))

// First, because the script is loaded only once for all tests.
test('keeps the phone sign-in when Google cannot be reached, and tries again on the next page', async () => {
  open('/dang-nhap', { 'POST /customer/session': signedIn })
  await waitFor(() => expect(script()).not.toBeNull())
  fireEvent.error(script()!)
  expect(await screen.findByText(/Hiện không kết nối được với Google/)).toBeInTheDocument()
  expect(script()).toBeNull()
  await userEvent.type(screen.getByLabelText('Số điện thoại / Email / Nick name'), '0900 000 123')
  await userEvent.type(screen.getByLabelText('Mật khẩu'), 'sách cũ hay')
  await click('Đăng nhập')
  await waitFor(() => expect(screen.getByTestId('address').textContent).toBe('/tai-khoan'))
})

test.each(['/dang-nhap', '/dang-ky'])('shows nothing of Google at %s without a client ID', async (path) => {
  document.querySelectorAll('script').forEach((s) => s.remove())
  open(path, { 'GET /customer/google': { body: {} } })
  expect(await screen.findByRole('heading', { level: 1 })).toBeInTheDocument()
  await act(async () => {})
  expect(screen.queryByText(/Google/)).not.toBeInTheDocument()
  expect(script()).toBeNull()
})

test('signs in with Google and returns to the page the customer came from', async () => {
  const signIn = vi.fn((_sent: unknown) => signedIn)
  open({ pathname: '/dang-nhap', state: { from: '/tai-khoan' } }, { 'POST /customer/google/session': signIn })
  await buttonShown()
  expect(google.initialize.mock.lastCall![0]).toMatchObject({ client_id: 'client', nonce: 'nonce-1' })
  // Google never puts a name or email address on a button of this size.
  expect(google.renderButton.mock.lastCall![1]).toMatchObject({ size: 'medium' })
  expect(screen.queryByText(/Lần đầu dùng Google/)).not.toBeInTheDocument()
  await googleAnswers()
  expect(signIn).toHaveBeenCalledWith({ credential: 'token' })
  await waitFor(() => expect(screen.getByTestId('address')).toHaveTextContent('/tai-khoan'))
})

test('registers with Google, without claiming that the account is new', async () => {
  open('/dang-ky', { 'POST /customer/google/session': signedIn, 'GET /customer/account': { body: googleAccount } })
  await buttonShown()
  expect(screen.getByText(/Lần đầu dùng Google sẽ tạo một tài khoản mới/)).toBeInTheDocument()
  await googleAnswers()
  expect(await screen.findByRole('heading', { name: 'Thông tin nhận hàng' })).toBeInTheDocument()
  expect(screen.queryByText(/Đã tạo tài khoản/)).not.toBeInTheDocument()
})

test('prepares the button again when the server refuses the answer', async () => {
  const server = open('/dang-nhap', { 'POST /customer/google/session': failure(401, 'GOOGLE_SIGN_IN_FAILED') })
  await buttonShown()
  server['GET /customer/google'] = { body: { clientId: 'client', nonce: 'nonce-2' } }
  await googleAnswers()
  expect(await screen.findByRole('alert')).toHaveTextContent('Google chưa xác nhận được.')
  await buttonShown(2)
  expect(google.initialize.mock.lastCall![0].nonce).toBe('nonce-2')
})

test.each([
  ['TEMPORARY_PASSWORD_REQUIRED', 'Hãy đăng nhập bằng số điện thoại và mật khẩu tạm'],
  ['ACCOUNT_DISABLED', 'Gọi tiệm theo số 0900 000 000 để được giúp.'],
  ['GOOGLE_UNAVAILABLE', 'Hiện không kết nối được với Google.'],
])('explains %s', async (code, text) => {
  open('/dang-nhap', { 'POST /customer/google/session': failure(401, code) })
  await buttonShown()
  await googleAnswers()
  expect(await screen.findByRole('alert')).toHaveTextContent(text)
})

test('links Google after its confirmation and the password', async () => {
  const link = vi.fn((_sent: unknown): object =>
    failure(400, 'INVALID_INPUT', [{ field: 'currentPassword', code: 'INCORRECT' }]),
  )
  const server = open('/tai-khoan', { 'GET /customer/session': signedIn, 'PUT /customer/google': link })
  const title = await screen.findByRole('heading', { name: 'Đăng nhập bằng Google' })
  const box = within(title.closest<HTMLElement>('.box')!)
  await buttonShown()
  expect(box.queryByLabelText('Mật khẩu hiện tại')).not.toBeInTheDocument()
  await googleAnswers()
  await userEvent.type(box.getByLabelText('Mật khẩu hiện tại'), 'sai')
  await userEvent.click(box.getByRole('button'))
  // A wrong password does not need Google again.
  expect(await box.findByText('Mật khẩu không đúng.')).toBeInTheDocument()

  link.mockReturnValue({ status: 204 })
  server['GET /customer/account'] = { body: { ...phoneAccount, ...{ google: { email: 'mau@example.com' } } } }
  await userEvent.type(box.getByLabelText('Mật khẩu hiện tại'), '!')
  await userEvent.click(box.getByRole('button'))
  expect(await screen.findByText('mau@example.com')).toBeInTheDocument()
  expect(screen.getByText('Đã liên kết với Google.')).toBeInTheDocument()
  expect(link).toHaveBeenLastCalledWith({ credential: 'token', currentPassword: 'sai!' })
})

test('asks for another Google account when this one is taken', async () => {
  open('/tai-khoan', {
    'GET /customer/session': signedIn,
    'PUT /customer/google': failure(409, 'GOOGLE_ACCOUNT_TAKEN'),
  })
  await buttonShown()
  await googleAnswers()
  const box = within(screen.getByText(/Google đã xác nhận/).closest<HTMLElement>('.box')!)
  await userEvent.type(box.getByLabelText('Mật khẩu hiện tại'), 'sách cũ hay')
  await userEvent.click(box.getByRole('button'))
  expect(await box.findByRole('alert')).toHaveTextContent('đã thuộc về một tài khoản khác')
  await buttonShown(2)
})

test('unlinks Google with the password', async () => {
  const unlink = vi.fn((_sent: unknown) => ({ status: 204 }))
  const server = open('/tai-khoan', {
    'GET /customer/session': signedIn,
    'GET /customer/google': { body: {} },
    'GET /customer/account': { body: { ...phoneAccount, google: {} } },
    'POST /customer/google/unlinking': unlink,
  })
  await click('Bỏ liên kết')
  const dialog = within(screen.getByRole('dialog'))
  await userEvent.type(dialog.getByLabelText('Mật khẩu hiện tại'), 'sách cũ hay')
  server['GET /customer/account'] = { body: phoneAccount }
  await userEvent.click(dialog.getByRole('button', { name: 'Bỏ liên kết' }))
  expect(await screen.findByText('Đã bỏ liên kết với Google.')).toBeInTheDocument()
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  expect(unlink).toHaveBeenCalledWith({ currentPassword: 'sách cũ hay' })
})

test('an account without a password has no password forms, and is deleted with Google', async () => {
  const remove = vi.fn((_sent: unknown): object =>
    failure(400, 'INVALID_INPUT', [{ field: 'credential', code: 'OTHER_ACCOUNT' }]),
  )
  open('/tai-khoan', {
    'GET /customer/session': signedIn,
    'GET /customer/account': { body: googleAccount },
    'POST /customer/account/deletion': remove,
  })
  expect(await screen.findByText(/Tài khoản này chưa có mật khẩu/)).toBeInTheDocument()
  expect(screen.queryByRole('heading', { name: 'Đổi mật khẩu' })).not.toBeInTheDocument()
  expect(screen.queryByRole('heading', { name: 'Số điện thoại đăng nhập' })).not.toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Bỏ liên kết' })).not.toBeInTheDocument()

  await click('Xóa tài khoản')
  const dialog = within(screen.getByRole('dialog'))
  await buttonShown()
  await googleAnswers('someone else')
  await userEvent.click(dialog.getByRole('button', { name: 'Xóa tài khoản' }))
  expect(await dialog.findByText(/Đây không phải tài khoản Google bạn dùng/)).toBeInTheDocument()

  remove.mockReturnValue({ status: 204 })
  await buttonShown(2)
  await googleAnswers('the customer')
  await userEvent.click(dialog.getByRole('button', { name: 'Xóa tài khoản' }))
  expect(await screen.findByRole('heading', { name: 'Đã xóa tài khoản' })).toBeInTheDocument()
  expect(remove).toHaveBeenLastCalledWith({ credential: 'the customer' })
})

test('adds a phone number and a password after Google has confirmed', async () => {
  let created = false
  const create = vi.fn()
  open('/tai-khoan', {
    'GET /customer/session': signedIn,
    'GET /customer/account': () => ({
      body: created ? { ...googleAccount, phone: '0900000123' } : { ...googleAccount, contactPhone: '0900000123' },
    }),
    'POST /customer/password': (body) => {
      create(body)
      if (create.mock.calls.length === 1) return { status: 400, body: { code: 'INVALID_INPUT', fields: [{ field: 'phone', code: 'PHONE_TAKEN' }] } }
      created = true
      return { status: 204 }
    },
  })
  await click('Tạo mật khẩu')
  const form = within(screen.getByRole('dialog'))
  await waitFor(() => expect(google.renderButton).toHaveBeenCalled())
  expect(form.queryByLabelText('Số điện thoại đăng nhập')).not.toBeInTheDocument()
  await googleAnswers()
  const phone = form.getByLabelText('Số điện thoại đăng nhập')
  expect(phone).toHaveValue('0900 000 123')
  await userEvent.type(form.getByLabelText('Mật khẩu'), 'sách cũ hay')
  await userEvent.type(form.getByLabelText('Nhập lại mật khẩu'), 'sách cũ hay')
  await userEvent.click(form.getByRole('button', { name: 'Lưu mật khẩu' }))
  // Google's confirmation still counts, so only the number has to be corrected.
  await waitFor(() => expect(phone).toHaveAccessibleDescription(/Số này đã có tài khoản khác/))
  await userEvent.click(form.getByRole('button', { name: 'Lưu mật khẩu' }))
  expect(await screen.findByText('Đã tạo mật khẩu.')).toBeInTheDocument()
  expect(create).toHaveBeenLastCalledWith({ phone: '0900000123', newPassword: 'sách cũ hay', credential: 'token' })
  expect(await screen.findByRole('heading', { name: 'Đổi mật khẩu' })).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Bỏ liên kết' })).toBeInTheDocument()
})

test('does not use Google for the admin pages', async () => {
  const session = vi.fn(() => signedIn)
  open('/dang-nhap', { 'POST /customer/google/session': session })
  await waitFor(() => expect(google.renderButton).toHaveBeenCalled())
  const box = document.querySelector('.google-button')!.parentElement
  expect(box).not.toHaveAttribute('inert')
  await userEvent.click(screen.getByRole('checkbox', { name: 'Vào trang admin' }))
  expect(box).toHaveAttribute('inert')
  await googleAnswers()
  expect(session).not.toHaveBeenCalled()
})
