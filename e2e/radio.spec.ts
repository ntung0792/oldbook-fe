import { expect, type Page } from '@playwright/test'
import { expectAccessible, silence } from './helpers.ts'
import { test } from './test.ts'

/** Only this page gets the music, so no radio appears in the other tests. Each piece lasts two seconds. */
async function showMusic(page: Page, names: string[]) {
  const json = names.map((name, i) => ({ id: String(i), name, seconds: 2, url: `/photos/music/${i}.mp3` }))
  await page.route('**/api/music', (route) => route.fulfill({ json }))
  await page.route('**/photos/music/*', (route) => route.fulfill({ contentType: 'audio/mpeg', body: silence(2) }))
}

/**
 * The WebKit that Playwright has for Windows plays no sound at all. The Firefox on GitHub has no sound device, and there
 * a piece ends at once.
 */
const hasSound = (page: Page) =>
  page.evaluate(
    () =>
      new Promise<boolean>((resolve) => {
        const audio = new Audio('/photos/music/0.mp3')
        let start = 0
        audio.onplaying = () => (start = Date.now())
        audio.onended = () => resolve(Date.now() - start > 1000)
        audio.play().catch(() => resolve(false))
      }),
  )

const radio = (page: Page) => page.getByRole('region', { name: 'Đài nhạc' })
const knob = (page: Page) => page.getByRole('switch', { name: 'Bật nhạc' })

test('the radio plays its list again and again, also on other pages, until it is switched off', async ({ page, isMobile, browserName }) => {
  await showMusic(page, ['Chiều thu', 'Mưa'])
  let requests = 0
  page.on('request', (request) => (requests += Number(request.url().includes('/photos/music/'))))
  await page.goto('/')
  await expect(radio(page)).toBeVisible()
  // Starts by itself, at the latest with the first click anywhere.
  await page.getByRole('heading', { name: 'Sách đang bán' }).click()
  const sound = await hasSound(page)
  if (browserName === 'chromium') expect(sound).toBe(true)
  if (!sound) {
    // Then the radio switches itself off and does not go on asking the server.
    await expect(knob(page)).not.toBeChecked()
    const before = requests
    await page.waitForTimeout(1000)
    expect(requests).toBe(before)
    return
  }
  await expect(knob(page)).toBeChecked()
  for (const name of ['Mưa', 'Chiều thu', 'Mưa']) await expect(radio(page)).toContainText(name)

  // Another page does not stop it.
  await page.locator('a.book-card').first().click()
  await expect(page).toHaveURL(/\/sach\//)
  const source = () => page.locator('audio').evaluate((audio: HTMLAudioElement) => audio.src)
  const before = await source()
  await expect.poll(source).not.toBe(before)
  await page.goBack()

  const tip = (text: string) => radio(page).getByText(text, { exact: true })
  await knob(page).click()
  await expect(radio(page)).toContainText('OFF')
  // The mouse is still over the knob.
  if (!isMobile) await expect(tip('Bật')).toBeVisible()
  await page.reload()
  await page.getByRole('heading', { name: 'Sách đang bán' }).click()
  await expect(knob(page)).not.toBeChecked()
  // While it is off, these buttons start nothing.
  await page.getByRole('button', { name: 'Bản nhạc sau' }).click()
  await expect(radio(page)).toContainText('OFF')
  await knob(page).click()
  await expect(radio(page)).toContainText('♪ Chiều thu')
  await page.getByRole('button', { name: 'Bản nhạc sau' }).click()
  await expect(radio(page)).toContainText('♪ Mưa')
})

test('the red knob has a tooltip under the mouse', async ({ page, isMobile }) => {
  test.skip(isMobile, 'A phone has no mouse.')
  await showMusic(page, ['Chiều thu'])
  // Otherwise some browsers start the music by themselves.
  await page.addInitScript(() => localStorage.setItem('radio', 'off'))
  await page.goto('/')
  const tip = radio(page).getByText('Bật', { exact: true })
  await expect(radio(page)).toBeVisible()
  await expect(tip).toBeHidden()
  await knob(page).hover()
  await expect(tip).toBeVisible()
  await expectAccessible(page, 'the tooltip of the radio')
})

test('the radio stands on the bookcase, and the books keep their size and place', async ({ page }) => {
  const sizes = () => page.locator('a.book-card .photo').evaluateAll((all) => all.map((photo) => photo.clientWidth))
  await page.goto('/')
  await expect(page.locator('a.book-card').first()).toBeVisible()
  await expect(radio(page)).toBeHidden()
  const before = await sizes()

  await showMusic(page, ['Một bản nhạc có cái tên rất dài để thử xem đài có hiện đúng không'])
  const phone = page.viewportSize()!.width <= 760
  for (const width of phone ? [360, 390] : [800, 1100, 1280, 1366, 1920]) {
    await page.setViewportSize({ width, height: 800 })
    // A long title has to stay beside the radio.
    for (const address of ['/', '/?q=nh%C3%A0+gi%E1%BA%A3+kim']) {
      await page.goto(address)
      await expect(radio(page)).toBeVisible()
      await expect(page.locator('a.book-card').first()).toBeVisible()
      // All at once, because the page still moves a little while fonts and books arrive.
      const [box, shelves, title, antenna, header] = await page.evaluate(async () => {
        await document.fonts.ready
        const parts = ['.radio', '.case', '.band .wrap > div', '.antenna', '.site-header']
        return parts.map((part) => document.querySelector(part)!.getBoundingClientRect().toJSON() as DOMRect)
      })
      expect(Math.abs(box.bottom - shelves.top), `${address} at ${width}`).toBeLessThanOrEqual(3)
      expect(title.right <= box.left || title.bottom <= box.top, `title of ${address} at ${width}`).toBe(true)
      expect(antenna.top, `antenna of ${address} at ${width}`).toBeGreaterThan(header.bottom)
    }
  }
  if (!phone) {
    await page.setViewportSize({ width: 1280, height: 720 })
    await page.goto('/')
    await expect(page.locator('a.book-card').first()).toBeVisible()
    expect((await sizes())[0]).toBe(before[0])
  }
})
