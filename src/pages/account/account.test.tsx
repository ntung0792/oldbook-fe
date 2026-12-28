import { act, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, useLocation, type InitialEntry } from 'react-router'
import { beforeEach, expect, test, vi } from 'vitest'
import { App } from '../../App.tsx'
import { StoreProvider } from '../../components/StoreProvider.tsx'
import { SIGNED_OUT } from '../../lib/api.ts'
import { removeFromCart, setQuantity } from '../../lib/cart.ts'
import { testStore, failure, fakeServer } from '../../test-server.ts'

const book = { id: 1, title: 'Nhà giả kim', author: 'Paulo Coelho', condition: 'GOOD', price: 55000, coverUrl: '/a.jpg' }
const signedIn = { body: { signedIn: true } }

function Address() {
  const { pathname, search } = useLocation()
  return <output data-testid="address">{pathname + search}</output>
}

function open(entry: InitialEntry, answers: Parameters<typeof fakeServer>[0] = {}) {
  const server = fakeServer({
    'GET /store': { body: { ...testStore, checkoutOpen: true, deliveryFee: 30000 } },
    'GET /books?page=1': { body: { books: [], total: 0, pages: 0 } },
    'GET /categories': { body: [] },
    'GET /customer/account': { body: { name: 'Nguyễn Thị Mẫu', phone: '0900000123' } },
    'POST /cart/check': {
      body: { items: [{ bookId: 1, available: 1, book }], subtotal: 0, deliveryFee: 30000, checkoutOpen: true, maxCopies: 10 },
    },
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

beforeEach(() => removeFromCart(1))

const button = (name: string) => screen.getByRole('button', { name })
const address = () => screen.getByTestId('address').textContent

async function signIn() {
  await userEvent.type(await screen.findByLabelText('Số điện thoại / Email / Nick name'), '0900 000 123')
  await userEvent.type(screen.getByLabelText('Mật khẩu'), 'sách cũ hay')
  await userEvent.click(button('Đăng nhập'))
}

async function register(changed: { name?: string; phone?: string; password?: string; repeated?: string } = {}) {
  const { name = ' Nguyễn Thị Mẫu ', phone = '+84 900.000.123', password = 'sách cũ hay' } = changed
  await userEvent.type(await screen.findByLabelText('Họ tên'), name)
  await userEvent.type(screen.getByLabelText('Số điện thoại'), phone)
  await userEvent.type(screen.getByLabelText('Mật khẩu'), password)
  await userEvent.type(screen.getByLabelText('Nhập lại mật khẩu'), changed.repeated ?? password)
  await userEvent.click(button('Tạo tài khoản'))
}

test('names the account link after who is signed in', async () => {
  open('/', { 'GET /customer/session': signedIn })
  expect(await screen.findByRole('link', { name: 'Tài khoản' })).toHaveAttribute('href', '/tai-khoan/don-hang')
  expect(screen.queryByRole('link', { name: 'Đăng nhập' })).not.toBeInTheDocument()
})

test('lets guests use the store when the server cannot say who is signed in', async () => {
  open('/', { 'GET /customer/session': failure(500, 'INTERNAL_ERROR') })
  expect(await screen.findByRole('link', { name: 'Đăng nhập' })).toBeInTheDocument()
})

test('returns to the page the customer came from after signing in', async () => {
  const answer = vi.fn<(body: unknown) => object>(() => signedIn)
  open('/?q=abc', { 'GET /books?q=abc&page=1': { body: { books: [], total: 0, pages: 0 } }, 'POST /customer/session': answer })
  await userEvent.click(await screen.findByRole('link', { name: 'Đăng nhập' }))
  // Going to the registration page and back does not lose the page.
  await userEvent.click(screen.getByRole('link', { name: 'Tạo tài khoản' }))
  await userEvent.click(screen.getAllByRole('link', { name: 'Đăng nhập' })[1])
  await signIn()
  await waitFor(() => expect(address()).toBe('/?q=abc'))
  expect(answer).toHaveBeenCalledWith({ login: '0900 000 123', password: 'sách cũ hay' })
  expect(screen.getByRole('link', { name: 'Tài khoản' })).toBeInTheDocument()
})

test('opens the orders after signing in when no earlier page is known', async () => {
  open('/dang-nhap?from=https://example.com', { 'POST /customer/session': signedIn })
  await signIn()
  await waitFor(() => expect(address()).toBe('/tai-khoan/don-hang'))
})

test('never returns to an address that leads to another website', async () => {
  open({ pathname: '/dang-nhap', state: { from: '//example.com' } }, { 'POST /customer/session': signedIn })
  await signIn()
  await waitFor(() => expect(address()).toBe('/tai-khoan/don-hang'))
})

test('explains a failed sign-in and keeps the phone number', async () => {
  open('/dang-nhap', { 'POST /customer/session': failure(401, 'SIGN_IN_FAILED') })
  await signIn()
  expect(await screen.findByRole('alert')).toHaveTextContent('Thông tin đăng nhập không đúng.')
  expect(screen.getByLabelText('Số điện thoại / Email / Nick name')).toHaveValue('0900 000 123')
})

test('blocks the sign-in form after too many failures', async () => {
  open('/dang-nhap', { 'POST /customer/session': failure(429, 'TOO_MANY_ATTEMPTS') })
  await signIn()
  expect(await screen.findByRole('alert')).toHaveTextContent('Vui lòng thử lại sau 15 phút.')
  expect(button('Đăng nhập')).toBeDisabled()
  expect(screen.getByLabelText('Mật khẩu')).toBeDisabled()
})

test('registers, and then opens the account details', async () => {
  const answer = vi.fn<(body: unknown) => object>(() => ({ status: 201, ...signedIn }))
  open('/dang-ky', { 'POST /customer/account': answer })
  expect(await screen.findByRole('heading', { name: 'Tạo tài khoản' })).toBeInTheDocument()
  await register()
  await waitFor(() => expect(address()).toBe('/tai-khoan'))
  expect(answer).toHaveBeenCalledWith({ name: 'Nguyễn Thị Mẫu', phone: '0900000123', password: 'sách cũ hay' })
  expect(await screen.findByText('Đã tạo tài khoản.')).toBeInTheDocument()
})

test('names every mistake before sending anything', async () => {
  open('/dang-ky')
  await register({ name: 'N', phone: '0900 000', password: 'short', repeated: 'other' })
  expect(screen.getByRole('alert')).toHaveTextContent('Có 4 mục cần sửa.')
  expect(screen.getByLabelText('Họ tên')).toHaveFocus()
  expect(screen.getByLabelText('Họ tên')).toHaveAccessibleDescription('Họ tên cần từ 2 đến 100 ký tự.')
  expect(screen.getByLabelText('Số điện thoại')).toHaveAccessibleDescription(/10 chữ số/)
  expect(screen.getByLabelText('Mật khẩu')).toHaveAccessibleDescription('Mật khẩu cần ít nhất 8 ký tự.')
  expect(screen.getByLabelText('Nhập lại mật khẩu')).toHaveAccessibleDescription('Hai mật khẩu không giống nhau.')
})

test.each([
  ['phone', 'PHONE_TAKEN', 'Số điện thoại', /Số này đã có tài khoản/],
  ['email', 'EMAIL_TAKEN', 'Email (không bắt buộc)', /Email này đã có tài khoản/],
  ['nickname', 'NICKNAME_TAKEN', 'Nick name (không bắt buộc)', /Nick name này đã có người dùng/],
  ['password', 'TOO_COMMON', 'Mật khẩu', /quá dễ đoán/],
])('explains at the field when the server refuses the %s', async (field, code, label, message) => {
  open('/dang-ky', { 'POST /customer/account': failure(400, 'INVALID_INPUT', [{ field, code }]) })
  await register()
  await waitFor(() => expect(screen.getByLabelText(label)).toHaveAccessibleDescription(message))
  expect(screen.getByLabelText(label)).toHaveFocus()
})

test('blocks the registration form after too many attempts', async () => {
  open('/dang-ky', { 'POST /customer/account': failure(429, 'TOO_MANY_ATTEMPTS') })
  await register()
  expect(await screen.findByRole('alert')).toHaveTextContent('Vui lòng thử lại sau 1 giờ')
  expect(button('Tạo tài khoản')).toBeDisabled()
})

test('sends the registration once and says that it is busy', async () => {
  const answer = vi.fn<(body: unknown) => object>(() => ({ status: 201, ...signedIn }))
  open('/dang-ky', { 'POST /customer/account': answer })
  await screen.findByLabelText('Họ tên')
  const { fetch } = globalThis
  let finish = () => {}
  vi.stubGlobal('fetch', async (...request: Parameters<typeof fetch>) => {
    await new Promise<void>((resolve) => (finish = resolve))
    return fetch(...request)
  })
  await register()
  await userEvent.click(button('Đang tạo tài khoản…'))
  expect(screen.getByLabelText('Họ tên')).toHaveAttribute('readonly')
  finish()
  await waitFor(() => expect(address()).toBe('/tai-khoan'))
  expect(answer).toHaveBeenCalledOnce()
})

test('asks guests to sign in on an account page, and then opens that page', async () => {
  open('/tai-khoan', { 'POST /customer/session': signedIn })
  await signIn()
  expect(await screen.findByRole('heading', { name: 'Tài khoản' })).toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'Thông tin tài khoản' })).toHaveAttribute('aria-current', 'page')
  expect(address()).toBe('/tai-khoan')
})

