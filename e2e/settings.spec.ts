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

// One after the other, because each saves the complete settings of the store.
test.describe.configure({ mode: 'default' })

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

test('customers read the policies that the owner has written', async ({ page, browser }) => {
  const owner = await (await browser.newContext()).newPage()
  const link = page.getByRole('link', { name: 'Chính sách của tiệm' })
  await page.goto('/chinh-sach')
  await expect(page.getByText('Tiệm chưa công bố chính sách.')).toBeVisible()
  await expect(link).toBeHidden()

  await signIn(owner)
  await owner.goto('/quan-ly/cai-dat')
  const field = owner.getByLabel('Chính sách của tiệm')
  await field.fill('a'.repeat(6001))
  await owner.getByRole('button', { name: 'Lưu cài đặt' }).click()
  await expect(owner.getByText('Nhập tối đa 6.000 ký tự.')).toBeVisible()
  await expect(field).toBeFocused()
  await field.fill('Đổi trả\nTrong 3 ngày, <b>nếu sách sai</b>.')
  await save(owner)

  await page.goto('/')
  await link.click()
  await expect(page.getByRole('heading', { name: 'Chính sách của tiệm' })).toBeVisible()
  const text = page.getByText('Đổi trả')
  expect(await text.innerText()).toBe('Đổi trả\nTrong 3 ngày, <b>nếu sách sai</b>.')

  await owner.reload()
  await field.fill('')
  await save(owner)
  await page.reload()
  await expect(page.getByText('Tiệm chưa công bố chính sách.')).toBeVisible()
  await expect(link).toBeHidden()
})
