import { test as base } from '@playwright/test'
import { standInForGoogle } from './google.ts'

/** Every window of these tests meets the stand-in instead of Google, also the windows that a test opens itself. */
export const test = base.extend<object, { googleStandIn: void }>({
  googleStandIn: [
    async ({ browser }, use) => {
      const open = browser.newContext.bind(browser)
      browser.newContext = async (options) => {
        const context = await open(options)
        await standInForGoogle(context)
        return context
      }
      await use()
    },
    { scope: 'worker', auto: true },
  ],
})
