import { expect, test } from '@playwright/test'

const TARGET = 3000

// A typical 4G connection of 9 Mbit/s, and a phone that is 4 times slower than this computer.
const NETWORK = { offline: false, latency: 165, downloadThroughput: 9_000_000 / 8, uploadThroughput: 1_500_000 / 8 }
const CPU = { rate: 4 }

// One after the other, because they would slow each other down.
test.describe.configure({ mode: 'serial' })

for (const [name, address] of [
  // A category with 13 sample books. The books of the other tests have tiny photos.
  ['catalogue', '/?danh-muc=6'],
  ['book', '/sach/34'],
]) {
  test(`the main content of the ${name} page appears within 3 seconds`, async ({ browser }) => {
    const times: number[] = []
    for (let visit = 0; visit < 3; visit++) {
      // A new window has nothing saved, like a first visit.
      const context = await browser.newContext()
      const page = await context.newPage()
      const devtools = await context.newCDPSession(page)
      await devtools.send('Network.enable')
      await devtools.send('Network.emulateNetworkConditions', NETWORK)
      await devtools.send('Emulation.setCPUThrottlingRate', CPU)
      await page.goto(address, { waitUntil: 'networkidle' })
      await expect(page.locator('main img').first()).toBeVisible()
      if (name === 'catalogue') await expect(page.getByText('13 tựa sách')).toBeVisible()
      // The time at which the largest text or image in the window appeared.
      times.push(
        await page.evaluate(
          () =>
            new Promise<number>((resolve) => {
              new PerformanceObserver((list) => resolve(list.getEntries().at(-1)!.startTime)).observe({
                type: 'largest-contentful-paint',
                buffered: true,
              })
            }),
        ),
      )
      await context.close()
    }
    console.log(`${name}: ${times.map(Math.round).join(', ')} ms`)
    expect(Math.max(...times)).toBeLessThan(TARGET)
  })
}