test('says when the session has ended', async () => {
  open('/tai-khoan/don-hang', { 'GET /customer/session': signedIn })
  await screen.findByRole('heading', { name: 'Tài khoản' })
  act(() => void window.dispatchEvent(new Event(SIGNED_OUT)))
  expect(screen.getByRole('alert')).toHaveTextContent('Phiên đăng nhập đã kết thúc.')
  expect(screen.getByRole('heading', { name: 'Đăng nhập' })).toBeInTheDocument()
})

test('forgets the delivery details but not the cart when the customer signs out', async () => {
  setQuantity(1, 'Nhà giả kim', 1)
  open('/dat-hang', { 'GET /customer/session': signedIn, 'DELETE /customer/session': { status: 204 } })
  await userEvent.type(await screen.findByLabelText('Họ tên người nhận'), 'Nguyễn Thị Mẫu')
  await userEvent.click(screen.getByRole('link', { name: 'Tài khoản' }))
  await userEvent.click(await screen.findByRole('button', { name: 'Đăng xuất' }))
  await waitFor(() => expect(address()).toBe('/'))
  expect(await screen.findByRole('link', { name: 'Đăng nhập' })).toBeInTheDocument()

  await userEvent.click(screen.getByRole('link', { name: 'Giỏ hàng 1' }))
  await userEvent.click(await screen.findByRole('link', { name: 'Tiến hành đặt hàng' }))
  expect(await screen.findByLabelText('Họ tên người nhận')).toHaveValue('')
})

