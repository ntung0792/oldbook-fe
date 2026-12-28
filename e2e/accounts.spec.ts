import { expect, type Page } from '@playwright/test'
import {
  addBook,
  createTemporaryPassword,
  CUSTOMER_PASSWORD,
  customerSignIn,
  forgetEarlierOrders,
  goToCheckout,
  goToReview,
  lookUp,
  newPhone,
  newTitle,
  placeOrder,
  register,
  setNewPassword,
  signIn,
} from './helpers.ts'
import { test } from './test.ts'

test.beforeEach(forgetEarlierOrders)

const heading = (page: Page, name: string) => page.getByRole('heading', { name, exact: true })

/** Fills in what the account does not know, and goes to the last step. */
async function finishCheckout(page: Page) {
  await page.getByRole('radio', { name: 'Chuyển khoản' }).check()
  await page.getByRole('button', { name: 'Xem lại đơn hàng' }).click()
  await expect(heading(page, 'Xem lại và đặt hàng')).toBeVisible()
}

async function saveAddress(page: Page) {
  await page.goto('/tai-khoan')
  await page.getByLabel('Tỉnh hoặc thành phố').selectOption('Huế')
  await page.getByLabel('Phường hoặc xã').fill('Phường Mẫu')
  await page.getByLabel('Số nhà, tên đường').fill('12 Đường Mẫu')
  await page.getByRole('button', { name: 'Lưu thông tin' }).click()
  await expect(page.getByText('Đã lưu thông tin.')).toBeVisible()
}

test('a customer registers, orders and sees the order', async ({ page, browser }) => {
  const owner = await (await browser.newContext()).newPage()
  const title = newTitle()
  await signIn(owner)
  await addBook(owner, title, 1)

  const phone = newPhone()
  await register(page, phone)
  await saveAddress(page)
  await goToCheckout(page, title)
  await expect(page.getByText('Đã điền sẵn từ tài khoản')).toBeVisible()
  await expect(page.getByLabel('Số nhà, tên đường')).toHaveValue('12 Đường Mẫu')
  await finishCheckout(page)
  const code = await placeOrder(page)

  await page.getByRole('main').getByRole('link', { name: 'Đơn của tôi' }).click()
  await expect(page.getByText('1 đơn, mới nhất trước')).toBeVisible()
  await page.getByRole('link', { name: code }).click()
  await expect(heading(page, code)).toBeVisible()
  await expect(page.getByText('12 Đường Mẫu, Phường Mẫu, Huế')).toBeVisible()
  await expect(page.getByText(title)).toBeVisible()

  // The owner sees it like any other order.
  await owner.goto(`/quan-ly/don-hang/${code}`)
  await expect(owner.getByText('Nguyễn Thị Mẫu')).toBeVisible()
})

test('a guest signs in at checkout and keeps the cart', async ({ page, browser }) => {
  const owner = await (await browser.newContext()).newPage()
  const title = newTitle()
  await signIn(owner)
  await addBook(owner, title, 1)
  const phone = newPhone()
  await register(page, phone)
  await saveAddress(page)
  await page.getByRole('button', { name: 'Đăng xuất', exact: true }).click()
  await expect(page.getByRole('link', { name: 'Đăng nhập' })).toBeVisible()

  await goToCheckout(page, title)
  await page.getByLabel('Ghi chú giao hàng').fill('Gọi trước khi giao')
  await page.getByRole('main').getByRole('link', { name: 'Đăng nhập' }).click()
  await customerSignIn(page, phone, CUSTOMER_PASSWORD)
  await expect(page.getByText('Đã điền sẵn từ tài khoản')).toBeVisible()
  await expect(page.getByLabel('Ghi chú giao hàng')).toHaveValue('Gọi trước khi giao')
  await expect(page.getByLabel('Phường hoặc xã')).toHaveValue('Phường Mẫu')
  await finishCheckout(page)
  await expect(page.getByText(title)).toBeVisible()
  await placeOrder(page)
  await expect(page.getByText('Đơn này cũng có trong')).toBeVisible()
})

test('the owner helps a customer who forgot the password', async ({ page, browser }) => {
  const owner = await (await browser.newContext()).newPage()
  const phone = newPhone()
  await register(page, phone)
  await signIn(owner)
  const temporary = await createTemporaryPassword(owner, phone)

  // The account was signed out by the new password.
  await page.goto('/tai-khoan/don-hang')
  await page.getByRole('link', { name: 'Quên mật khẩu?' }).click()
  await expect(page.getByText('0900 000 000').first()).toBeVisible()
  await page.getByRole('link', { name: 'Quay lại đăng nhập' }).click()
  await customerSignIn(page, phone, temporary)
  await expect(heading(page, 'Đặt mật khẩu mới')).toBeVisible()
  await page.goto('/tai-khoan')
  await setNewPassword(page, 'mua thu ha noi')
  await expect(heading(page, 'Thông tin nhận hàng')).toBeVisible()

  await owner.reload()
  await expect(owner.getByLabel('Số điện thoại hoặc email của khách')).toBeVisible()
  await expect(owner.getByText(temporary)).toBeHidden()
})

