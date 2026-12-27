import { expect, test, type Locator, type Page } from '@playwright/test'
import { forgetEarlierOrders, newTitle, OWNER, PHOTO } from './helpers.ts'

test.beforeEach(forgetEarlierOrders)

/** Presses Tab, and then Shift and Tab, until the element has the focus. Fails when the keyboard cannot reach it. */
async function tabTo(page: Page, element: Locator) {
  await expect(element).toBeVisible()
  for (const key of ['Tab', 'Shift+Tab']) {
    for (let i = 0; i < 60; i++) {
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
  await press(page, page.getByRole('button', { name: 'Đặt hàng' }))
  await expect(page.getByRole('heading', { name: 'Đã đặt hàng' })).toBeVisible()
  const code = new URL(page.url()).pathname.split('/')[2]

  await press(page, page.getByRole('link', { name: 'Tra cứu đơn' }))
  await type(page, page.getByLabel('Mã đơn hàng'), code)
  await type(page, page.getByLabel('Số điện thoại'), '0900000321')
  await page.keyboard.press('Enter')
  await expect(page.getByRole('heading', { name: code })).toBeFocused()

  await owner.goto('/quan-ly/don-hang')
  await press(owner, owner.getByRole('link', { name: code }))
  for (const action of ['Xác nhận đơn', 'Chuyển sang Đang giao', 'Đánh dấu đã thanh toán', 'Hoàn thành đơn']) {
    await press(owner, owner.getByRole('button', { name: action }))
    if (action === 'Đánh dấu đã thanh toán') continue
    await press(owner, owner.getByRole('dialog').getByRole('button', { name: action }))
    await expect(owner.getByRole('dialog')).toBeHidden()
  }
  await expect(owner.getByRole('heading', { name: 'Đơn đã hoàn thành' })).toBeFocused()
})
