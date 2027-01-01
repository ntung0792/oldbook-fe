import { execFileSync } from 'node:child_process'
import AxeBuilder from '@axe-core/playwright'
import { expect, type Page } from '@playwright/test'

export const OWNER = { username: 'owner', password: 'local-only-password' }

/** Every test registers its own customer, always with this password. */
export const CUSTOMER_PASSWORD = 'sách cũ hay'

export const PHOTO = {
  name: 'bia-sach.png',
  mimeType: 'image/png',
  buffer: Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
    'base64',
  ),
}

/** A title that no other test uses. */
export const newTitle = () => `Sách thử ${crypto.randomUUID().slice(0, 8)}`

/** A made-up number. Three waiting orders are allowed for each number, so every order gets its own. */
export const newPhone = () => `09000${String(Math.floor(Math.random() * 100_000)).padStart(5, '0')}`

/** The store limits orders and new accounts for each visitor. All tests are the same visitor, so this starts the count again. */
export const forgetEarlierOrders = () => sql('DELETE FROM attempt')

/** Changes the database of the test store. */
export function sql(command: string) {
  const psql = ['psql', '-U', 'oldbook', '-qc', command, 'oldbook']
  execFileSync('docker', ['exec', 'oldbook-e2e-db-1', ...psql])
}

export async function signIn(page: Page) {
  await page.goto('/quan-ly')
  await page.getByLabel('Tên đăng nhập').fill(OWNER.username)
  await page.getByLabel('Mật khẩu').fill(OWNER.password)
  await page.getByRole('button', { name: 'Đăng nhập' }).click()
  await expect(page.getByRole('heading', { name: 'Đơn hàng', level: 1 })).toBeVisible()
}

/** Looks like a screenshot of a bank's app. The account and the QR code are made up. */
export const BANK_SCREENSHOT = 'e2e/bank-qr.png'

/** Chooses the picture with the QR code on the settings page. */
export const choosePicture = (page: Page, file: string | typeof PHOTO) =>
  page.locator('form input[type=file]').setInputFiles(file)

/** Adds a book with the form, as the owner does. */
export async function addBook(page: Page, title: string, quantity: number, price = '45.000') {
  await page.goto('/quan-ly/sach/them')
  await page.getByLabel('Thêm ảnh').setInputFiles(PHOTO)
  await expect(page.getByAltText('Ảnh 1')).toBeVisible()
  await page.getByLabel('Tên sách').fill(title)
  await page.getByLabel('Tác giả').fill('Tác giả mẫu')
  await page.getByLabel('Danh mục').selectOption('Thiếu nhi')
  await page.getByRole('radio', { name: /^Tốt/ }).check()
  await page.getByLabel('Giá bán (₫)').fill(price)
  await page.getByLabel('Số lượng còn bán').fill(String(quantity))
  await page.getByRole('button', { name: 'Lưu sách' }).click()
  await expect(page.getByRole('heading', { name: 'Sách', level: 1, exact: true })).toBeVisible()
}

/** Finds the book by searching, and opens its page. */
export async function openBook(page: Page, title: string) {
  await page.goto('/')
  await page.getByPlaceholder('Tìm theo tên sách hoặc tác giả').fill(title)
  await page.keyboard.press('Enter')
  await page.getByRole('link', { name: title }).click()
  await expect(page.getByRole('heading', { name: title, level: 1 })).toBeVisible()
}

/** Creates a customer account. The customer is signed in afterwards. */
export async function register(page: Page, phone: string) {
  await page.goto('/dang-ky')
  await page.getByLabel('Họ tên').fill('Nguyễn Thị Mẫu')
  await page.getByLabel('Số điện thoại').fill(phone)
  await page.getByLabel('Mật khẩu', { exact: true }).fill(CUSTOMER_PASSWORD)
  await page.getByLabel('Nhập lại mật khẩu').fill(CUSTOMER_PASSWORD)
  await page.keyboard.press('Enter')
  await expect(page.getByText('Đã tạo tài khoản.')).toBeVisible()
}

/** Saves an email address for the account. The customer has not verified it yet. */
export async function enterEmail(page: Page, email: string) {
  const names = page.locator('form').filter({ hasText: 'Email và nick name' })
  await names.getByLabel('Email').fill(email)
  await names.getByLabel('Mật khẩu hiện tại').fill(CUSTOMER_PASSWORD)
  await names.getByRole('button', { name: 'Lưu email và nick name' }).click()
  await expect(page.getByText('Đã lưu email và nick name.')).toBeVisible()
}

/** Fills in the sign-in form of customers. Its page is already open. */
export async function customerSignIn(page: Page, name: string, password: string) {
  await expect(page.getByRole('heading', { name: 'Đăng nhập' })).toBeVisible()
  await page.getByLabel('Số điện thoại / Email / Nick name').fill(name)
  await page.getByLabel('Mật khẩu').fill(password)
  await page.keyboard.press('Enter')
}

/** The owner finds an account and opens it, by phone number or by the email address of Google. */
export async function findCustomer(owner: Page, phoneOrEmail: string) {
  await owner.goto('/quan-ly/khach-hang')
  await owner.getByLabel('Tìm khách').fill(phoneOrEmail)
  await owner.keyboard.press('Enter')
  // Exact, because the complete list can have 21 accounts.
  await expect(owner.getByText('1 tài khoản, mới nhất trước', { exact: true })).toBeVisible()
  await owner.getByRole('main').getByRole('listitem').getByRole('link').click()
  await expect(owner.getByRole('heading', { name: 'Thông tin' })).toBeVisible()
}