test('changing the password signs out the other devices', async ({ page, browser }) => {
  const other = await (await browser.newContext()).newPage()
  const phone = newPhone()
  await register(page, phone)
  await other.goto('/dang-nhap')
  await customerSignIn(other, phone, CUSTOMER_PASSWORD)
  await expect(heading(other, 'Bạn chưa có đơn nào')).toBeVisible()

  await page.goto('/tai-khoan')
  const form = page.locator('form').filter({ has: heading(page, 'Đổi mật khẩu') })
  await form.getByLabel('Mật khẩu hiện tại').fill(CUSTOMER_PASSWORD)
  await form.getByLabel('Mật khẩu mới', { exact: true }).fill('mua thu ha noi')
  await form.getByLabel('Nhập lại mật khẩu mới').fill('mua thu ha noi')
  await form.getByRole('button', { name: 'Đổi mật khẩu' }).click()
  await expect(page.getByText('Đã đổi mật khẩu.')).toBeVisible()

  await other.reload()
  await customerSignIn(other, phone, CUSTOMER_PASSWORD)
  await expect(other.getByText('Thông tin đăng nhập không đúng.')).toBeVisible()
  await page.reload()
  await expect(heading(page, 'Thông tin nhận hàng')).toBeVisible()
})

test('an order stays when its account is deleted', async ({ page, browser }) => {
  const owner = await (await browser.newContext()).newPage()
  const title = newTitle()
  await signIn(owner)
  await addBook(owner, title, 1)
  const phone = newPhone()
  await register(page, phone)
  await saveAddress(page)
  await goToCheckout(page, title)
  await finishCheckout(page)
  const code = await placeOrder(page)

  await page.goto('/tai-khoan')
  await page.getByRole('button', { name: 'Xóa tài khoản' }).click()
  const dialog = page.getByRole('dialog')
  await expect(dialog.getByText(code)).toBeVisible()
  await dialog.getByLabel('Mật khẩu hiện tại').fill(CUSTOMER_PASSWORD)
  await dialog.getByRole('button', { name: 'Xóa tài khoản' }).click()
  await expect(heading(page, 'Đã xóa tài khoản')).toBeVisible()

  await lookUp(page, code, phone)
  await expect(page.getByText('Nguyễn Thị Mẫu')).toBeHidden()
  await page.goto('/dang-nhap')
  await customerSignIn(page, phone, CUSTOMER_PASSWORD)
  await expect(page.getByText('Thông tin đăng nhập không đúng.')).toBeVisible()
})

test('the owner and a customer can use the same browser', async ({ page: owner, context }) => {
  const customer = await context.newPage()
  const phone = newPhone()
  await signIn(owner)
  await register(customer, phone)

  // Each sign-out ends only one of the two sessions.
  await customer.goto('/tai-khoan')
  await customer.getByRole('button', { name: 'Đăng xuất', exact: true }).click()
  await expect(customer.getByRole('link', { name: 'Đăng nhập' })).toBeVisible()
  await owner.reload()
  await expect(owner.getByRole('heading', { name: 'Đơn hàng', level: 1 })).toBeVisible()

  await customer.goto('/dang-nhap')
  await customerSignIn(customer, phone, CUSTOMER_PASSWORD)
  await expect(heading(customer, 'Bạn chưa có đơn nào')).toBeVisible()
  await owner.getByRole('button', { name: 'Đăng xuất', exact: true }).click()
  await expect(heading(owner, 'Đăng nhập quản lý')).toBeVisible()
  await customer.reload()
  await expect(heading(customer, 'Bạn chưa có đơn nào')).toBeVisible()
})

test('a customer sees nothing of another customer or of the owner', async ({ page, browser }) => {
  const owner = await (await browser.newContext()).newPage()
  const other = await (await browser.newContext()).newPage()
  const title = newTitle()
  await signIn(owner)
  await addBook(owner, title, 1)
  // The order of a guest is as private as the order of another account.
  await goToReview(other, title)
  const code = await placeOrder(other)

  await register(page, newPhone())
  await page.goto(`/tai-khoan/don-hang/${code}`)
  await expect(heading(page, 'Không tìm thấy đơn hàng')).toBeVisible()
  await expect(page.getByText(title)).toBeHidden()

  await page.getByRole('contentinfo').getByRole('link', { name: 'Dành cho chủ tiệm' }).click()
  await expect(heading(page, 'Đăng nhập quản lý')).toBeVisible()
  await page.goto(`/quan-ly/don-hang/${code}`)
  await expect(heading(page, 'Đăng nhập quản lý')).toBeVisible()
  await expect(page.getByText(title)).toBeHidden()
  // The server refuses too, not only the website.
  for (const address of [`orders/${code}`, 'settings', 'books']) {
    expect((await page.request.get(`/api/admin/${address}`)).status(), address).toBe(401)
  }
})
