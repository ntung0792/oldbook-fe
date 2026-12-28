import { execFileSync } from 'node:child_process'
import { expect } from '@playwright/test'
import { addBook, forgetEarlierOrders, goToReview, newTitle, placeOrder, signIn, sql } from './helpers.ts'
import { expectEmails, newEmail } from './mailbox.ts'
import { test } from './test.ts'

const mailbox = (action: 'start' | 'stop') => execFileSync('docker', [action, 'oldbook-e2e-mailbox-1'])

test.beforeEach(forgetEarlierOrders)
test.afterEach(() => void mailbox('start'))

test('an order succeeds while the mail service is away, and the email follows later', async ({ page: owner, browser }) => {
  const customer = await (await browser.newContext()).newPage()
  const title = newTitle()
  const email = newEmail()
  await signIn(owner)
  await addBook(owner, title, 1)
  await goToReview(customer, title, email)
  mailbox('stop')
  const code = await placeOrder(customer)

  await owner.goto(`/quan-ly/don-hang/${code}`)
  await expect(owner.getByText('Chưa gửi được. Tiệm đang thử lại.')).toBeVisible({ timeout: 40_000 })
  mailbox('start')
  // The store waits minutes before it tries again. The test does not. The first try can still come too early, while the
  // mail service is starting, so the waiting emails are made due until one is sent.
  await expect(async () => {
    sql("UPDATE order_email SET next_attempt_at = now() WHERE status = 'WAITING'")
    await owner.reload()
    await expect(owner.getByText(/^Đã gửi \d/)).toBeVisible({ timeout: 3_000 })
  }).toPass({ timeout: 60_000 })
  await expectEmails(code, email, [`Tiệm đã nhận đơn ${code}`])
})
