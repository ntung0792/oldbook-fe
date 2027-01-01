import { expect, type Locator, type Page } from '@playwright/test'
import { chooseGoogleAccount, googleButton, newGoogleUser } from './google.ts'
import {
  addBook,
  CUSTOMER_PASSWORD,
  forgetEarlierOrders,
  newPhone,
  newTitle,
  OWNER,
  PHOTO,
  register,
  signIn,
} from './helpers.ts'
import { test } from './test.ts'

test.beforeEach(forgetEarlierOrders)

/** Presses Tab, and then Shift and Tab, until the element has the focus. Fails when the keyboard cannot reach it. */
async function tabTo(page: Page, element: Locator) {
  await expect(element).toBeVisible()
  for (const key of ['Tab', 'Shift+Tab']) {
    for (let i = 0; i < 120; i++) {
      if (await element.evaluate((e) => e === document.activeElement)) return
      await page.keyboard.press(key)
    }
  }
  throw new Error(`Tab does not reach ${element}`)
}

async function press(page: Page, element: Locator) {
  await tabTo(page, element)
  await page.keyboard.press('Enter')
}

async function type(page: Page, element: Locator, text: string) {
  await tabTo(page, element)
  await page.keyboard.type(text)
}

test('the owner sells a book without a mouse', async ({ page, browser }) => {
  const title = newTitle()
  const owner = await (await browser.newContext()).newPage()

  await owner.goto('/quan-ly')
  await type(owner, owner.getByLabel('Tên đăng nhập'), OWNER.username)
  await type(owner, owner.getByLabel('Mật khẩu'), OWNER.password)
  await owner.keyboard.press('Enter')
  await press(owner, owner.getByRole('link', { name: 'Sách', exact: true }))
  await press(owner, owner.getByRole('link', { name: 'Thêm sách' }))
  const fileChooser = owner.waitForEvent('filechooser')
  await press(owner, owner.getByLabel('Thêm ảnh'))
  await (await fileChooser).setFiles(PHOTO)
  await expect(owner.getByAltText('Ảnh 1')).toBeVisible()
  await type(owner, owner.getByLabel('Tên sách'), title)
  await type(owner, owner.getByLabel('Tác giả'), 'Tác giả mẫu')
  await tabTo(owner, owner.getByLabel('Danh mục'))
  await owner.keyboard.press('ArrowDown')
  await tabTo(owner, owner.getByRole('radio').first())
  await owner.keyboard.press('Space')
  await type(owner, owner.getByLabel('Giá bán (₫)'), '45000')
  await press(owner, owner.getByRole('button', { name: 'Lưu sách' }))
  await expect(owner.getByRole('heading', { name: 'Sách', level: 1 })).toBeVisible()

  await page.goto('/')
  await type(page, page.getByPlaceholder('Tìm theo tên sách hoặc tác giả'), title)
  await page.keyboard.press('Enter')
  await press(page, page.getByRole('link', { name: title }))
  await press(page, page.getByRole('button', { name: 'Thêm vào giỏ' }))
  await press(page, page.getByRole('link', { name: 'Xem giỏ hàng' }))
  await press(page, page.getByRole('link', { name: 'Tiến hành đặt hàng' }))
  await type(page, page.getByLabel('Họ tên người nhận'), 'Nguyễn Thị Mẫu')
  await type(page, page.getByLabel('Số điện thoại'), '0900000321')
  await tabTo(page, page.getByLabel('Tỉnh hoặc thành phố'))
  await page.keyboard.press('ArrowDown')
  await type(page, page.getByLabel('Phường hoặc xã'), 'Phường Mẫu')
  await type(page, page.getByLabel('Số nhà, tên đường'), '12 Đường Mẫu')
  await tabTo(page, page.getByRole('radio').first())
  await page.keyboard.press('Space')
  await press(page, page.getByRole('button', { name: 'Xem lại đơn hàng' }))
  await expect(page.getByRole('heading', { name: 'Xem lại và đặt hàng' })).toBeVisible()
  await press(page, page.getByRole('button', { name: 'Đặt hàng' }))
  await expect(page.getByRole('heading', { name: 'Đã đặt hàng' })).toBeVisible()
  const code = new URL(page.url()).pathname.split('/')[2]

  await press(page, page.getByRole('link', { name: 'Tra cứu đơn' }))
  await type(page, page.getByLabel('Mã đơn hàng'), code)
  await page.keyboard.press('Enter')
  await type(page, page.getByRole('dialog').getByLabel('Số điện thoại'), '0900000321')
  await page.keyboard.press('Enter')
  await expect(page.getByRole('heading', { name: code })).toBeFocused()

  await owner.goto('/quan-ly/don-hang')
  await press(owner, owner.getByRole('link', { name: code }))
  for (const action of ['Xác nhận đơn', 'Chuyển sang Đang giao', 'Đánh dấu đã thanh toán', 'Hoàn thành đơn']) {
    await press(owner, owner.getByRole('button', { name: action }))
    if (action === 'Đánh dấu đã thanh toán') continue
    if (action === 'Chuyển sang Đang giao') {
      await expect(owner.getByLabel('Mã vận đơn')).toBeFocused()
      await owner.keyboard.type('GHN8K2M4T7')
    }
    await press(owner, owner.getByRole('dialog').getByRole('button', { name: action }))
    await expect(owner.getByRole('dialog')).toBeHidden()
  }
  await expect(owner.getByRole('heading', { name: 'Đơn đã hoàn thành' })).toBeFocused()
})

