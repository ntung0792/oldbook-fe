import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { beforeEach, expect, test, vi } from 'vitest'
import { App } from '../../App.tsx'
import { StoreProvider } from '../../components/StoreProvider.tsx'
import { testStore, failure, fakeServer } from '../../test-server.ts'

const address = { province: 'Hà Nội', ward: 'Phường Mẫu', street: '12 Đường Mẫu' }
const account = { name: 'Nguyễn Thị Mẫu', phone: '0900000123', address }
const noOrders = { orders: [], total: 0, pages: 0, unfinished: [] }

beforeEach(() => {
  // jsdom has no dialogs.
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true
  }
  HTMLDialogElement.prototype.close = function () {
    this.open = false
  }
})

async function open(answers: Parameters<typeof fakeServer>[0] = {}) {
  const server = fakeServer({
    'GET /store': { body: testStore },
    'GET /customer/session': { body: { signedIn: true } },
    'GET /customer/account': { body: account },
    'GET /customer/orders?page=1': { body: noOrders },
    ...answers,
  })
  render(
    <MemoryRouter initialEntries={[{ pathname: '/tai-khoan', state: { registered: true } }]}>
      <StoreProvider>
        <App />
      </StoreProvider>
    </MemoryRouter>,
  )
  await screen.findByRole('heading', { name: 'Tài khoản' })
  return server
}

/** One part of the page, for example the form to change the password. */
async function part(heading: string) {
  const title = await screen.findByRole('heading', { name: heading })
  return within(title.closest<HTMLElement>('.box')!)
}

const save = () => userEvent.click(screen.getByRole('button', { name: 'Lưu thông tin' }))

test('saves the name and address, and says so', async () => {
  const answer = vi.fn<(body: unknown) => object>(() => ({ body: account }))
  await open({ 'PUT /customer/account': answer })
  const name = await screen.findByLabelText('Họ tên')
  expect(screen.getByLabelText(/Tỉnh hoặc thành phố/)).toHaveValue('Hà Nội')
  // The browser remembers the registration after a reload, but the address is there by now.
  expect(screen.queryByText('Đã tạo tài khoản.')).not.toBeInTheDocument()
  await userEvent.clear(name)
  await userEvent.type(name, ' Tên mới ')
  await save()
  expect(await screen.findByRole('status')).toHaveTextContent('Đã lưu thông tin.')
  expect(answer).toHaveBeenCalledWith({ name: 'Tên mới', address })
})

test('removes the address when all three parts are empty', async () => {
  const answer = vi.fn<(body: unknown) => object>(() => ({ body: account }))
  await open({ 'PUT /customer/account': answer })
  await userEvent.selectOptions(await screen.findByLabelText(/Tỉnh hoặc thành phố/), '')
  await userEvent.clear(screen.getByLabelText(/Phường hoặc xã/))
  await userEvent.clear(screen.getByLabelText(/Số nhà/))
  await save()
  await screen.findByRole('status')
  expect(answer).toHaveBeenCalledWith({ name: account.name })
})

test('asks for the missing part of an address and keeps the rest', async () => {
  await open()
  const ward = await screen.findByLabelText(/Phường hoặc xã/)
  await userEvent.clear(ward)
  await save()
  expect(ward).toHaveAccessibleDescription('Nhập đủ cả ba phần địa chỉ, hoặc để trống cả ba.')
  expect(ward).toHaveFocus()
  expect(screen.getByLabelText(/Số nhà/)).toHaveValue('12 Đường Mẫu')
})

test('saves and removes the phone number of an account that was created with Google', async () => {
  const withGoogle = { name: account.name, contactPhone: '0900000123', google: { email: 'mau@example.com' } }
  const answer = vi.fn<(body: unknown) => object>(() => ({ body: withGoogle }))
  await open({ 'GET /customer/account': { body: withGoogle }, 'PUT /customer/account': answer })
  const phone = await screen.findByLabelText('Số điện thoại (không bắt buộc)')
  expect(phone).toHaveValue('0900 000 123')
  expect(phone).toHaveAccessibleDescription(/Không dùng để đăng nhập/)
  expect(screen.queryByRole('heading', { name: 'Số điện thoại đăng nhập' })).not.toBeInTheDocument()

  await userEvent.clear(phone)
  await userEvent.type(phone, '123')
  await save()
  expect(phone).toHaveAccessibleDescription(/bắt đầu bằng 03/)
  await userEvent.clear(phone)
  await userEvent.type(phone, '+84 900.000.456')
  await save()
  await screen.findByRole('status')
  expect(answer).toHaveBeenLastCalledWith({ name: account.name, contactPhone: '0900000456' })
  await userEvent.clear(phone)
  await save()
  await waitFor(() => expect(answer).toHaveBeenLastCalledWith({ name: account.name }))
})

