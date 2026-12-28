import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { expect, test, vi } from 'vitest'
import { App } from '../../App.tsx'
import { StoreProvider } from '../../components/StoreProvider.tsx'
import { failure, fakeServer, testStore } from '../../test-server.ts'

const account = { name: 'Nguyễn Thị Mẫu', phone: '0900000123', emailVerified: false }
const signedIn = { body: { signedIn: true, newPasswordRequired: false } }
const link = '/xac-nhan-email#secret'

function open(path: string, answers: Parameters<typeof fakeServer>[0] = {}, emailsOn = true) {
  const server = fakeServer({
    'GET /store': { body: { ...testStore, emailsOn } },
    'GET /customer/session': signedIn,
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
const statusBox = () => screen.queryByRole('heading', { name: 'Xác nhận email' })

test('sends the email again for an address that waits', async () => {
  const send = vi.fn(() => ({ status: 204 }))
  open('/tai-khoan', {
    'GET /customer/account': { body: { ...account, pendingEmail: 'moi@example.com' } },
    'POST /customer/email-verification': send,
  })
  expect(await screen.findByText('moi@example.com')).toBeInTheDocument()
  expect(screen.getByLabelText('Email (không bắt buộc)')).toHaveValue('moi@example.com')
  await click('Gửi lại email xác nhận')
  expect(await screen.findByText('Đã gửi email.')).toBeInTheDocument()
  expect(send).toHaveBeenCalledOnce()
})

test('asks to verify an address that was saved before', async () => {
  const server = open('/tai-khoan', { 'GET /customer/account': { body: { ...account, email: 'cu@example.com' } } })
  server['POST /customer/email-verification'] = () => {
    server['GET /customer/account'] = { body: { ...account, email: 'cu@example.com', pendingEmail: 'cu@example.com' } }
    return { status: 204 }
  }
  await click('Gửi email xác nhận')
  expect(await screen.findByRole('button', { name: 'Gửi lại email xác nhận' })).toBeInTheDocument()
  expect(screen.getByText('Đã gửi email.')).toBeInTheDocument()
})

test('says which address counts until the new one is verified', async () => {
  const both = { ...account, email: 'cu@example.com', emailVerified: true, pendingEmail: 'moi@example.com' }
  open('/tai-khoan', {
    'GET /customer/account': { body: both },
    'POST /customer/email-verification': failure(429, 'TOO_MANY_ATTEMPTS'),
  })
  expect(await screen.findByText(/Trong lúc chờ/)).toHaveTextContent('tài khoản vẫn dùng cu@example.com')
  await click('Gửi lại email xác nhận')
  expect(await screen.findByRole('alert')).toHaveTextContent('thử lại sau 1 giờ')
})

test('shows nothing when there is nothing to verify', async () => {
  open('/tai-khoan', { 'GET /customer/account': { body: { ...account, email: 'cu@example.com', emailVerified: true } } })
  expect(await screen.findByLabelText('Email (không bắt buộc)')).toHaveValue('cu@example.com')
  expect(statusBox()).not.toBeInTheDocument()
})

test('keeps the address and offers no field for it while the store sends no emails', async () => {
  const save = vi.fn(() => ({ status: 204 }))
  open(
    '/tai-khoan',
    { 'GET /customer/account': { body: { ...account, email: 'cu@example.com' } }, 'PUT /customer/names': save },
    false,
  )
  await userEvent.type(await screen.findByLabelText('Nick name (không bắt buộc)'), 'mot.sach')
  expect(screen.queryByLabelText('Email (không bắt buộc)')).not.toBeInTheDocument()
  expect(statusBox()).not.toBeInTheDocument()
  await userEvent.type(screen.getAllByLabelText('Mật khẩu hiện tại')[1], 'sách cũ hay')
  await click('Lưu email và nick name')
  await waitFor(() =>
    expect(save).toHaveBeenCalledWith({
      email: 'cu@example.com',
      nickname: 'mot.sach',
      currentPassword: 'sách cũ hay',
    }),
  )
})

test('verifies the address with the link from the email', async () => {
  const verify = vi.fn(() => ({ status: 204 }))
  open(link, { 'PUT /customer/email-verification': verify })
  await screen.findByRole('button', { name: 'Xác nhận email' })
  expect(verify).not.toHaveBeenCalled()
  await click('Xác nhận email')
  expect(await screen.findByText('Đã xác nhận email.')).toBeInTheDocument()
  expect(verify).toHaveBeenCalledExactlyOnceWith({ token: 'secret' })
  await userEvent.click(screen.getByRole('link', { name: 'Đến tài khoản' }))
  expect(await screen.findByRole('heading', { name: 'Tài khoản' })).toBeInTheDocument()
})

test('asks guests to sign in first, and keeps the link', async () => {
  const verify = vi.fn(() => ({ status: 204 }))
  open(link, {
    'GET /customer/session': { body: { signedIn: false, newPasswordRequired: false } },
    'POST /customer/session': signedIn,
    'PUT /customer/email-verification': verify,
  })
  expect(await screen.findByText(/Để xác nhận email, hãy đăng nhập/)).toBeInTheDocument()
  // Also after a detour.
  await userEvent.click(screen.getByRole('link', { name: 'Quên mật khẩu?' }))
  await userEvent.click(await screen.findByRole('link', { name: 'Quay lại đăng nhập' }))
  await userEvent.type(await screen.findByLabelText('Số điện thoại / Email / Nick name'), '0900000123')
  await userEvent.type(screen.getByLabelText('Mật khẩu'), 'sách cũ hay')
  await click('Đăng nhập')
  await click('Xác nhận email')
  expect(await screen.findByText('Đã xác nhận email.')).toBeInTheDocument()
  expect(verify).toHaveBeenCalledWith({ token: 'secret' })
})

test.each([
  [410, 'EMAIL_LINK_EXPIRED', 'Liên kết này không dùng được.'],
  [409, 'EMAIL_TAKEN', 'Email này đã thuộc về một tài khoản khác.'],
])('explains the answer %i %s', async (status, code, message) => {
  open(link, { 'PUT /customer/email-verification': failure(status, code) })
  await click('Xác nhận email')
  expect(await screen.findByRole('alert')).toHaveTextContent(message)
  expect(screen.getByRole('link', { name: 'Đến tài khoản' })).toBeInTheDocument()
})

test('explains a link without its secret', async () => {
  open('/xac-nhan-email')
  expect(await screen.findByText('Liên kết này không dùng được.')).toBeInTheDocument()
})
