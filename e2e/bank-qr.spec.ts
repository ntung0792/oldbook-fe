import { expect, type Page } from '@playwright/test'
import {
  addBook,
  BANK_SCREENSHOT,
  choosePicture,
  forgetEarlierOrders,
  goToReview,
  lookUp,
  newTitle,
  placeOrder,
  signIn,
} from './helpers.ts'
import { test } from './test.ts'

async function save(page: Page) {
  await page.getByRole('button', { name: 'Lưu cài đặt' }).click()
  await expect(page.getByText('Đã lưu cài đặt.')).toBeVisible()
}

test('customers who pay by bank transfer see the QR code', async ({ page, browser }) => {
  forgetEarlierOrders()
  const owner = await (await browser.newContext()).newPage()
  await signIn(owner)
  const title = newTitle()
  await addBook(owner, title, 1)
  await owner.goto('/quan-ly/cai-dat')
  await expect(owner.getByLabel('Ngân hàng', { exact: true })).toBeVisible()
  await choosePicture(owner, BANK_SCREENSHOT)
  await expect(owner.getByRole('img', { name: 'Mã QR của tài khoản' })).toBeVisible()
  await save(owner)

  const phone = await goToReview(page, title)
  const code = await placeOrder(page)
  const picture = page.getByRole('img', { name: 'Mã QR để chuyển khoản' })
  await expect(picture).toBeVisible()
  const download = page.waitForEvent('download')
  await page.getByRole('link', { name: 'Lưu ảnh mã QR' }).click()
  expect((await download).suggestedFilename()).toBe('ma-qr.png')
  await lookUp(page, code, phone)
  await expect(picture).toBeVisible()
  expect(await (await page.request.get('/api/store')).text()).not.toContain('data:image')

  await owner.reload()
  await owner.getByRole('button', { name: 'Xóa ảnh' }).click()
  await save(owner)
  await page.reload()
  await lookUp(page, code, phone)
  await expect(page.getByText('Đơn chưa thanh toán')).toBeVisible()
  await expect(picture).toBeHidden()
})