test('changes the phone number', async () => {
  const answer = vi.fn<(body: unknown) => object>(() => ({ status: 204 }))
  await open({ 'PUT /customer/phone': answer })
  const form = await part('Số điện thoại đăng nhập')
  expect(form.getByText('0900 000 123')).toBeInTheDocument()
  await userEvent.type(form.getByLabelText('Số điện thoại mới'), '+84 900.000.456')
  await userEvent.type(form.getByLabelText('Mật khẩu hiện tại'), 'sách cũ hay')
  await userEvent.click(form.getByRole('button'))
  expect(await form.findByRole('status')).toHaveTextContent('Đã đổi số điện thoại.')
  expect(form.getByText('0900 000 456')).toBeInTheDocument()
  expect(form.getByLabelText('Mật khẩu hiện tại')).toHaveValue('')
  expect(answer).toHaveBeenCalledWith({ phone: '0900000456', currentPassword: 'sách cũ hay' })
})

test('explains a taken phone number at the field', async () => {
  await open({ 'PUT /customer/phone': failure(400, 'INVALID_INPUT', [{ field: 'phone', code: 'PHONE_TAKEN' }]) })
  const form = await part('Số điện thoại đăng nhập')
  const phone = form.getByLabelText('Số điện thoại mới')
  await userEvent.type(phone, '0900 000 456')
  await userEvent.type(form.getByLabelText('Mật khẩu hiện tại'), 'sách cũ hay')
  await userEvent.click(form.getByRole('button'))
  await waitFor(() => expect(phone).toHaveAccessibleDescription('Số này đã có tài khoản.'))
  expect(phone).toHaveValue('0900 000 456')
  expect(form.queryByRole('alert')).not.toBeInTheDocument()
})

test('changes the password', async () => {
  const answer = vi.fn<(body: unknown) => object>(() => ({ status: 204 }))
  await open({ 'PUT /customer/password': answer })
  const form = await part('Đổi mật khẩu')
  await userEvent.click(form.getByRole('button'))
  expect(form.getByLabelText('Mật khẩu hiện tại')).toHaveAccessibleDescription('Nhập mật khẩu hiện tại.')
  expect(form.getByLabelText('Mật khẩu hiện tại')).toHaveFocus()

  await userEvent.type(form.getByLabelText('Mật khẩu hiện tại'), 'sách cũ hay')
  await userEvent.type(form.getByLabelText('Mật khẩu mới'), 'another password')
  await userEvent.type(form.getByLabelText('Nhập lại mật khẩu mới'), 'another password')
  await userEvent.click(form.getByRole('button'))
  expect(await form.findByRole('status')).toHaveTextContent('Đã đổi mật khẩu.')
  expect(answer).toHaveBeenCalledWith({ currentPassword: 'sách cũ hay', newPassword: 'another password' })
  expect(form.getByLabelText('Mật khẩu mới')).toHaveValue('')
})

test('says how long to wait after too many wrong passwords', async () => {
  await open({ 'PUT /customer/password': failure(429, 'TOO_MANY_ATTEMPTS') })
  const form = await part('Đổi mật khẩu')
  await userEvent.type(form.getByLabelText('Mật khẩu hiện tại'), 'wrong')
  await userEvent.type(form.getByLabelText('Mật khẩu mới'), 'another password')
  await userEvent.type(form.getByLabelText('Nhập lại mật khẩu mới'), 'another password')
  await userEvent.click(form.getByRole('button'))
  expect(await form.findByRole('alert')).toHaveTextContent('Vui lòng thử lại sau 15 phút.')
})

async function openDialog() {
  await userEvent.click((await part('Xóa tài khoản')).getByRole('button', { name: 'Xóa tài khoản' }))
  return within(screen.getByRole('dialog', { name: 'Xóa tài khoản?' }))
}

test('names open orders, and keeps the account after a wrong password', async () => {
  await open({
    'GET /customer/orders?page=1': { body: { ...noOrders, unfinished: ['7KQ4M9XT', 'ABCDEFGH'] } },
    'POST /customer/account/deletion': failure(400, 'INVALID_INPUT', [{ field: 'currentPassword', code: 'INCORRECT' }]),
  })
  const dialog = await openDialog()
  expect(await dialog.findByText('Bạn có 2 đơn chưa hoàn thành.')).toBeInTheDocument()
  expect(dialog.getByText('7KQ4M9XT, ABCDEFGH')).toBeInTheDocument()
  await userEvent.type(dialog.getByLabelText('Mật khẩu hiện tại'), 'wrong')
  await userEvent.click(dialog.getByRole('button', { name: 'Xóa tài khoản' }))
  await waitFor(() =>
    expect(dialog.getByLabelText('Mật khẩu hiện tại')).toHaveAccessibleDescription('Mật khẩu không đúng.'),
  )
  await userEvent.click(dialog.getByRole('button', { name: 'Giữ tài khoản' }))
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
})