test('registers with an email address and a nickname, and checks both first', async () => {
  const answer = vi.fn(() => signedIn)
  open('/dang-ky', { 'POST /customer/account': answer })
  const email = await screen.findByLabelText('Email (không bắt buộc)')
  const nickname = screen.getByLabelText('Nick name (không bắt buộc)')
  await userEvent.type(email, 'mau@example')
  await userEvent.type(nickname, 'mọt sách')
  await register()
  expect(email).toHaveAccessibleDescription(/Email chưa đúng/)
  expect(nickname).toHaveAccessibleDescription(/Từ 3 đến 30 ký tự/)
  expect(answer).not.toHaveBeenCalled()

  await userEvent.clear(email)
  await userEvent.type(email, 'mau@example.com')
  await userEvent.clear(nickname)
  await userEvent.type(nickname, 'mot.sach')
  await userEvent.click(button('Tạo tài khoản'))
  await waitFor(() => expect(address()).toBe('/tai-khoan'))
  expect(answer).toHaveBeenCalledExactlyOnceWith({
    name: 'Nguyễn Thị Mẫu',
    phone: '0900000123',
    email: 'mau@example.com',
    nickname: 'mot.sach',
    password: 'sách cũ hay',
  })
})

test('signs the owner in with "Vào trang admin"', async () => {
  const owner = vi.fn(() => ({ status: 204 }))
  const customer = vi.fn(() => signedIn)
  open('/dang-nhap', {
    'POST /admin/session': owner,
    'POST /customer/session': customer,
    'GET /admin/session': { body: { username: 'chutiem' } },
  })
  await userEvent.click(await screen.findByRole('checkbox', { name: 'Vào trang admin' }))
  expect(screen.queryByRole('link', { name: 'Quên mật khẩu?' })).not.toBeInTheDocument()
  await userEvent.type(screen.getByLabelText('Tên đăng nhập'), 'chutiem')
  await userEvent.type(screen.getByLabelText('Mật khẩu'), 'mật khẩu của tiệm')
  await userEvent.click(button('Đăng nhập'))
  await waitFor(() => expect(address()).toMatch(/^\/quan-ly/))
  expect(owner).toHaveBeenCalledExactlyOnceWith({ username: 'chutiem', password: 'mật khẩu của tiệm' })
  expect(customer).not.toHaveBeenCalled()
})

test('keeps the problems of customers and the owner apart', async () => {
  open('/dang-nhap', { 'POST /admin/session': failure(429, 'TOO_MANY_ATTEMPTS') })
  const admin = await screen.findByRole('checkbox', { name: 'Vào trang admin' })
  await userEvent.click(admin)
  await userEvent.type(screen.getByLabelText('Tên đăng nhập'), 'chutiem')
  await userEvent.type(screen.getByLabelText('Mật khẩu'), 'sai')
  await userEvent.click(button('Đăng nhập'))
  await waitFor(() => expect(button('Đăng nhập')).toBeDisabled())
  await userEvent.click(admin)
  expect(button('Đăng nhập')).toBeEnabled()
  expect(screen.queryByText('Đăng nhập sai quá nhiều lần.')).not.toBeInTheDocument()
})
