import { expect } from '@playwright/test'
import {
  addBook,
  BANK_SCREENSHOT,
  cancelOrder,
  changeStatus,
  choosePicture,
  forgetEarlierOrders,
  goToReview,
  lookUp,
  newTitle,
  openBook,
  openFilters,
  PHOTO,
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
  // The list stays open while the customer orders.
  await owner.goto('/quan-ly/don-hang')
  await expect(owner.getByText('Cập nhật lúc')).toBeVisible()

  const phone = await goToReview(customer, title, 'mau@example.com')
  await expect(customer.getByText('mau@example.com')).toBeVisible()
  const code = await placeOrder(customer)
  expect(code).toMatch(/^[A-Z2-9]{8}$/)
  await expect(customer.getByText('45.000').first()).toBeVisible()
  await lookUp(customer, code, phone)
  await expect(customer.locator('[aria-current=step]')).toHaveText('Chờ xác nhận')
  await expect(customer.getByText('Nguyễn Thị Mẫu')).toBeHidden()

  await expect(owner.getByRole('link', { name: code })).toBeHidden()
  await owner.getByRole('button', { name: 'Làm mới' }).click()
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

test('delivery is free from 500.000 ₫', async ({ page: owner, browser }) => {
  const customer = await (await browser.newContext()).newPage()
  const title = newTitle()
  await signIn(owner)
  await addBook(owner, title, 2, '250.000')

  const phone = await goToReview(customer, title)
  const fee = customer.getByRole('row', { name: /Phí giao hàng/ })
  await expect(fee).toContainText('30.000')
  await expect(customer.getByText(/Miễn phí ship/)).toBeHidden()

  await customer.getByRole('link', { name: /^Giỏ hàng/ }).click()
  await customer.getByRole('button', { name: 'Thêm một cuốn' }).click()
  await expect(fee).toHaveText(/Miễn phí ship cho đơn hàng từ 500\.000\s₫\s*0\s₫/)
  await customer.getByRole('link', { name: 'Tiến hành đặt hàng' }).click()
  await customer.getByRole('button', { name: 'Xem lại đơn hàng' }).click()
  await expect(customer.getByRole('heading', { name: 'Xem lại và đặt hàng' })).toBeVisible()
  await expect(fee).toContainText('Miễn phí ship')
  const code = await placeOrder(customer)
  await expect(fee).toContainText('Miễn phí ship')
  await lookUp(customer, code, phone)
  await expect(fee).toContainText('Miễn phí ship')
  await owner.goto(`/quan-ly/don-hang/${code}`)
  await expect(owner.getByRole('row', { name: /Phí giao hàng/ })).toContainText('Miễn phí ship')
})

test('the owner deletes books, and their orders stay', async ({ page: owner, browser }) => {
  const customer = await (await browser.newContext()).newPage()
  const title = newTitle()
  await signIn(owner)
  await addBook(owner, title, 1)
  await goToReview(customer, title)
  const code = await placeOrder(customer)
  // The books share the first title, so that one search finds these three and nothing else.
  await addBook(owner, `${title} tập 2`, 1)
  await addBook(owner, `${title} tập 3`, 1)

  await owner.goto(`/quan-ly/sach?q=${encodeURIComponent(title)}`)
  await owner.getByRole('button', { name: `Xóa ${title}`, exact: true }).click()
  await owner.getByRole('dialog').getByRole('button', { name: 'Xóa sách' }).click()
  await expect(owner.getByText('Đã xóa 1 tựa sách.')).toBeVisible()
  await owner.getByLabel('Chọn tất cả 2 tựa sách').check()
  await owner.getByRole('button', { name: 'Xóa 2 tựa sách đã chọn' }).click()
  await owner.getByRole('dialog').getByRole('button', { name: 'Xóa 2 tựa sách' }).click()
  await expect(owner.getByText('Đã xóa 2 tựa sách.')).toBeVisible()
  await expect(owner.getByText('Không tìm thấy sách phù hợp.')).toBeVisible()

  await customer.goto(`/?q=${encodeURIComponent(title)}`)
  await expect(customer.getByText(title).first()).toBeVisible()
  await expect(customer.getByRole('link', { name: title })).toHaveCount(0)

  await owner.goto(`/quan-ly/don-hang/${code}`)
  await expect(owner.getByText(title)).toBeVisible()
  await cancelOrder(owner, 'Sách bị hỏng')
  await expect(owner.getByRole('heading', { name: 'Đơn đã hủy' })).toBeVisible()
})

test('the owner finds orders by date', async ({ page: owner, browser }) => {
  const customer = await (await browser.newContext()).newPage()
  const title = newTitle()
  await signIn(owner)
  await addBook(owner, title, 1)
  await goToReview(customer, title)
  const code = await placeOrder(customer)
  // "sv" writes a date as year-month-day.
  const day = (offset: number) =>
    new Date(Date.now() + offset * 86_400_000).toLocaleDateString('sv', { timeZone: 'Asia/Ho_Chi_Minh' })
  const shown = (date: string) => date.split('-').reverse().join('/')

  await owner.goto('/quan-ly/don-hang')
  await openFilters(owner)
  await owner.getByLabel('Từ ngày', { exact: true }).fill(shown(day(0)))
  await owner.getByLabel('Đến ngày', { exact: true }).fill(shown(day(-1)))
  await owner.getByRole('button', { name: 'Tìm' }).click()
  await expect(owner.getByLabel('Đến ngày', { exact: true })).toHaveAccessibleDescription(`Ngày hợp lệ từ ${shown(day(0))}`)
  await owner.getByLabel('Từ ngày', { exact: true }).fill(shown(day(1)))
  await owner.getByRole('button', { name: 'Tìm' }).click()
  await expect(owner.getByLabel('Từ ngày', { exact: true })).toHaveAccessibleDescription(`Ngày hợp lệ đến ${shown(day(-1))}`)
  await owner.getByRole('button', { name: 'Làm mới' }).click()
  await expect(owner.getByText('Ngày hợp lệ')).toBeHidden()
  await expect(owner.getByLabel('Đến ngày', { exact: true })).toHaveValue('')
  await owner.getByLabel('Từ ngày', { exact: true }).fill(shown(day(0)))
  await owner.getByLabel('Đến ngày', { exact: true }).fill(shown(day(0)))
  await owner.getByRole('button', { name: 'Tìm' }).click()
  await expect(owner).toHaveURL(/tu-ngay=.*den-ngay=/)
  await expect(owner.getByRole('link', { name: code })).toBeVisible()

  await owner.getByLabel('Từ ngày', { exact: true }).fill('01/01/2020')
  await owner.getByLabel('Đến ngày', { exact: true }).fill(shown(day(-1)))
  await owner.getByRole('button', { name: 'Tìm' }).click()
  await expect(owner.getByRole('link', { name: code })).toHaveCount(0)
  // Shows everything again.
  await owner.getByRole('button', { name: 'Làm mới' }).click()
  await expect(owner.getByRole('link', { name: code })).toBeVisible()
  await expect(owner.getByLabel('Từ ngày', { exact: true })).toHaveValue('')
  await expect(owner).toHaveURL(/don-hang$/)
})

test('a cancelled order returns the book to the store', async ({ page: owner, browser }) => {
  const customer = await (await browser.newContext()).newPage()
  const title = newTitle()
  await signIn(owner)
  await addBook(owner, title, 1)
  const phone = await goToReview(customer, title)
  const code = await placeOrder(customer)

  await owner.goto(`/quan-ly/don-hang/${code}`)
  await cancelOrder(owner, 'Sách bị hỏng')
  await expect(owner.getByRole('heading', { name: 'Đơn đã hủy' })).toBeVisible()

  await lookUp(customer, code, phone)
  await expect(customer.getByText('Đơn này đã bị hủy.')).toBeVisible()
  await expect(customer.getByText('Lý do: Sách bị hỏng')).toBeVisible()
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

  // Of the sample books in this category, only some are like new. They come first.
  await page.goto('/?danh-muc=6')
  await choice.selectOption('Tình trạng tốt nhất')
  await expect(page).toHaveURL(/sap-xep=tinh-trang/)
  await expect(page.locator('a.book-card').first()).toContainText('Như mới')
  await expect(page.locator('a.book-card').last()).not.toContainText('Như mới')

  // Without the search. The real prices are compared, because other tests add books too.
  await page.goto('/')
  await choice.selectOption('Giá tăng dần')
  await expect(page).toHaveURL(/sap-xep=gia-tang/)
  await expect(page.locator('a.book-card').first()).toBeVisible()
  const prices = (await page.locator('.card-price').allInnerTexts()).map((text) => Number(text.replace(/\D/g, '')))
  expect(prices).toEqual(prices.toSorted((a, b) => a - b))
})

test('a book gets light under the mouse and with the keyboard', async ({ page }) => {
  await page.goto('/')
  const book = page.locator('a.book-card').nth(1)
  const light = () => book.evaluate((card) => getComputedStyle(card, '::before').opacity)
  await expect(book).toBeVisible()
  expect(await light()).toBe('0')
  await book.hover()
  // A tap on a phone is no mouse, and the light would stay after it.
  await expect.poll(light).toBe((await page.evaluate(() => matchMedia('(hover: hover)').matches)) ? '1' : '0')
  await page.mouse.move(0, 0)
  await expect.poll(light).toBe('0')
  // After a key, the browser shows which element is selected.
  await page.keyboard.press('Shift')
  await book.focus()
  await expect.poll(light).toBe('1')
})

test('each part of a shelf belongs to the book that stands on it', async ({ page }) => {
  await page.goto('/')
  const second = page.locator('a.book-card').nth(1)
  await expect(second).toBeVisible()
  // The first book draws the board for the whole shelf, but a click on it must open the book above.
  const owner = await second.evaluate((card) => {
    const photo = card.querySelector('.photo')!.getBoundingClientRect()
    const hit = document.elementFromPoint(photo.left + photo.width / 2, photo.bottom + 8)
    return hit?.closest('a')?.getAttribute('href') === card.getAttribute('href')
  })
  expect(owner).toBe(true)
})

test('a wide screen has the bookcase in the centre, between the filters and the clock', async ({ page, isMobile }) => {
  test.skip(isMobile, 'A phone has no space for the clock.')
  const box = async (part: string) => (await page.locator(part).first().boundingBox())!
  await page.setViewportSize({ width: 1349, height: 800 })
  await page.goto('/')
  await expect(page.locator('a.book-card').first()).toBeVisible()
  await expect(page.locator('.wall')).toBeHidden()
  const before = await box('.case')

  for (const width of [1366, 1536, 1920]) {
    await page.setViewportSize({ width, height: 800 })
    await expect(page.locator('.clock')).toBeVisible()
    const [filters, bookcase, wall] = [await box('.catalogue aside'), await box('.case'), await box('.wall')]
    // The books keep their size.
    expect(bookcase.width).toBeCloseTo(before.width, 0)
    const screen = await page.evaluate(() => document.documentElement.clientWidth)
    expect(Math.abs(bookcase.x + bookcase.width / 2 - screen / 2)).toBeLessThan(1)
    expect(filters.width).toBeGreaterThan(200)
    expect(filters.width).toBeCloseTo(wall.width, 0)
    expect(filters.x + filters.width).toBeLessThan(bookcase.x)
    expect(bookcase.x + bookcase.width).toBeLessThan(wall.x)
    // The clock hangs clearly below the header.
    const header = await box('.site-header')
    expect(wall.y - (header.y + header.height)).toBeGreaterThan(90)
    // On a low screen the chat button does not cover the calendar.
    for (const height of [800, 776, 721, 650]) {
      await page.setViewportSize({ width, height })
      const [calendar, chat] = [await box('.calendar'), await box('.chat-button')]
      expect(calendar.y + calendar.height, `at ${width} x ${height}`).toBeLessThanOrEqual(chat.y)
    }
    // The title stays above the filters.
    expect((await box('h1')).x).toBeCloseTo(filters.x, 0)
  }
})

test('a visitor can look at any month and select a day in the calendar on the wall', async ({ page, isMobile }) => {
  test.skip(isMobile, 'A phone has no space for the calendar.')
  await page.setViewportSize({ width: 1366, height: 800 })
  await page.goto('/')
  const calendar = page.getByRole('region', { name: 'Lịch' })
  const size = await calendar.boundingBox()
  const clickInCalendar = async (name: string | RegExp, exact?: boolean) => {
    await calendar.getByRole('button', { name, exact }).click()
    // The size never changes, so the buttons stay where they are.
    expect(await calendar.boundingBox()).toEqual(size)
  }
  await expect(calendar.locator('[aria-current]')).toBeVisible()
  await clickInCalendar(/chọn tháng/)
  await clickInCalendar(/chọn năm/)
  await clickInCalendar('12 năm sau')
  await clickInCalendar('2032')
  // This month has six weeks.
  await clickInCalendar('Th 5', true)
  await expect(calendar.locator('[aria-current]')).toBeHidden()
  await clickInCalendar('31')
  await expect(calendar.getByRole('button', { name: '31', pressed: true })).toBeVisible()
  await clickInCalendar('Về hôm nay')
  await expect(calendar.locator('[aria-current]')).toBeVisible()
  await expect(calendar.locator('[aria-pressed=true]')).toBeHidden()
})

test('the search field is in the centre of the header', async ({ page }) => {
  test.skip(!!test.info().project.use.isMobile, 'On a phone it is below the logo')
  await page.goto('/')
  const nav = page.getByRole('navigation', { name: 'Chính' })
  await expect(nav.getByRole('link', { name: 'Đăng nhập' })).toBeVisible()
  for (const width of [800, 1100, 1280, 1366, 1536, 1920]) {
    await page.setViewportSize({ width, height: 800 })
    const search = (await page.locator('.search').boundingBox())!
    const middle = await page.evaluate(() => document.documentElement.clientWidth / 2)
    if (width >= 1100) expect(Math.abs(search.x + search.width / 2 - middle), `at ${width}`).toBeLessThanOrEqual(1)
    // It covers neither the logo nor the links.
    const logo = (await page.locator('.site-header .logo').boundingBox())!
    expect(search.x, `at ${width}`).toBeGreaterThan(logo.x + logo.width)
    expect(search.x + search.width, `at ${width}`).toBeLessThan((await nav.boundingBox())!.x)
  }
})

test('the logo opens the home page', async ({ page }) => {
  await page.goto('/?q=kim&trang=1')
  await expect(page.getByRole('heading', { name: 'Kết quả cho “kim”' })).toBeVisible()
  await page.getByRole('banner').getByRole('img').click()
  await expect(page.getByRole('heading', { name: 'Sách đang bán' })).toBeVisible()
  await expect(page).toHaveURL(/\/$/)
})

test('the footer shows how to reach the store', async ({ page }) => {
  await page.goto('/')
  // From the settings of the sample store.
  const footer = page.getByRole('contentinfo')
  for (const line of ['Địa chỉ: 12 Đường Mẫu, Phường Mẫu, Hà Nội', 'Liên hệ: 0900 000 000', 'Email: lienhe@example.com']) {
    await expect(footer.getByText(line, { exact: true })).toBeVisible()
  }
})

test('a button goes back to the top', async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('a.book-card').last()).toBeVisible()
  const button = page.getByRole('button', { name: 'Lên đầu trang' })
  await expect(button).toBeHidden()

  // Titles can need another line when the fonts arrive.
  await page.evaluate(() => document.fonts.ready)
  const height = () => page.evaluate(() => document.documentElement.scrollHeight)
  const before = await height()
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight))
  await expect(button).toBeInViewport({ ratio: 1 })
  expect(await height()).toBe(before)
  // Above the footer, not over it.
  const [place, footer] = [await button.boundingBox(), await page.getByRole('contentinfo').boundingBox()]
  expect(place!.y + place!.height).toBeLessThanOrEqual(footer!.y)

  await button.click()
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0)
  await expect(button).toBeHidden()
})

