import AxeBuilder from '@axe-core/playwright'
import { expect, type Page } from '@playwright/test'
import { googleButton, newGoogleUser, pressGoogle } from './google.ts'
import {
  addBook,
  changeStatus,
  createTemporaryPassword,
  CUSTOMER_PASSWORD,
  customerSignIn,
  enterEmail,
  findCustomer,
  forgetEarlierOrders,
  goToCheckout,
  goToReview,
  lookUp,
  newPhone,
  newTitle,
  openBook,
  openFilters,
  placeOrder,
  register,
  setNewPassword,
  ship,
  signIn,
} from './helpers.ts'
import { newEmail } from './mailbox.ts'
import { test } from './test.ts'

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
  await expect(page.getByText('mới đăng trước')).toBeVisible()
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
  await page.getByLabel('Mã đơn hàng').fill(code)
  await page.keyboard.press('Enter')
  await expect(page.getByRole('dialog')).toBeVisible()
  await expectAccessible(page, 'phone number for lookup')
  await lookUp(page, code, phone)
  await expectAccessible(page, 'lookup result')
})

test('the chat', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Sách đang bán' })).toBeVisible()
  await page.getByRole('button', { name: 'Chat với trợ lý AI' }).click()
  await expectAccessible(page, 'chat')
  await page.getByRole('button', { name: 'Có sách nào cho thiếu nhi không?' }).click()
  await expect(page.getByRole('log').getByRole('link', { name: 'Dế Mèn phiêu lưu ký' })).toBeVisible()
  await expectAccessible(page, 'chat with an answer')
  for (const [status, code, message] of [
    [503, 'CHAT_UNAVAILABLE', 'Hệ thống chat đang gặp sự cố.'],
    [429, 'TOO_MANY_ATTEMPTS', 'Bạn đã hỏi khá nhiều.'],
    [400, 'INVALID_INPUT', 'Câu hỏi chưa phù hợp.'],
  ] as const) {
    await page.route('**/api/chat', (route) => route.fulfill({ status, json: { code, fields: [] } }))
    await page.getByLabel('Câu hỏi', { exact: true }).fill('Còn gì nữa?')
    await page.keyboard.press('Enter')
    await expect(page.getByText(message)).toBeVisible()
    await expectAccessible(page, `chat with the error ${code}`)
  }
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
  await owner.goto('/quan-ly/khach-hang')
  await expect(owner.getByText('mới nhất trước')).toBeVisible()
  await expectAccessible(owner, 'customers')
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
  await page.getByLabel('Số điện thoại / Email / Nick name').fill('khong-co-ai')
  await page.getByRole('button', { name: 'Gửi liên kết' }).click()
  await expect(page.getByRole('heading', { name: 'Kiểm tra email của bạn' })).toBeVisible()
  await expectAccessible(page, 'link sent')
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
  await findCustomer(owner, phone)
  await expect(owner.getByRole('link', { name: code })).toBeVisible()
  await expectAccessible(owner, 'customer with an order')
  await page.goto('/tai-khoan')
  await page.getByRole('button', { name: 'Xóa tài khoản' }).click()
  await expect(page.getByRole('dialog').getByText(code)).toBeVisible()
  await expectAccessible(page, 'deletion dialog')
})