test('a customer uses an account without a mouse', async ({ page, browser }) => {
  const owner = await (await browser.newContext()).newPage()
  const title = newTitle()
  const phone = newPhone()
  await signIn(owner)
  await addBook(owner, title, 1)

  await page.goto('/')
  await press(page, page.getByRole('link', { name: 'Đăng nhập' }))
  await press(page, page.getByRole('link', { name: 'Tạo tài khoản' }))
  await type(page, page.getByLabel('Họ tên'), 'Nguyễn Thị Mẫu')
  await type(page, page.getByLabel('Số điện thoại'), phone)
  await type(page, page.getByLabel('Mật khẩu', { exact: true }), CUSTOMER_PASSWORD)
  await type(page, page.getByLabel('Nhập lại mật khẩu'), CUSTOMER_PASSWORD)
  await press(page, page.getByRole('button', { name: 'Tạo tài khoản' }))
  await expect(page.getByText('Đã tạo tài khoản.')).toBeVisible()
  await tabTo(page, page.getByLabel('Tỉnh hoặc thành phố'))
  await page.keyboard.press('ArrowDown')
  await type(page, page.getByLabel('Phường hoặc xã'), 'Phường Mẫu')
  await type(page, page.getByLabel('Số nhà, tên đường'), '12 Đường Mẫu')
  await press(page, page.getByRole('button', { name: 'Lưu thông tin' }))
  await expect(page.getByText('Đã lưu thông tin.')).toBeVisible()

  await type(page, page.getByPlaceholder('Tìm theo tên sách hoặc tác giả'), title)
  await page.keyboard.press('Enter')
  await press(page, page.getByRole('link', { name: title }))
  await press(page, page.getByRole('button', { name: 'Thêm vào giỏ' }))
  await press(page, page.getByRole('link', { name: 'Xem giỏ hàng' }))
  await press(page, page.getByRole('link', { name: 'Tiến hành đặt hàng' }))
  await tabTo(page, page.getByRole('radio').first())
  await page.keyboard.press('Space')
  await press(page, page.getByRole('button', { name: 'Xem lại đơn hàng' }))
  await expect(page.getByRole('heading', { name: 'Xem lại và đặt hàng' })).toBeVisible()
  await press(page, page.getByRole('button', { name: 'Đặt hàng' }))
  await expect(page.getByRole('heading', { name: 'Đã đặt hàng' })).toBeVisible()
  const code = new URL(page.url()).pathname.split('/')[2]
  await press(page, page.getByRole('link', { name: 'Tài khoản' }))
  await press(page, page.getByRole('link', { name: 'Đơn của tôi' }))
  await press(page, page.getByRole('link', { name: code }))
  await expect(page.getByRole('heading', { name: code })).toBeVisible()

  // The owner creates a temporary password, which signs the customer out.
  await press(owner, owner.getByRole('navigation').getByRole('link', { name: /^Khách/ }))
  await type(owner, owner.getByLabel('Tìm khách'), phone)
  await owner.keyboard.press('Enter')
  await expect(owner.getByText('1 tài khoản, mới nhất trước', { exact: true })).toBeVisible()
  await press(owner, owner.getByRole('main').getByRole('listitem').getByRole('link'))
  await press(owner, owner.getByRole('button', { name: 'Tạo mật khẩu tạm' }))
  await press(owner, owner.getByRole('dialog').getByRole('button', { name: 'Tạo mật khẩu tạm' }))
  await expect(owner.getByRole('heading', { name: 'Mật khẩu tạm của Nguyễn Thị Mẫu' })).toBeFocused()
  const temporary = await owner.getByText(/^\w{4}-\w{4}-\w{4}$/).innerText()

  await page.reload()
  await type(page, page.getByLabel('Số điện thoại / Email / Nick name'), phone)
  await type(page, page.getByLabel('Mật khẩu'), temporary)
  await page.keyboard.press('Enter')
  await expect(page.getByRole('heading', { name: 'Đặt mật khẩu mới' })).toBeFocused()
  await type(page, page.getByLabel('Mật khẩu mới', { exact: true }), 'mua thu ha noi')
  await type(page, page.getByLabel('Nhập lại mật khẩu mới'), 'mua thu ha noi')
  await page.keyboard.press('Enter')
  await expect(page.getByRole('heading', { name: code })).toBeVisible()

  await press(page, page.getByRole('link', { name: '‹ Đơn của tôi' }))
  await press(page, page.getByRole('link', { name: 'Thông tin tài khoản' }))
  await press(page, page.getByRole('button', { name: 'Xóa tài khoản' }))
  await type(page, page.getByRole('dialog').getByLabel('Mật khẩu hiện tại'), 'mua thu ha noi')
  // The dialog first loads the codes of unfinished orders. Until then, Enter does nothing.
  await expect(page.getByRole('dialog').getByRole('button', { name: 'Xóa tài khoản' })).toBeEnabled()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('heading', { name: 'Đã xóa tài khoản' })).toBeVisible()
})