test('cuts the QR code out of a screenshot', async ({ page }) => {
  await signIn(page)
  await page.goto('/quan-ly/cai-dat')
  await expect(page.getByLabel('Ngân hàng', { exact: true })).toBeVisible()
  await choosePicture(page, PHOTO)
  await expect(page.getByText('Không tìm thấy mã QR trong ảnh này.')).toBeVisible()
  await choosePicture(page, BANK_SCREENSHOT)
  const picture = page.getByRole('img', { name: 'Mã QR của tài khoản' })
  await expect(picture).toBeVisible()
  // The screenshot is tall, and only the square QR code is left. It is not saved, because other tests use this store too.
  const size = await picture.evaluate((image: HTMLImageElement) => [image.naturalWidth, image.naturalHeight])
  expect(size).toEqual([600, 600])
})

test('the chat covers nothing while ordering on a phone, and the button to buy is always visible', async ({ page }) => {
  test.skip(page.viewportSize()!.width > 760, 'Computers have enough space for both.')
  const chat = page.getByRole('button', { name: 'Chat với trợ lý AI' })
  // Below everything that the customer reads or fills in, also before scrolling.
  const expectBelowThePage = async () => {
    await expect(chat).toBeVisible()
    const main = (await page.locator('.paper').boundingBox())!
    expect((await chat.boundingBox())!.y).toBeGreaterThanOrEqual(main.y + main.height)
  }
  const title = newTitle()
  await signIn(page)
  await addBook(page, title, 1)
  await openBook(page, title)
  const buy = page.getByRole('button', { name: 'Thêm vào giỏ' })
  await expect(buy).toBeInViewport({ ratio: 1 })
  const [chatBox, buyBox] = [(await chat.boundingBox())!, (await buy.boundingBox())!]
  expect(chatBox.y + chatBox.height).toBeLessThanOrEqual(buyBox.y)
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight))
  await expect(buy).toBeInViewport({ ratio: 1 })

  await goToReview(page, title)
  await expectBelowThePage()
  await page.goBack()
  await expect(page.getByRole('heading', { name: 'Thông tin nhận hàng' })).toBeVisible()
  await expectBelowThePage()
  await page.getByRole('link', { name: 'Giỏ hàng' }).click()
  await expect(page.getByRole('link', { name: 'Tiến hành đặt hàng' })).toBeVisible()
  await expectBelowThePage()
  await page.getByRole('link', { name: 'Tiến hành đặt hàng' }).click()
  await page.getByRole('button', { name: 'Xem lại đơn hàng' }).click()
  await placeOrder(page)
  await expectBelowThePage()
})
