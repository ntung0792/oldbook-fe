import { expect, type Page } from '@playwright/test'
import { googleButton, newGoogleUser, pressGoogle } from './google.ts'
import {
  addBook,
  changeStatus,
  createTemporaryPassword,
  CUSTOMER_PASSWORD,
  customerSignIn,
  findCustomer,
  forgetEarlierOrders,
  goToCheckout,
  newPhone,
  newTitle,
  placeOrder,
  register,
  signIn,
} from './helpers.ts'
import { test } from './test.ts'

test.beforeEach(forgetEarlierOrders)

const details = (page: Page) => page.getByRole('heading', { name: 'Thông tin nhận hàng' })
const noOrders = (page: Page) => page.getByRole('heading', { name: 'Bạn chưa có đơn nào' })

async function signOut(page: Page) {
  await page.getByRole('button', { name: 'Đăng xuất', exact: true }).click()
  await expect(page.getByRole('link', { name: 'Đăng nhập' })).toBeVisible()
}

/** Links the account that is signed in. */
async function link(page: Page, user: ReturnType<typeof newGoogleUser>) {
  await page.goto('/tai-khoan')
  await pressGoogle(page, user)
  const form = page.locator('form').filter({ hasText: 'Google đã xác nhận.' })
  await form.getByLabel('Mật khẩu hiện tại').fill(CUSTOMER_PASSWORD)
  await form.getByRole('button', { name: 'Liên kết với Google' }).click()
}

test('a guest signs in with Google at checkout, orders, and finds the order again', async ({ page, browser }) => {
  const owner = await (await browser.newContext()).newPage()
  const title = newTitle()
  await signIn(owner)
  await addBook(owner, title, 1)
  const user = newGoogleUser()

  await goToCheckout(page, title)
  await page.getByRole('main').getByRole('link', { name: 'Đăng nhập' }).click()
  await pressGoogle(page, user)
  await expect(page.getByText('Đã điền sẵn từ tài khoản')).toBeVisible()
  await expect(page.getByLabel('Họ tên người nhận')).toHaveValue(user.name)
  await page.getByLabel('Số điện thoại').fill(newPhone())
  await page.getByLabel('Tỉnh hoặc thành phố').selectOption('Huế')
  await page.getByLabel('Phường hoặc xã').fill('Phường Mẫu')
  await page.getByLabel('Số nhà, tên đường').fill('12 Đường Mẫu')
  await page.getByRole('radio', { name: 'Tiền mặt' }).check()
  await page.getByRole('button', { name: 'Xem lại đơn hàng' }).click()
  await expect(page.getByText(title)).toBeVisible()
  const code = await placeOrder(page)
  await page.goto('/tai-khoan/don-hang')
  await signOut(page)

  // Google's number decides, not the email address: a changed address opens the same account.
  await page.goto('/dang-nhap')
  await pressGoogle(page, { ...user, email: newGoogleUser().email })
  await page.getByRole('link', { name: 'Đơn của tôi' }).click()
  await expect(page.getByRole('link', { name: code })).toBeVisible()
  await signOut(page)

  // Another person with the old address gets a new, empty account.
  await page.goto('/dang-ky')
  await pressGoogle(page, { ...newGoogleUser(), email: user.email })
  await expect(details(page)).toBeVisible()
  await page.goto('/tai-khoan/don-hang')
  await expect(noOrders(page)).toBeVisible()

  // The phone number is saved in the account, and filled in at the next order.
  await page.goto('/tai-khoan')
  await page.getByLabel('Số điện thoại').fill('0900.000.654')
  await page.getByRole('button', { name: 'Lưu thông tin' }).click()
  await expect(page.getByText('Đã lưu thông tin.')).toBeVisible()
  const second = newTitle()
  await addBook(owner, second, 1)
  await goToCheckout(page, second)
  await expect(page.getByLabel('Số điện thoại')).toHaveValue('0900 000 654')
})

