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
  ship,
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

  const phone = await goToReview(customer, title, 'mau@example.com')
  await expect(customer.getByText('mau@example.com')).toBeVisible()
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
  await ship(owner, 'GHN8K2M4T7')
  await lookUp(customer, code, phone)
  await expect(customer.getByText('GHN8K2M4T7')).toBeVisible()
  // The owner notices a mistake in the code.
  await owner.getByRole('button', { name: 'Sửa mã vận đơn' }).click()
  await owner.getByRole('dialog').getByLabel('Mã vận đơn').fill('GHN9')
  await owner.getByRole('dialog').getByRole('button', { name: 'Lưu và gửi email' }).click()
  await expect(owner.getByRole('dialog')).toBeHidden()
  await lookUp(customer, code, phone)
  await expect(customer.getByText('GHN9')).toBeVisible()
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

test('a customer removes all filters', async ({ page }) => {
  const title = newTitle()
  await signIn(page)
  await addBook(page, title, 1)
  await page.goto(`/?q=${encodeURIComponent(title)}&gia-tu=1000`)
  await expect(page.getByText(/^1 tựa sách/)).toBeVisible()
  // Phones show the filters in a panel.
  const panel = page.getByRole('button', { name: 'Bộ lọc (1)' })
  if (await panel.isVisible()) await panel.click()
  await expect(page.getByRole('textbox', { name: 'Từ', exact: true })).toHaveValue(/1\.000/)
  await page.getByRole('button', { name: 'Bỏ lọc' }).focus()
  await page.keyboard.press('Enter')
  await expect(page.getByText('mới đăng trước')).toBeVisible()
  await expect(page).toHaveURL(/\/$/)
})

test('a customer sorts the books', async ({ page }) => {
  await signIn(page)
  const title = newTitle()
  // Together with this first part, the search finds only these books.
  for (const end of ['Đ', 'Ă', 'D']) await addBook(page, `${title} ${end}`, 1)
  const ends = async () => (await page.locator('.book-card strong').allInnerTexts()).map((text) => text.at(-1)).join('')

  await page.goto(`/?q=${encodeURIComponent(title)}`)
  await expect.poll(ends).toBe('DĂĐ')
  const choice = page.getByLabel('Sắp xếp theo:')
  await choice.focus()
  await choice.selectOption('A -> Z')
  await expect.poll(ends).toBe('ĂDĐ')
  await expect(choice).toBeFocused()
  await choice.selectOption('Z -> A')
  await expect.poll(ends).toBe('ĐDĂ')

  // The choice stays after a reload, and Back returns to the earlier one.
  await page.reload()
  await expect.poll(ends).toBe('ĐDĂ')
  await expect(choice).toHaveValue('ten-z-a')
  await page.goBack()
  await expect.poll(ends).toBe('ĂDĐ')
  await expect(choice).toHaveValue('ten-a-z')

  // Without the search. The real prices are compared, because other tests add books too.
  await page.goto('/')
  await choice.selectOption('Giá tăng dần')
  await expect(page).toHaveURL(/sap-xep=gia-tang/)
  await expect(page.locator('.book-card').first()).toBeVisible()
  const prices = (await page.locator('.card-price').allInnerTexts()).map((text) => Number(text.replace(/\D/g, '')))
  expect(prices).toEqual(prices.toSorted((a, b) => a - b))
})
