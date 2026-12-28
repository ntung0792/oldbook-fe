import { expect } from '@playwright/test'
import {
  addBook,
  changeStatus,
  forgetEarlierOrders,
  goToReview,
  lookUp,
  newTitle,
  openBook,
  placeOrder,
  signIn,
} from './helpers.ts'
import { test } from './test.ts'

test.beforeEach(forgetEarlierOrders)

// Each person has their own browser window, so the owner and the customers share no cookies or cart.
test('the owner sells a book', async ({ page: owner, browser }) => {
  const customer = await (await browser.newContext()).newPage()
  const title = newTitle()
  await signIn(owner)
  await addBook(owner, title, 2)

  const phone = await goToReview(customer, title)
  const code = await placeOrder(customer)
  expect(code).toMatch(/^[A-Z2-9]{8}$/)
  await expect(customer.getByText('45.000').first()).toBeVisible()
  await lookUp(customer, code, phone)
  await expect(customer.locator('[aria-current=step]')).toHaveText('Chờ xác nhận')
  await expect(customer.getByText('Nguyễn Thị Mẫu')).toBeHidden()

  await owner.goto('/quan-ly/don-hang')
  await owner.getByRole('link', { name: code }).click()
  await expect(owner.getByRole('heading', { name: code })).toBeVisible()
  await expect(owner.getByText('Nguyễn Thị Mẫu')).toBeVisible()
  await owner.getByRole('button', { name: 'Đánh dấu đã thanh toán' }).click()
  await changeStatus(owner, 'Xác nhận đơn')
  await changeStatus(owner, 'Chuyển sang Đang giao')
  await changeStatus(owner, 'Hoàn thành đơn')
  await expect(owner.getByRole('heading', { name: 'Đơn đã hoàn thành' })).toBeVisible()

  await lookUp(customer, code, phone)
  await expect(customer.locator('[aria-current=step]')).toHaveText('Hoàn thành')
  await openBook(customer, title)
  await expect(customer.getByText('Còn 1 cuốn')).toBeVisible()
})

test('a cancelled order returns the book to the store', async ({ page: owner, browser }) => {
  const customer = await (await browser.newContext()).newPage()
  const title = newTitle()
  await signIn(owner)
  await addBook(owner, title, 1)
  const phone = await goToReview(customer, title)
  const code = await placeOrder(customer)

  await owner.goto(`/quan-ly/don-hang/${code}`)
  await changeStatus(owner, 'Hủy đơn')
  await expect(owner.getByRole('heading', { name: 'Đơn đã hủy' })).toBeVisible()

  await lookUp(customer, code, phone)
  await expect(customer.getByText('Đơn này đã bị hủy.')).toBeVisible()
  await openBook(customer, title)
  await expect(customer.getByText('Còn 1 cuốn')).toBeVisible()
})

test('only one customer gets the last copy', async ({ page: owner, browser }) => {
  const first = await (await browser.newContext()).newPage()
  const second = await (await browser.newContext()).newPage()
  const title = newTitle()
  await signIn(owner)
  await addBook(owner, title, 1)
  await goToReview(first, title)
  await goToReview(second, title)

  await placeOrder(first)
  await second.getByRole('button', { name: 'Đặt hàng' }).click()

  await expect(second.getByRole('heading', { name: 'Chưa đặt được đơn hàng' })).toBeVisible()
  await expect(second.getByText(`“${title}” vừa được người khác mua.`)).toBeVisible()
})