/** The owner finds the account and creates a password that works once. */
export async function createTemporaryPassword(owner: Page, phone: string) {
  await findCustomer(owner, phone)
  await changeStatus(owner, 'Tạo mật khẩu tạm')
  return owner.getByText(/^\w{4}-\w{4}-\w{4}$/).innerText()
}

/** After signing in with a temporary password. */
export async function setNewPassword(page: Page, password: string) {
  await page.getByLabel('Mật khẩu mới', { exact: true }).fill(password)
  await page.getByLabel('Nhập lại mật khẩu mới').fill(password)
  await page.keyboard.press('Enter')
}

/** Puts one copy in the cart and opens the first step of ordering. */
export async function goToCheckout(page: Page, title: string) {
  await openBook(page, title)
  await page.getByRole('button', { name: 'Thêm vào giỏ' }).click()
  await page.getByRole('link', { name: 'Xem giỏ hàng' }).click()
  await page.getByRole('link', { name: 'Tiến hành đặt hàng' }).click()
  await expect(page.getByRole('heading', { name: 'Thông tin nhận hàng' })).toBeVisible()
}

/** A guest puts one copy in the cart and goes to the last step before ordering. */
export async function goToReview(page: Page, title: string, email = '') {
  const phone = newPhone()
  await goToCheckout(page, title)
  await page.getByLabel('Họ tên người nhận').fill('Nguyễn Thị Mẫu')
  await page.getByLabel('Số điện thoại').fill(phone)
  await page.getByLabel('Email').fill(email)
  await page.getByLabel('Tỉnh hoặc thành phố').selectOption('Huế')
  await page.getByLabel('Phường hoặc xã').fill('Phường Mẫu')
  await page.getByLabel('Số nhà, tên đường').fill('12 Đường Mẫu')
  await page.getByRole('radio', { name: 'Chuyển khoản' }).check()
  await page.getByRole('button', { name: 'Xem lại đơn hàng' }).click()
  await expect(page.getByRole('heading', { name: 'Xem lại và đặt hàng' })).toBeVisible()
  return phone
}

/** Orders from the last step, and returns the order code. */
export async function placeOrder(page: Page) {
  await expect(page.getByRole('heading', { name: 'Xem lại và đặt hàng' })).toBeVisible()
  await page.getByRole('button', { name: 'Đặt hàng' }).click()
  await expect(page.getByRole('heading', { name: 'Đã đặt hàng' })).toBeVisible()
  return new URL(page.url()).pathname.split('/')[2]
}

export async function lookUp(page: Page, code: string, phone: string) {
  await page.goto('/tra-cuu')
  await page.getByLabel('Mã đơn hàng').fill(code)
  // Not a click, because Firefox sometimes misses one in the test right after a page opens.
  await page.keyboard.press('Enter')
  await enterLookupPhone(page, code, phone)
}

/** For visitors, in the dialog after the code or after a link in an email. */
export async function enterLookupPhone(page: Page, code: string, phone: string) {
  await page.getByRole('dialog').getByLabel('Số điện thoại').fill(phone)
  await page.keyboard.press('Enter')
  await expect(page.getByRole('heading', { name: code })).toBeVisible()
}

/** Phones show the filters of the orders after pressing a button. */
export async function openFilters(owner: Page) {
  await expect(owner.getByLabel('Tìm đơn')).toBeVisible()
  const button = owner.getByRole('button', { name: 'Bộ lọc' })
  if (await button.isVisible()) await button.click()
}

/** The owner enters the shipping code and says that the order is on its way. */
export async function ship(page: Page, shippingCode: string) {
  const action = 'Chuyển sang Đang giao'
  await page.getByRole('button', { name: action }).click()
  await page.getByRole('dialog').getByLabel('Mã vận đơn').fill(shippingCode)
  await page.getByRole('dialog').getByRole('button', { name: action }).click()
  await expect(page.getByRole('dialog')).toBeHidden()
}

/** Presses a button on an owner page, and confirms it in the dialog. */
export async function changeStatus(page: Page, action: string, confirm = action) {
  await page.getByRole('button', { name: action }).click()
  await page.getByRole('dialog').getByRole('button', { name: confirm }).click()
  await expect(page.getByRole('dialog')).toBeHidden()
}

/** The owner cancels an order, and tells the customer why. */
export async function cancelOrder(page: Page, reason: string) {
  await page.getByRole('button', { name: 'Hủy đơn' }).click()
  await page.getByRole('dialog').getByLabel('Lý do hủy').fill(reason)
  await page.getByRole('dialog').getByRole('button', { name: 'Hủy đơn' }).click()
  await expect(page.getByRole('dialog')).toBeHidden()
}

/** Silence as an MP3 file. Each of its frames lasts 26 milliseconds. */
export function silence(seconds: number) {
  const frame = Buffer.alloc(417)
  frame.set([0xff, 0xfb, 0x90])
  return Buffer.concat(Array(Math.ceil(seconds / 0.0261)).fill(frame))
}

/** Checks what is on the page now against the automated rules of WCAG 2.1, levels A and AA. */
export async function expectAccessible(page: Page, name: string) {
  await page.waitForLoadState('networkidle')
  const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze()
  const found = violations.map(({ id, nodes }) => `${id}: ${nodes.map((node) => node.target.join(' ')).join(', ')}`)
  expect.soft(found, name).toEqual([])
}
