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
  OWNER,
  placeOrder,
  register,
  enterEmail,
  setNewPassword,
  signIn,
} from './helpers.ts'
import { newEmail, passwordLink, verificationLink } from './mailbox.ts'
import { test } from './test.ts'

test.beforeEach(forgetEarlierOrders)

const heading = (page: Page, name: string) => page.getByRole('heading', { name, exact: true })

async function signOut(page: Page) {
  await page.getByRole('button', { name: 'Đăng xuất', exact: true }).click()
  await expect(page.getByRole('link', { name: 'Đăng nhập' })).toBeVisible()
}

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

  await page.getByRole('link', { name: 'Tài khoản' }).click()
  await page.getByRole('link', { name: 'Đơn của tôi' }).click()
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
  await expect(heading(owner, 'Khách quên mật khẩu')).toBeVisible()
  await expect(owner.getByText(temporary)).toBeHidden()
})

test('changing the password signs out the other devices', async ({ page, browser }) => {
  const other = await (await browser.newContext()).newPage()
  const phone = newPhone()
  await register(page, phone)
  await other.goto('/dang-nhap')
  await customerSignIn(other, phone, CUSTOMER_PASSWORD)
  await expect(heading(other, 'Thông tin nhận hàng')).toBeVisible()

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
  await expect(heading(customer, 'Thông tin nhận hàng')).toBeVisible()
  await owner.getByRole('button', { name: 'Đăng xuất', exact: true }).click()
  await expect(owner).toHaveURL('/')
  await owner.goto('/quan-ly')
  await expect(heading(owner, 'Đăng nhập quản lý')).toBeVisible()
  await customer.reload()
  await expect(heading(customer, 'Thông tin nhận hàng')).toBeVisible()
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

  await page.goto('/quan-ly')
  await expect(heading(page, 'Đăng nhập quản lý')).toBeVisible()
  await page.goto(`/quan-ly/don-hang/${code}`)
  await expect(heading(page, 'Đăng nhập quản lý')).toBeVisible()
  await expect(page.getByText(title)).toBeHidden()
  // The server refuses too, not only the website.
  for (const address of [`orders/${code}`, 'settings', 'books']) {
    expect((await page.request.get(`/api/admin/${address}`)).status(), address).toBe(401)
  }
})

test('a customer signs in with a phone number, an email address and a nickname', async ({ page }) => {
  const phone = newPhone()
  const name = `mot.${phone}`
  await page.goto('/dang-ky')
  await page.getByLabel('Họ tên').fill('Nguyễn Thị Mẫu')
  await page.getByLabel('Số điện thoại').fill(phone)
  await page.getByLabel('Email').fill(`${name}@example.com`)
  await page.getByLabel('Nick name').fill(name)
  await page.getByLabel('Mật khẩu', { exact: true }).fill(CUSTOMER_PASSWORD)
  await page.getByLabel('Nhập lại mật khẩu').fill(CUSTOMER_PASSWORD)
  await page.keyboard.press('Enter')
  await expect(page.getByText('Đã tạo tài khoản.')).toBeVisible()
  await verifyEmail(page, `${name}@example.com`)
  await page.getByRole('link', { name: 'Đến tài khoản' }).click()
  await expect(page.getByLabel('Email')).toHaveValue(`${name}@example.com`)
  await expect(page.getByRole('heading', { name: 'Xác nhận email' })).toBeHidden()
  for (const entered of [phone, `${name}@EXAMPLE.com`, name.toUpperCase()]) {
    await signOut(page)
    await page.goto('/dang-nhap')
    await customerSignIn(page, entered, CUSTOMER_PASSWORD)
    await expect(heading(page, 'Tài khoản')).toBeVisible()
  }

  await page.goto('/tai-khoan')
  const names = page.locator('form').filter({ hasText: 'Email và nick name' })
  await names.getByLabel('Nick name').fill(`${name}-moi`)
  await names.getByLabel('Mật khẩu hiện tại').fill(CUSTOMER_PASSWORD)
  await names.getByRole('button', { name: 'Lưu email và nick name' }).click()
  await expect(page.getByText('Đã lưu email và nick name.')).toBeVisible()
  await signOut(page)
  await page.goto('/dang-nhap')
  await customerSignIn(page, name, CUSTOMER_PASSWORD)
  await expect(page.getByText('Thông tin đăng nhập không đúng.')).toBeVisible()
  await customerSignIn(page, `${name}-moi`, CUSTOMER_PASSWORD)
  await expect(heading(page, 'Tài khoản')).toBeVisible()
})

