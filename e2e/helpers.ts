import { execFileSync } from 'node:child_process'
import { expect, type Page } from '@playwright/test'

export const OWNER = { username: 'owner', password: 'local-only-password' }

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
const newPhone = () => `09000${String(Math.floor(Math.random() * 100_000)).padStart(5, '0')}`

/** The store accepts 5 orders an hour from one visitor. All tests are the same visitor, so this starts the count again. */
export function forgetEarlierOrders() {
  const psql = ['psql', '-U', 'oldbook', '-qc', 'DELETE FROM attempt', 'oldbook']
  execFileSync('docker', ['exec', 'oldbook-e2e-db-1', ...psql])
}

export async function signIn(page: Page) {
  await page.goto('/quan-ly')
  await page.getByLabel('Tên đăng nhập').fill(OWNER.username)
  await page.getByLabel('Mật khẩu').fill(OWNER.password)
  await page.getByRole('button', { name: 'Đăng nhập' }).click()
  await expect(page.getByRole('heading', { name: 'Đơn hàng', level: 1 })).toBeVisible()
}

/** Adds a book with the form, as the owner does. */
export async function addBook(page: Page, title: string, quantity: number) {
  await page.goto('/quan-ly/sach/them')
  await page.getByLabel('Thêm ảnh').setInputFiles(PHOTO)
  await expect(page.getByAltText('Ảnh 1')).toBeVisible()
  await page.getByLabel('Tên sách').fill(title)
  await page.getByLabel('Tác giả').fill('Tác giả mẫu')
  await page.getByLabel('Danh mục').selectOption('Thiếu nhi')
  await page.getByRole('radio', { name: /^Tốt/ }).check()
  await page.getByLabel('Giá bán (₫)').fill('45.000')
  await page.getByLabel('Số lượng còn bán').fill(String(quantity))
  await page.getByRole('button', { name: 'Lưu sách' }).click()
  await expect(page.getByRole('heading', { name: 'Sách', level: 1 })).toBeVisible()
}

/** Finds the book by searching, and opens its page. */
export async function openBook(page: Page, title: string) {
  await page.goto('/')
  await page.getByPlaceholder('Tìm theo tên sách hoặc tác giả').fill(title)
  await page.keyboard.press('Enter')
  await page.getByRole('link', { name: title }).click()
  await expect(page.getByRole('heading', { name: title, level: 1 })).toBeVisible()
}

/** Puts one copy in the cart and goes to the last step before ordering. */
export async function goToReview(page: Page, title: string) {
  const phone = newPhone()
  await openBook(page, title)
  await page.getByRole('button', { name: 'Thêm vào giỏ' }).click()
  await page.getByRole('link', { name: 'Xem giỏ hàng' }).click()
  await page.getByRole('link', { name: 'Tiến hành đặt hàng' }).click()
  await page.getByLabel('Họ tên người nhận').fill('Nguyễn Thị Mẫu')
  await page.getByLabel('Số điện thoại').fill(phone)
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
  await page.getByRole('button', { name: 'Đặt hàng' }).click()
  await expect(page.getByRole('heading', { name: 'Đã đặt hàng' })).toBeVisible()
  return new URL(page.url()).pathname.split('/')[2]
}

export async function lookUp(page: Page, code: string, phone: string) {
  await page.goto('/tra-cuu')
  await page.getByLabel('Mã đơn hàng').fill(code)
  await page.getByLabel('Số điện thoại').fill(phone)
  // Not a click, because Firefox sometimes misses one in the test right after a page opens.
  await page.keyboard.press('Enter')
  await expect(page.getByRole('heading', { name: code })).toBeVisible()
}

/** Presses an action on the owner's order page, and confirms it in the dialog. */
export async function changeStatus(page: Page, action: string, confirm = action) {
  await page.getByRole('button', { name: action }).click()
  await page.getByRole('dialog').getByRole('button', { name: confirm }).click()
  await expect(page.getByRole('dialog')).toBeHidden()
}
