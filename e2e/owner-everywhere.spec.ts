import { expect } from '@playwright/test'
import { changeStatus, forgetEarlierOrders, signIn } from './helpers.ts'
import { test } from './test.ts'

test.beforeEach(forgetEarlierOrders)

test('the owner signs out everywhere', async ({ page, browser }) => {
  const other = await (await browser.newContext()).newPage()
  await signIn(page)
  await signIn(other)
  await page.goto('/quan-ly/cai-dat')
  await changeStatus(page, 'Đăng xuất mọi thiết bị')
  await expect(page.getByRole('heading', { name: 'Đăng nhập quản lý' })).toBeVisible()
  await other.reload()
  await expect(other.getByRole('heading', { name: 'Đăng nhập quản lý' })).toBeVisible()
  await signIn(other)
})