test('the owner signs in on the same page with "Vào trang admin"', async ({ page }) => {
  await page.goto('/dang-nhap')
  await expect(page.getByRole('contentinfo').getByRole('link')).toHaveCount(0)
  await page.getByLabel('Vào trang admin').check()
  await page.getByLabel('Tên đăng nhập').fill(OWNER.username)
  await page.getByLabel('Mật khẩu').fill(OWNER.password)
  await page.getByRole('button', { name: 'Đăng nhập' }).click()
  await expect(heading(page, 'Đơn hàng')).toBeVisible()
  await expect(page).toHaveURL(/\/quan-ly\/don-hang$/)
})

/** The customer opens the link from the email while signed in. */
async function verifyEmail(page: Page, email: string) {
  await page.goto(await verificationLink(email))
  await page.getByRole('button', { name: 'Xác nhận email' }).click()
  await expect(page.getByText('Đã xác nhận email.')).toBeVisible()
}

test('a stranger can do nothing with an email that was sent to a mistyped address', async ({ page, browser }) => {
  const stranger = await (await browser.newContext()).newPage()
  const phone = newPhone()
  const email = newEmail()
  await register(page, phone)
  await enterEmail(page, email)
  await expect(page.getByText('chưa được xác nhận')).toBeVisible()

  // Without an account, and with another one.
  await stranger.goto(await verificationLink(email))
  await expect(stranger.getByText('Để xác nhận email, hãy đăng nhập')).toBeVisible()
  await register(stranger, newPhone())
  await stranger.goto(await verificationLink(email))
  await stranger.getByRole('button', { name: 'Xác nhận email' }).click()
  await expect(stranger.getByText('Liên kết này không dùng được.')).toBeVisible()

  await page.reload()
  await expect(page.getByText('chưa được xác nhận')).toBeVisible()
  // The customer signs in on another device, and the link still works there.
  await signOut(page)
  await page.goto(await verificationLink(email))
  await customerSignIn(page, phone, CUSTOMER_PASSWORD)
  await page.getByRole('button', { name: 'Xác nhận email' }).click()
  await expect(page.getByText('Đã xác nhận email.')).toBeVisible()
})

test('a customer who forgot the password gets a link by email', async ({ page, browser }) => {
  const other = await (await browser.newContext()).newPage()
  const phone = newPhone()
  const email = newEmail()
  await register(page, phone)
  await enterEmail(page, email)
  await verifyEmail(page, email)

  await other.goto('/dang-nhap')
  await other.getByRole('link', { name: 'Quên mật khẩu?' }).click()
  // The sign-in page has a field with the same name.
  await expect(heading(other, 'Quên mật khẩu')).toBeVisible()
  await other.getByLabel('Số điện thoại / Email / Nick name').fill(phone)
  await other.keyboard.press('Enter')
  await expect(heading(other, 'Kiểm tra email của bạn')).toBeVisible()
  const link = await passwordLink(email)

  await other.goto(link)
  await other.getByLabel('Mật khẩu mới', { exact: true }).fill('mùa thu hà nội')
  await other.getByLabel('Nhập lại mật khẩu mới').fill('mùa thu hà nội')
  await other.keyboard.press('Enter')
  await expect(other.getByText('Đã đổi mật khẩu.')).toBeVisible()
  await customerSignIn(other, email, 'mùa thu hà nội')
  await expect(heading(other, 'Tài khoản')).toBeVisible()

  // The first browser was signed out, and the link does not work again.
  await page.reload()
  await expect(heading(page, 'Đăng nhập')).toBeVisible()
  await page.goto(link)
  await page.getByLabel('Mật khẩu mới', { exact: true }).fill('mùa hè hà nội')
  await page.getByLabel('Nhập lại mật khẩu mới').fill('mùa hè hà nội')
  await page.keyboard.press('Enter')
  await expect(page.getByText('Liên kết này không còn dùng được.')).toBeVisible()
})
