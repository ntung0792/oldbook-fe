import { expect, type Page } from '@playwright/test'
import { forgetEarlierOrders, signIn } from './helpers.ts'
import { test } from './test.ts'

// The questions of a visitor are counted in the same place as orders.
test.beforeEach(forgetEarlierOrders)

const chatButton = (page: Page) => page.getByRole('button', { name: 'Chat với trợ lý AI' })
const chat = (page: Page) => page.getByRole('dialog', { name: 'Trợ lý AI' })
const field = (page: Page) => page.getByLabel('Câu hỏi', { exact: true })

test('a visitor asks the AI assistant and opens the suggested book', async ({ page, context, isMobile }) => {
  await page.goto('/')
  const tooltip = () => chatButton(page).evaluate((button) => getComputedStyle(button, '::after').content)
  expect(await tooltip()).toBe('none')
  if (!isMobile) {
    await chatButton(page).hover()
    expect(await tooltip()).toBe('"Chat với trợ lý AI"')
  }
  await chatButton(page).click()
  await expect(chatButton(page)).toBeHidden()
  await chat(page).getByRole('button', { name: 'Có sách nào cho thiếu nhi không?' }).click()
  const book = chat(page).getByRole('link', { name: 'Dế Mèn phiêu lưu ký' })
  await expect(book).toBeVisible()
  // Plain text, also when the AI sends HTML.
  await expect(chat(page).getByText('<b>Chúc bạn đọc vui!</b>')).toBeVisible()

  await book.click()
  await expect(page.getByRole('heading', { name: 'Dế Mèn phiêu lưu ký', level: 1 })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Quay lại' })).toHaveAttribute('href', '/')
  // The window makes place for the book on a phone, and stays beside it on a computer.
  await expect(chat(page)).toBeVisible({ visible: page.viewportSize()!.width > 760 })

  await page.reload()
  await chatButton(page).click()
  await expect(book).toBeVisible()
  const otherTab = await context.newPage()
  await otherTab.goto('/')
  await chatButton(otherTab).click()
  await expect(chat(otherTab).getByText('Chào bạn!')).toBeVisible()

  await chat(page).getByRole('button', { name: 'Xóa cuộc trò chuyện' }).click()
  await expect(chat(page).getByText('Chào bạn!')).toBeVisible()
  await expect(book).toBeHidden()
})

test('the chat works with the keyboard, waits, and asks again after an error', async ({ page }) => {
  let answer = () => {}
  const waiting = new Promise<void>((resolve) => (answer = resolve))
  await page.route(
    '**/api/chat',
    async (route) => {
      await waiting
      await route.fulfill({ status: 503, json: { code: 'CHAT_UNAVAILABLE' } })
    },
    { times: 1 },
  )
  await page.goto('/tra-cuu')
  await chatButton(page).focus()
  await page.keyboard.press('Enter')
  await expect(chat(page)).toBeVisible()
  await field(page).focus()
  await page.keyboard.type('Có Dế Mèn phiêu lưu ký không?')
  await page.keyboard.press('Enter')
  const contact = chat(page).getByRole('link', { name: '0900 000 000' }).last()
  await expect(chat(page).getByText('Đang tìm câu trả lời')).toBeVisible()
  await expect(contact).toBeInViewport({ ratio: 1 })
  answer()
  const problem = chat(page).getByRole('alert').filter({ hasText: 'Hệ thống chat đang gặp sự cố.' })
  await expect(problem.getByRole('link', { name: '0900 000 000' })).toHaveAttribute('href', 'tel:0900000000')
  await expect(contact).toBeInViewport({ ratio: 1 })
  await expect(contact).toHaveAttribute('href', 'tel:0900000000')

  await chat(page).getByRole('button', { name: 'Thử lại' }).focus()
  await page.keyboard.press('Enter')
  await expect(chat(page).getByRole('link', { name: 'Dế Mèn phiêu lưu ký' })).toBeInViewport()
  await expect(chat(page).getByRole('log')).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(chat(page)).toBeHidden()
  await expect(chatButton(page)).toBeFocused()
})

test('the buttons in the corner cover neither each other nor the footer', async ({ page }) => {
  const toTop = page.getByRole('button', { name: 'Lên đầu trang' })
  const box = async (part: ReturnType<typeof chatButton>) => (await part.boundingBox())!
  for (const address of ['/', '/tra-cuu', '/gio-hang', '/dang-nhap']) {
    await page.goto(address)
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    // The books make the page longer.
    await page.waitForLoadState('networkidle')
    // Measured again when the page still moves, for example because a font arrives.
    await expect(async () => {
      await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight))
      await expect(chatButton(page)).toBeInViewport({ ratio: 1 })
      const [button, main, footer] = [await box(chatButton(page)), await box(page.getByRole('main')), await box(page.getByRole('contentinfo'))]
      expect(button.y + button.height).toBeLessThanOrEqual(footer.y)
      // Below the page or beside it.
      expect(button.y >= main.y + main.height || button.x >= main.x + main.width).toBe(true)
      if (address !== '/') return
      await expect(toTop).toBeVisible()
      const top = await box(toTop)
      expect(top.y + top.height).toBeLessThan(button.y)
    }).toPass({ timeout: 10_000 })
  }
  await signIn(page)
  await expect(chatButton(page)).toBeHidden()
})