test('pages with Google, and signing out everywhere', async ({ page, browser }) => {
  const owner = await (await browser.newContext()).newPage()
  const dialog = page.getByRole('dialog')
  const user = newGoogleUser()
  await page.goto('/dang-nhap')
  await expect(googleButton(page)).toBeVisible()
  await expectAccessible(page, 'sign-in with Google')
  await page.getByLabel('Vào trang admin').check()
  await expectAccessible(page, 'sign-in for the owner')
  await page.getByLabel('Vào trang admin').uncheck()
  await pressGoogle(page, user, { aud: 'another-store' })
  await expect(page.getByText('Google chưa xác nhận được.')).toBeVisible()
  await expectAccessible(page, 'refused by Google')
  await page.goto('/dang-ky')
  await expect(googleButton(page)).toBeVisible()
  await expectAccessible(page, 'registration with Google')

  await pressGoogle(page, user)
  await expect(page.getByText('Tài khoản này chưa có mật khẩu')).toBeVisible()
  await expectAccessible(page, 'account from Google')
  await page.getByRole('button', { name: 'Tạo mật khẩu' }).click()
  await pressGoogle(page, user)
  await expect(dialog.getByText('Google đã xác nhận.')).toBeVisible()
  await expectAccessible(page, 'dialog to create a password')
  await dialog.getByRole('button', { name: 'Quay lại' }).click()
  await page.getByRole('button', { name: 'Xóa tài khoản' }).click()
  await expect(googleButton(page)).toBeVisible()
  await expectAccessible(page, 'deletion with Google')
  await pressGoogle(page, user)
  await expect(dialog.getByText('Google đã xác nhận.')).toBeVisible()
  await expectAccessible(page, 'deletion confirmed by Google')
  await dialog.getByRole('button', { name: 'Giữ tài khoản' }).click()

  await signIn(owner)
  await findCustomer(owner, user.email)
  await expect(owner.getByText('Khách này đăng nhập bằng Google')).toBeVisible()
  await expectAccessible(owner, 'customer with Google')
  await owner.getByRole('button', { name: 'Khóa tài khoản' }).click()
  await expect(owner.getByRole('dialog')).toBeVisible()
  await expectAccessible(owner, 'dialog to disable an account')
  await owner.getByRole('dialog').getByRole('button', { name: 'Quay lại' }).click()
  await changeStatus(owner, 'Khóa tài khoản')
  await expect(owner.getByText('Đã khóa tài khoản.')).toBeVisible()
  await expectAccessible(owner, 'disabled account')
  await page.goto('/dang-nhap')
  await pressGoogle(page, user)
  await expect(page.getByText('Tài khoản này đã bị khóa.')).toBeVisible()
  await expectAccessible(page, 'sign-in to a disabled account')

  await register(page, newPhone())
  await pressGoogle(page, newGoogleUser())
  await expect(page.getByText('Google đã xác nhận.')).toBeVisible()
  await expectAccessible(page, 'linking')
  const form = page.locator('form').filter({ hasText: 'Google đã xác nhận.' })
  await form.getByLabel('Mật khẩu hiện tại').fill(CUSTOMER_PASSWORD)
  await form.getByRole('button', { name: 'Liên kết với Google' }).click()
  await expect(page.getByText('Đã liên kết với Google.')).toBeVisible()
  await expectAccessible(page, 'linked')
  await page.getByRole('button', { name: 'Bỏ liên kết' }).click()
  await expect(dialog).toBeVisible()
  await expectAccessible(page, 'dialog to unlink')
  await dialog.getByRole('button', { name: 'Quay lại' }).click()
  await page.getByRole('button', { name: 'Đăng xuất mọi thiết bị' }).click()
  await expect(dialog).toBeVisible()
  await expectAccessible(page, 'dialog to sign out everywhere')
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
  await page.goto(`/quan-ly/sach?q=${encodeURIComponent(title)}`)
  await page.getByLabel(`Chọn ${title}`).check()
  await expectAccessible(page, 'selected book')
  await page.getByRole('button', { name: 'Xóa 1 tựa sách đã chọn' }).click()
  await expectAccessible(page, 'dialog to delete a book')
  await page.getByRole('dialog').getByRole('button', { name: 'Không xóa' }).click()
  const phone = await goToReview(customer, title)
  const code = await placeOrder(customer)

  await page.goto('/quan-ly/don-hang')
  await expect(page.getByRole('link', { name: code })).toBeVisible()
  await expectAccessible(page, 'orders')
  await openFilters(page)
  await page.getByLabel('Từ ngày', { exact: true }).fill('20/12/2026')
  await page.getByLabel('Đến ngày', { exact: true }).fill('19/12/2026')
  await page.getByRole('button', { name: 'Tìm' }).click()
  await expectAccessible(page, 'orders with an error in the dates')
  await page.goto(`/quan-ly/don-hang/${code}`)
  await expect(page.getByRole('heading', { name: code })).toBeVisible()
  await expectAccessible(page, 'order')
  await page.getByRole('button', { name: 'Hủy đơn' }).click()
  await expect(page.getByRole('dialog')).toBeVisible()
  await page.getByRole('dialog').getByRole('button', { name: 'Hủy đơn' }).click()
  await expect(page.getByText('Nhập lý do hủy đơn.')).toBeVisible()
  await expectAccessible(page, 'cancel dialog with an error')
  await page.getByRole('dialog').getByRole('button', { name: 'Giữ đơn' }).click()
  await page.getByRole('button', { name: 'Đánh dấu đã thanh toán' }).click()
  await changeStatus(page, 'Xác nhận đơn')
  await page.getByRole('button', { name: 'Chuyển sang Đang giao' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Chuyển sang Đang giao' }).click()
  await expect(page.getByText('Nhập mã vận đơn.')).toBeVisible()
  await expectAccessible(page, 'shipping dialog with an error')
  await page.getByRole('dialog').getByRole('button', { name: 'Quay lại' }).click()
  await ship(page, 'GHN8K2M4T7')
  await expectAccessible(page, 'order on its way')
  await page.getByRole('button', { name: 'Sửa mã vận đơn' }).click()
  await expectAccessible(page, 'dialog to correct the shipping code')
  await lookUp(customer, code, phone)
  await expect(customer.getByText('GHN8K2M4T7')).toBeVisible()
  await expectAccessible(customer, 'lookup of an order on its way')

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

test('the policies page', async ({ page }) => {
  // Not saved in the settings, because other tests use this store too.
  await page.route('**/api/store', async (route) => {
    const response = await route.fetch()
    await route.fulfill({ response, json: { ...(await response.json()), policies: 'Đổi trả\nTrong 3 ngày.' } })
  })
  await page.goto('/chinh-sach')
  await expect(page.getByText('Trong 3 ngày.')).toBeVisible()
  await expectAccessible(page, 'policies')
})

test('the page from the email to set a new password', async ({ page }) => {
  await page.goto('/dat-lai-mat-khau#khong-dung')
  await expect(page.getByRole('heading', { name: 'Đặt mật khẩu mới' })).toBeVisible()
  await expectAccessible(page, 'new password with a link')
  await setNewPassword(page, 'mua thu ha noi')
  await expect(page.getByText('Liên kết này không còn dùng được.')).toBeVisible()
  await expectAccessible(page, 'link that no longer works')
})

test('the pages to verify an email address', async ({ page }) => {
  await page.goto('/xac-nhan-email#khong-dung')
  await expect(page.getByText('Để xác nhận email, hãy đăng nhập')).toBeVisible()
  await expectAccessible(page, 'sign-in before verifying')
  await register(page, newPhone())
  await enterEmail(page, newEmail())
  await expect(page.getByRole('button', { name: 'Gửi lại email xác nhận' })).toBeVisible()
  await expectAccessible(page, 'account with an address that is not verified')
  await page.goto('/xac-nhan-email#khong-dung')
  const button = page.getByRole('button', { name: 'Xác nhận email' })
  await expect(button).toBeVisible()
  await expectAccessible(page, 'verify an address')
  await button.click()
  await expect(page.getByText('Liên kết này không dùng được.')).toBeVisible()
  await expectAccessible(page, 'link to verify that does not work')
})

test('the calendar on the wall', async ({ page, isMobile }) => {
  test.skip(isMobile, 'A phone has no space for the calendar.')
  await page.setViewportSize({ width: 1366, height: 800 })
  await page.goto('/')
  const calendar = page.getByRole('region', { name: 'Lịch' })
  await calendar.getByRole('button', { name: 'Tháng sau' }).click()
  await expectAccessible(page, 'another month')
  await calendar.getByRole('button', { name: /chọn tháng/ }).click()
  await expectAccessible(page, 'the months')
  await calendar.getByRole('button', { name: /chọn năm/ }).click()
  await expectAccessible(page, 'the years')
})