test('a customer links and unlinks Google', async ({ page, browser }) => {
  const other = await (await browser.newContext()).newPage()
  const user = newGoogleUser()
  const phone = newPhone()
  await register(page, phone)
  await link(page, user)
  await expect(page.getByText('Đã liên kết với Google.')).toBeVisible()
  await expect(page.getByText(user.email)).toBeVisible()

  // Google opens the same account on another device.
  await other.goto('/dang-nhap')
  await pressGoogle(other, user)
  await expect(details(other)).toBeVisible()
  await other.goto('/tai-khoan')
  await expect(other.getByText(phone.replace(/(\d{4})(\d{3})(\d{3})/, '$1 $2 $3'))).toBeVisible()

  await page.getByRole('button', { name: 'Bỏ liên kết' }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByLabel('Mật khẩu hiện tại').fill(CUSTOMER_PASSWORD)
  await dialog.getByRole('button', { name: 'Bỏ liên kết' }).click()
  await expect(page.getByText('Đã bỏ liên kết với Google.')).toBeVisible()
  await expect(googleButton(page)).toBeVisible()
  await page.reload()
  await expect(details(page)).toBeVisible()
  await other.reload()
  await expect(other.getByRole('heading', { name: 'Đăng nhập' })).toBeVisible()
})

test('one Google account cannot belong to two customers', async ({ page, browser }) => {
  const other = await (await browser.newContext()).newPage()
  const user = newGoogleUser()
  await register(page, newPhone())
  await link(page, user)
  await expect(page.getByText('Đã liên kết với Google.')).toBeVisible()
  await register(other, newPhone())
  await link(other, user)
  await expect(other.getByText('Tài khoản Google này đã thuộc về một tài khoản khác của tiệm.')).toBeVisible()
  await expect(googleButton(other)).toBeVisible()
})

test('an account from Google is deleted only by the same Google account', async ({ page }) => {
  const user = newGoogleUser()
  await page.goto('/dang-ky')
  await pressGoogle(page, user)
  await expect(page.getByText('Tài khoản này chưa có mật khẩu')).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Đổi mật khẩu' })).toBeHidden()

  await page.getByRole('button', { name: 'Xóa tài khoản' }).click()
  const remove = page.getByRole('dialog').getByRole('button', { name: 'Xóa tài khoản' })
  await pressGoogle(page, newGoogleUser())
  await expect(page.getByText('Google đã xác nhận.')).toBeVisible()
  await remove.click()
  await expect(page.getByText('Đây không phải tài khoản Google bạn dùng để đăng nhập.')).toBeVisible()
  await pressGoogle(page, user)
  await expect(page.getByText('Google đã xác nhận.')).toBeVisible()
  await remove.click()
  await expect(page.getByRole('heading', { name: 'Đã xóa tài khoản' })).toBeVisible()
  await page.goto('/tai-khoan')
  await expect(page.getByRole('heading', { name: 'Đăng nhập' })).toBeVisible()
})

test('Google is no way around a disabled account or a temporary password', async ({ page, browser }) => {
  const owner = await (await browser.newContext()).newPage()
  const user = newGoogleUser()
  const phone = newPhone()
  await register(page, phone)
  await link(page, user)
  await expect(page.getByText('Đã liên kết với Google.')).toBeVisible()

  await signIn(owner)
  await findCustomer(owner, user.email)
  await changeStatus(owner, 'Khóa tài khoản')
  await expect(owner.getByText('Đã khóa tài khoản.')).toBeVisible()
  await page.goto('/dang-nhap')
  await pressGoogle(page, user)
  await expect(page.getByText('Tài khoản này đã bị khóa.')).toBeVisible()

  await changeStatus(owner, 'Mở khóa tài khoản')
  await expect(owner.getByText('Đã mở khóa tài khoản.')).toBeVisible()
  await createTemporaryPassword(owner, phone)
  await pressGoogle(page, user)
  await expect(page.getByText('Tài khoản này đang dùng mật khẩu tạm.')).toBeVisible()
})

test('a wrong answer from Google is refused, and the next one works', async ({ page }) => {
  const user = newGoogleUser()
  await page.goto('/dang-nhap')
  for (const changed of [{ aud: 'another-store' }, { nonce: 'another-browser' }, { iss: 'https://example.com' }, { exp: 1 }]) {
    const answer = page.waitForResponse('**/api/customer/google/session')
    await pressGoogle(page, user, changed)
    expect((await answer).status(), JSON.stringify(changed)).toBe(401)
    await expect(page.getByText('Google chưa xác nhận được. Hãy thử lại.')).toBeVisible()
    // All tests are the same visitor, and the store blocks a visitor after five wrong attempts.
    forgetEarlierOrders()
  }
  await pressGoogle(page, user)
  await expect(details(page)).toBeVisible()
})

test('phone sign-in works when Google cannot be reached, or is switched off', async ({ page }) => {
  const phone = newPhone()
  await register(page, phone)
  await signOut(page)
  await page.route('https://accounts.google.com/**', (route) => route.abort())
  await page.goto('/dang-nhap')
  await expect(page.getByText('Hiện không kết nối được với Google.')).toBeVisible()
  await customerSignIn(page, phone, CUSTOMER_PASSWORD)
  await expect(details(page)).toBeVisible()
  await signOut(page)

  const requests: string[] = []
  page.on('request', (request) => requests.push(new URL(request.url()).hostname))
  await page.route('**/api/customer/google', (route) => route.fulfill({ json: { clientId: null, nonce: null } }))
  await page.goto('/dang-nhap')
  await page.waitForLoadState('networkidle')
  await expect(page.getByText('Google')).toHaveCount(0)
  await customerSignIn(page, phone, CUSTOMER_PASSWORD)
  await expect(details(page)).toBeVisible()
  expect(new Set(requests)).toEqual(new Set(['localhost']))
})

test('Google and a password open the same account', async ({ page, browser }) => {
  const other = await (await browser.newContext()).newPage()
  const user = newGoogleUser()
  const phone = newPhone()
  await page.goto('/dang-ky')
  await pressGoogle(page, user)
  await page.getByRole('button', { name: 'Tạo mật khẩu' }).click()
  const dialog = page.getByRole('dialog')
  await pressGoogle(page, user)
  await expect(dialog.getByText('Google đã xác nhận.')).toBeVisible()
  await dialog.getByLabel('Số điện thoại đăng nhập').fill(phone)
  await dialog.getByLabel('Mật khẩu', { exact: true }).fill(CUSTOMER_PASSWORD)
  await dialog.getByLabel('Nhập lại mật khẩu').fill(CUSTOMER_PASSWORD)
  await dialog.getByRole('button', { name: 'Lưu mật khẩu' }).click()
  await expect(page.getByText('Đã tạo mật khẩu.')).toBeVisible()

  for (const name of [phone, user.email]) {
    await other.goto('/dang-nhap')
    await customerSignIn(other, name, CUSTOMER_PASSWORD)
    await expect(details(other)).toBeVisible()
    await other.goto('/tai-khoan')
    await expect(other.getByText(user.email)).toBeVisible()
    await signOut(other)
  }
  await other.goto('/dang-nhap')
  await pressGoogle(other, user)
  await expect(details(other)).toBeVisible()
})
