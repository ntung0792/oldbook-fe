import { defineConfig, devices } from '@playwright/test'

const desktop = { width: 1280, height: 900 }
const phone = { width: 390, height: 844 }

const journeys = ['journeys.spec.ts', 'accounts.spec.ts', 'access.spec.ts', 'google.spec.ts', 'emails.spec.ts', 'chat.spec.ts', 'radio.spec.ts']

/** Every browser runs the main journeys in both sizes. The other tests run where their result can differ. */
export default defineConfig({
  outputDir: '../test-results',
  reporter: process.env.CI ? [['list'], ['html', { open: 'never', outputFolder: '../playwright-report' }]] : 'list',
  forbidOnly: Boolean(process.env.CI),
  fullyParallel: true,
  // A test that needs a second try is listed as "flaky".
  retries: process.env.CI ? 1 : 0,
  workers: process.env.CI ? 2 : 4,
  // WebKit is slow on Windows when several tests run at the same time.
  timeout: 120_000,
  expect: { timeout: 10_000 },
  use: {
    baseURL: 'https://localhost:8443',
    // The certificate of the test store is made on this computer.
    ignoreHTTPSErrors: true,
    locale: 'vi-VN',
    trace: 'retain-on-failure',
  },
  projects: [
    {
      name: 'chromium-desktop',
      use: { ...devices['Desktop Chrome'], viewport: desktop },
      testIgnore: ['speed.spec.ts', 'owner-everywhere.spec.ts', 'mail-away.spec.ts', 'music.spec.ts'],
    },
    {
      name: 'chromium-phone',
      use: devices['Pixel 7'],
      testMatch: [...journeys, 'accessibility.spec.ts'],
    },
    {
      name: 'firefox-desktop',
      use: { ...devices['Desktop Firefox'], viewport: desktop },
      testMatch: [...journeys, 'keyboard.spec.ts', 'settings.spec.ts'],
    },
    {
      // Playwright cannot imitate a phone in Firefox, so this is a small window.
      name: 'firefox-phone',
      use: { ...devices['Desktop Firefox'], viewport: phone },
      testMatch: journeys,
    },
    {
      name: 'webkit-desktop',
      use: { ...devices['Desktop Safari'], viewport: desktop },
      testMatch: journeys,
    },
    { name: 'webkit-phone', use: devices['iPhone 15'], testMatch: [...journeys, 'settings.spec.ts'] },
    {
      // After the other tests, because it signs their owner out.
      name: 'owner-everywhere',
      use: { ...devices['Desktop Chrome'], viewport: desktop },
      testMatch: 'owner-everywhere.spec.ts',
      dependencies: process.env.CI ? [] : ['chromium-desktop', 'chromium-phone'],
    },
    {
      // After the other tests, because its radio would appear in their pages.
      name: 'music',
      use: { ...devices['Desktop Chrome'], viewport: desktop },
      testMatch: 'music.spec.ts',
      dependencies: process.env.CI ? [] : ['chromium-desktop', 'chromium-phone'],
    },
    {
      // After the other tests, because it switches off the mailbox. It also needs the owner to stay signed in.
      name: 'mail-away',
      use: { ...devices['Desktop Chrome'], viewport: desktop },
      testMatch: 'mail-away.spec.ts',
      dependencies: process.env.CI ? [] : ['owner-everywhere', 'music'],
    },
    {
      // After the other tests, because they would make the measurement slower.
      name: 'speed',
      // Recording a trace would slow the page down.
      use: { ...devices['Pixel 7'], trace: 'off' },
      testMatch: 'speed.spec.ts',
      dependencies: process.env.CI ? [] : ['chromium-desktop', 'chromium-phone'],
    },
  ],
})
