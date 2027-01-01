import { expect } from '@playwright/test'
import { newGoogleUser, pressGoogle } from './google.ts'
import {
  addBook,
  cancelOrder,
  changeStatus,
  enterLookupPhone,
  forgetEarlierOrders,
  goToCheckout,
  goToReview,
  newPhone,
  newTitle,
  placeOrder,
  ship,
  signIn,
} from './helpers.ts'
import { expectEmails, lastEmail, newEmail } from './mailbox.ts'
import { test } from './test.ts'

test.beforeEach(forgetEarlierOrders)

test('a guest hears about every step of the order, once', async ({ page: owner, browser }) => {
  const customer = await (await browser.newContext()).newPage()
  const title = newTitle()
  const email = newEmail()
  await signIn(owner)
  await addBook(owner, title, 1)
  const phone = await goToReview(customer, title, email)
  const code = await placeOrder(customer)

  const placed = `Tiệm đã nhận đơn ${code}`
  await expectEmails(code, email, [placed])
  await expectEmails(code, 'chutiem@example.com', [`Đơn mới ${code}, 75.000\u00a0₫`])
  const { Text } = await lastEmail(code, email)
  expect(Text).toContain(title)
  expect(Text).toContain('Số tài khoản')
  // A mistyped address can belong to someone else.
  expect(Text).not.toMatch(new RegExp(`Nguyễn Thị Mẫu|12 Đường Mẫu|${phone}`))

  await owner.goto(`/quan-ly/don-hang/${code}`)
  await owner.getByRole('button', { name: 'Đánh dấu đã thanh toán' }).click()
  await changeStatus(owner, 'Xác nhận đơn')
  await expectEmails(code, email, [placed, `Đơn ${code} đã được xác nhận`])
  await ship(owner, 'GHN8K2M4T7')
  await expectEmails(code, email, [placed, `Đơn ${code} đã được xác nhận`, `Đơn ${code} đang được giao`])
  const shipped = await lastEmail(code, email)
  expect(shipped.Text).toContain('GHN8K2M4T7')
  await changeStatus(owner, 'Hoàn thành đơn')
  await expectEmails(code, email, [
    placed,
    `Đơn ${code} đã được xác nhận`,
    `Đơn ${code} đang được giao`,
    `Đơn ${code} đã hoàn thành`,
  ])
  // The page shows by itself that the last one was sent.
  await expect(owner.getByText(/^Đã gửi \d/)).toHaveCount(4)

  // In a browser that knows nothing about the order, the link in the email asks for the phone number.
  const stranger = await (await browser.newContext()).newPage()
  await stranger.goto(/href="([^"]+)"/.exec(shipped.HTML)![1])
  await stranger.getByRole('dialog').getByLabel('Số điện thoại').fill('0900000999')
  await stranger.keyboard.press('Enter')
  await expect(stranger.getByText('Số điện thoại hoặc mã đơn hàng không đúng.')).toBeVisible()
  await expect(stranger.getByText(title)).toHaveCount(0)
  await enterLookupPhone(stranger, code, phone)
  await expect(stranger.getByText(title)).toBeVisible()
})

test('a customer with Google hears that the order was cancelled', async ({ page: owner, browser }) => {
  const customer = await (await browser.newContext()).newPage()
  const title = newTitle()
  const user = newGoogleUser()
  await signIn(owner)
  await addBook(owner, title, 1)
  await customer.goto('/dang-ky')
  await pressGoogle(customer, user)
  await expect(customer.getByRole('heading', { name: 'Thông tin nhận hàng' })).toBeVisible()

  await goToCheckout(customer, title)
  await expect(customer.getByLabel('Email')).toHaveValue(user.email)
  await customer.getByLabel('Số điện thoại').fill(newPhone())
  await customer.getByLabel('Tỉnh hoặc thành phố').selectOption('Huế')
  await customer.getByLabel('Phường hoặc xã').fill('Phường Mẫu')
  await customer.getByLabel('Số nhà, tên đường').fill('12 Đường Mẫu')
  await customer.getByRole('radio', { name: 'Tiền mặt' }).check()
  await customer.getByRole('button', { name: 'Xem lại đơn hàng' }).click()
  const code = await placeOrder(customer)
  await expectEmails(code, user.email, [`Tiệm đã nhận đơn ${code}`])
  // The customer is signed in, so the link opens the order directly.
  await customer.goto(/href="([^"]+)"/.exec((await lastEmail(code, user.email)).HTML)![1])
  await expect(customer.getByRole('heading', { name: code })).toBeVisible()
  await expect(customer.getByText(user.name)).toBeVisible()

  await owner.goto(`/quan-ly/don-hang/${code}`)
  await cancelOrder(owner, 'Sách bị hỏng')
  await expectEmails(code, user.email, [`Tiệm đã nhận đơn ${code}`, `Đơn ${code} đã bị hủy`])
  expect((await lastEmail(code, user.email)).HTML).toContain('Lý do: Sách bị hỏng')
})
