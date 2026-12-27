import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import {
  addBook,
  createTemporaryPassword,
  customerSignIn,
  forgetEarlierOrders,
  goToCheckout,
  goToReview,
  lookUp,
  newPhone,
  newTitle,
  openBook,
  placeOrder,
  register,
  setNewPassword,
  signIn,
} from './helpers.ts'

test.beforeEach(forgetEarlierOrders)

/** Checks what is on the page now against the automated rules of WCAG 2.1, levels A and AA. */
async function expectAccessible(page: Page, name: string) {
  await page.waitForLoadState('networkidle')
  const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze()
  const found = violations.map(({ id, nodes }) => `${id}: ${nodes.map((node) => node.target.join(' ')).join(', ')}`)
  expect.soft(found, name).toEqual([])
}

test('customer pages', async ({ page, browser }) => {
  const owner = await (await browser.newContext()).newPage()
  const title = newTitle()
  await signIn(owner)
  await addBook(owner, title, 1)

  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Sách đang bán' })).toBeVisible()
  await expectAccessible(page, 'catalogue')
  // By searching, because the books of other tests can move this one to a later page.
  await openBook(page, 'Nhà giả kim')
  await expectAccessible(page, 'book')
  await page.goto('/gio-hang')
  await expectAccessible(page, 'empty cart')

  const phone = await goToReview(page, title)
  await expectAccessible(page, 'review')
  await page.getByRole('link', { name: 'Giỏ hàng' }).click()
  await expect(page.getByRole('link', { name: 'Tiến hành đặt hàng' })).toBeVisible()
  await expectAccessible(page, 'cart')
  await page.getByRole('link', { name: 'Tiến hành đặt hàng' }).click()
  await page.getByLabel('Số điện thoại').fill('123')
  await page.getByRole('button', { name: 'Xem lại đơn hàng' }).click()
  await expect(page.getByText('Có 1 mục cần sửa')).toBeVisible()
  await expectAccessible(page, 'checkout with an error')
  await page.getByLabel('Số điện thoại').fill(phone)
  await page.getByRole('button', { name: 'Xem lại đơn hàng' }).click()

  const code = await placeOrder(page)
  await expectAccessible(page, 'confirmation')
  await page.goto('/tra-cuu')
  await expect(page.getByLabel('Mã đơn hàng')).toBeVisible()
  await expectAccessible(page, 'lookup form')
  await lookUp(page, code, phone)
  await expectAccessible(page, 'lookup result')
})

test('account pages', async ({ page, browser }) => {
  const owner = await (await browser.newContext()).newPage()
  const title = newTitle()
  const phone = newPhone()
  await signIn(owner)
  await addBook(owner, title, 1)

  await page.goto('/dang-ky')
  await page.getByRole('button', { name: 'Tạo tài khoản' }).click()
  await expect(page.getByText('Có 3 mục cần sửa.')).toBeVisible()
  await expectAccessible(page, 'registration with errors')
  await register(page, phone)
  await expectAccessible(page, 'details')
  await page.getByRole('link', { name: 'Đơn của tôi' }).click()
  await expect(page.getByText('Bạn chưa có đơn nào')).toBeVisible()
  await expectAccessible(page, 'no orders')

  await goToCheckout(page, title)
  await page.getByLabel('Tỉnh hoặc thành phố').selectOption('Huế')
  await page.getByLabel('Phường hoặc xã').fill('Phường Mẫu')
  await page.getByLabel('Số nhà, tên đường').fill('12 Đường Mẫu')
  await page.getByRole('radio', { name: 'Tiền mặt' }).check()
  await expectAccessible(page, 'checkout with an account')
  await page.getByRole('button', { name: 'Xem lại đơn hàng' }).click()
  // The new password ends the customer's session in the middle of ordering.
  await owner.goto('/quan-ly/cai-dat/khach-quen-mat-khau')
  await expectAccessible(owner, 'password help')
  await createTemporaryPassword(owner, phone)
  await expectAccessible(owner, 'temporary password')
  await page.getByRole('button', { name: 'Đặt hàng', exact: true }).click()
  await expect(page.getByText('Phiên đăng nhập đã kết thúc')).toBeVisible()
  await expectAccessible(page, 'review after the session ended')

  await page.getByRole('link', { name: 'Đăng nhập lại' }).click()
  await customerSignIn(page, phone, 'wrong password')
  await expect(page.getByText('Thông tin đăng nhập không đúng.')).toBeVisible()
  await expectAccessible(page, 'sign-in with an error')
  await page.getByRole('link', { name: 'Quên mật khẩu?' }).click()
  await expect(page.getByRole('heading', { name: 'Quên mật khẩu' })).toBeVisible()
  await expectAccessible(page, 'forgotten password')
  await page.getByRole('link', { name: 'Quay lại đăng nhập' }).click()
  await customerSignIn(page, phone, await createTemporaryPassword(owner, phone))
  await expect(page.getByRole('heading', { name: 'Đặt mật khẩu mới' })).toBeVisible()
  await expectAccessible(page, 'new password')
  await setNewPassword(page, 'mua thu ha noi')

  // The customer returns to the order.
  const code = await placeOrder(page)
  await page.goto('/tai-khoan/don-hang')
  await expect(page.getByRole('link', { name: code })).toBeVisible()
  await expectAccessible(page, 'my orders')
  await page.getByRole('link', { name: code }).click()
  await expect(page.getByRole('heading', { name: code })).toBeVisible()
  await expectAccessible(page, 'my order')
  await page.goto('/tai-khoan')
  await page.getByRole('button', { name: 'Xóa tài khoản' }).click()
  await expect(page.getByRole('dialog').getByText(code)).toBeVisible()
  await expectAccessible(page, 'deletion dialog')
})

test('owner pages', async ({ page, browser }) => {
  const customer = await (await browser.newContext()).newPage()
  const title = newTitle()
  await page.goto('/quan-ly')
  await expect(page.getByLabel('Mật khẩu')).toBeVisible()
  await expectAccessible(page, 'sign-in')
  await signIn(page)
  await addBook(page, title, 1)
  await expectAccessible(page, 'books')
  await goToReview(customer, title)
  const code = await placeOrder(customer)

  await page.goto('/quan-ly/don-hang')
  await expect(page.getByRole('link', { name: code })).toBeVisible()
  await expectAccessible(page, 'orders')
  await page.goto(`/quan-ly/don-hang/${code}`)
  await expect(page.getByRole('heading', { name: code })).toBeVisible()
  await expectAccessible(page, 'order')
  await page.getByRole('button', { name: 'Hủy đơn' }).click()
  await expect(page.getByRole('dialog')).toBeVisible()
  await expectAccessible(page, 'cancel dialog')

  for (const [address, heading] of [
    ['sach/them', 'Thêm sách'],
    ['danh-muc', 'Danh mục'],
    ['cai-dat', 'Cài đặt'],
  ]) {
    await page.goto(`/quan-ly/${address}`)
    await expect(page.getByRole('heading', { name: heading, level: 1 })).toBeVisible()
    await expectAccessible(page, heading)
  }
})
