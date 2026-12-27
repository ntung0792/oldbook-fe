import { defineConfig, devices } from '@playwright/test'

const desktop = { width: 1280, height: 900 }
const phone = { width: 390, height: 844 }

/** Every browser runs the main journeys in both sizes. The other tests run where their result can differ. */
export default defineConfig({
  outputDir: '../test-results',
  reporter: process.env.CI ? [['list'], ['html', { open: 'never', outputFolder: '../playwright-report' }]] : 'list',
  forbidOnly: Boolean(process.env.CI),
  fullyParallel: true,
  // Firefox sometimes misses a click right after a page opens. A test that needs a second try is listed as "flaky".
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
      testIgnore: 'speed.spec.ts',
    },
    {
      name: 'chromium-phone',
      use: devices['Pixel 7'],
      testMatch: ['journeys.spec.ts', 'accessibility.spec.ts'],
    },
    {
      name: 'firefox-desktop',
      use: { ...devices['Desktop Firefox'], viewport: desktop },
      testMatch: ['journeys.spec.ts', 'keyboard.spec.ts'],
    },
    {
      // Playwright cannot imitate a phone in Firefox, so this is a small window.
      name: 'firefox-phone',
      use: { ...devices['Desktop Firefox'], viewport: phone },
      testMatch: 'journeys.spec.ts',
    },
    {
      name: 'webkit-desktop',
      use: { ...devices['Desktop Safari'], viewport: desktop },
      testMatch: 'journeys.spec.ts',
    },
    { name: 'webkit-phone', use: devices['iPhone 15'], testMatch: 'journeys.spec.ts' },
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