test('a customer uses Google and signs out everywhere without a mouse', async ({ page }) => {
  const dialog = page.getByRole('dialog')
  const phone = newPhone()
  await register(page, phone)
  chooseGoogleAccount(page, newGoogleUser())
  await press(page, googleButton(page))
  const form = page.locator('form').filter({ hasText: 'Google đã xác nhận.' })
  await type(page, form.getByLabel('Mật khẩu hiện tại'), CUSTOMER_PASSWORD)
  await page.keyboard.press('Enter')
  await expect(page.getByText('Đã liên kết với Google.')).toBeVisible()

  await press(page, page.getByRole('button', { name: 'Đăng xuất mọi thiết bị' }))
  await press(page, dialog.getByRole('button', { name: 'Đăng xuất mọi thiết bị' }))
  await press(page, page.getByRole('link', { name: 'Đăng nhập' }))
  await press(page, googleButton(page))

  // Back at the page where the customer pressed "Đăng nhập".
  await press(page, page.getByRole('link', { name: 'Tài khoản' }))
  await press(page, page.getByRole('link', { name: 'Thông tin tài khoản' }))
  await press(page, page.getByRole('button', { name: 'Bỏ liên kết' }))
  await type(page, dialog.getByLabel('Mật khẩu hiện tại'), CUSTOMER_PASSWORD)
  await page.keyboard.press('Enter')
  await expect(page.getByText('Đã bỏ liên kết với Google.')).toBeVisible()
})