test('does not delete anything while the open orders are unknown', async () => {
  await open({ 'GET /customer/orders?page=1': failure(500, 'INTERNAL_ERROR') })
  const dialog = await openDialog()
  expect(await dialog.findByRole('alert')).toBeInTheDocument()
  expect(dialog.getByRole('button', { name: 'Xóa tài khoản' })).toBeDisabled()
})

test('makes the customer a guest after deleting the account', async () => {
  const answer = vi.fn<(body: unknown) => object>(() => ({ status: 204 }))
  await open({ 'POST /customer/account/deletion': answer })
  const dialog = await openDialog()
  await userEvent.type(dialog.getByLabelText('Mật khẩu hiện tại'), 'sách cũ hay')
  await waitFor(() => expect(dialog.getByRole('button', { name: 'Xóa tài khoản' })).toBeEnabled())
  expect(dialog.queryByText(/chưa hoàn thành/)).not.toBeInTheDocument()
  await userEvent.click(dialog.getByRole('button', { name: 'Xóa tài khoản' }))
  expect(await screen.findByRole('heading', { name: 'Đã xóa tài khoản' })).toBeInTheDocument()
  expect(await screen.findByRole('link', { name: 'Đăng nhập' })).toBeInTheDocument()
  expect(document.body).not.toHaveTextContent('Nguyễn Thị Mẫu')
  expect(answer).toHaveBeenCalledWith({ currentPassword: 'sách cũ hay' })
})

test('offers to try again when the account cannot be loaded', async () => {
  const server = await open({ 'GET /customer/account': failure(500, 'INTERNAL_ERROR') })
  await userEvent.click(await screen.findByRole('button', { name: 'Thử lại' }).then((button) => {
    server['GET /customer/account'] = { body: account }
    return button
  }))
  expect(await screen.findByLabelText('Họ tên')).toHaveValue('Nguyễn Thị Mẫu')
})

test('signs out on all devices after asking', async () => {
  const signOut = vi.fn(() => ({ status: 204 }))
  await open({ 'DELETE /customer/sessions': signOut, 'POST /books/search': { body: { books: [], total: 0, pages: 0 } } })
  const section = await part('Đăng xuất mọi thiết bị')
  await userEvent.click(section.getByRole('button', { name: 'Đăng xuất mọi thiết bị' }))
  const dialog = within(screen.getByRole('dialog'))
  await userEvent.click(dialog.getByRole('button', { name: 'Quay lại' }))
  expect(signOut).not.toHaveBeenCalled()

  await userEvent.click(section.getByRole('button', { name: 'Đăng xuất mọi thiết bị' }))
  await userEvent.click(
    within(screen.getByRole('dialog')).getByRole('button', { name: 'Đăng xuất mọi thiết bị' }),
  )
  expect(await screen.findByRole('link', { name: 'Đăng nhập' })).toBeInTheDocument()
  expect(signOut).toHaveBeenCalledTimes(1)
})

test('changes the email address and the nickname with the password', async () => {
  const answer = vi.fn(() => ({ status: 204 }))
  open({
    'GET /store': { body: { ...testStore, emailsOn: true } },
    'GET /customer/account': { body: { ...account, email: 'mau@example.com', emailVerified: true, nickname: 'mot.sach' } },
    'PUT /customer/names': answer,
  })
  const form = await part('Email và nick name')
  expect(form.getByLabelText('Email (không bắt buộc)')).toHaveValue('mau@example.com')
  const nickname = form.getByLabelText('Nick name (không bắt buộc)')
  await userEvent.clear(form.getByLabelText('Email (không bắt buộc)'))
  await userEvent.clear(nickname)
  await userEvent.type(nickname, 'moi')
  await userEvent.type(form.getByLabelText('Mật khẩu hiện tại'), 'sách cũ hay')
  await userEvent.click(form.getByRole('button', { name: 'Lưu email và nick name' }))
  expect(await form.findByText('Đã lưu email và nick name.')).toBeInTheDocument()
  expect(answer).toHaveBeenCalledWith({ nickname: 'moi', currentPassword: 'sách cũ hay' })
  expect(nickname).toHaveValue('moi')
  expect(form.getByLabelText('Mật khẩu hiện tại')).toHaveValue('')
})
