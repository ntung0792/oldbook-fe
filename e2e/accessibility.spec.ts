import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { addBook, forgetEarlierOrders, goToReview, lookUp, newTitle, placeOrder, signIn } from './helpers.ts'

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
  await page.getByRole('link', { name: 'Nhà giả kim' }).click()
  await expect(page.getByRole('heading', { name: 'Nhà giả kim' })).toBeVisible()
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
