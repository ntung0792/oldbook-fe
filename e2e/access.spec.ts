import { expect, type BrowserContext, type Page } from '@playwright/test'
import {
  changeStatus,
  CUSTOMER_PASSWORD,
  customerSignIn,
  findCustomer,
  forgetEarlierOrders,
  newPhone,
  register,
  signIn,
} from './helpers.ts'
import { test } from './test.ts'

test.beforeEach(forgetEarlierOrders)

const ownerOrders = (page: Page) => page.getByRole('heading', { name: 'Đơn hàng', level: 1 })
const customerOrders = (page: Page) => page.getByRole('heading', { name: 'Bạn chưa có đơn nào' })
const details = (page: Page) => page.getByRole('heading', { name: 'Thông tin nhận hàng' })

const cookie = async (context: BrowserContext, name: string) =>
  (await context.cookies()).find((found) => found.name === name)

/** The browser removes the access cookie by itself after a few minutes. */
const letAccessExpire = (context: BrowserContext, name: string) => context.clearCookies({ name })

test('sign-in lasts after the access token expires, also in two tabs at once', async ({ page: owner, context }) => {
  const customer = await context.newPage()
  await signIn(owner)
  await register(customer, newPhone())
  await customer.goto('/tai-khoan/don-hang')
  await expect(customerOrders(customer)).toBeVisible()

  for (const [area, page, heading] of [
    ['owner', owner, ownerOrders],
    ['customer', customer, customerOrders],
  ] as const) {
    const second = await context.newPage()
    const before = await cookie(context, `${area}-refresh`)
    await letAccessExpire(context, `${area}-access`)
    await Promise.all([page.reload(), second.goto(page.url())])
    await expect(heading(page)).toBeVisible()
    await expect(heading(second)).toBeVisible()
    expect(await cookie(context, `${area}-access`)).toBeDefined()
    expect((await cookie(context, `${area}-refresh`))!.value).not.toBe(before!.value)
    await second.close()
  }
})

test('scripts cannot read the tokens, and nothing of them is stored elsewhere', async ({ page: owner, context }) => {
  const customer = await context.newPage()
  await signIn(owner)
  await register(customer, newPhone())

  const cookies = await context.cookies()
  const tokens = cookies.filter(({ name }) => /^(owner|customer)-(access|refresh)$/.test(name))
  expect(tokens).toHaveLength(4)
  for (const token of tokens) {
    expect(token, token.name).toMatchObject({ httpOnly: true, secure: true, sameSite: 'Strict' })
  }
  // The old kind of sign-in is gone.
  expect(cookies.map(({ name }) => name)).not.toContain('JSESSIONID')
  for (const page of [owner, customer]) {
    const readable = await page.evaluate(() => document.cookie + JSON.stringify([{ ...localStorage }, { ...sessionStorage }]))
    for (const { name, value } of tokens) {
      expect(readable).not.toContain(name)
      expect(readable).not.toContain(value)
    }
  }
})

test('a change without the request token is refused', async ({ page: owner, context }) => {
  const customer = await context.newPage()
  await signIn(owner)
  await register(customer, newPhone())

  // The cookies are sent, but another site could not add the header.
  expect((await context.request.get('/api/customer/account')).status()).toBe(200)
  const data = { name: 'Tên khác' }
  expect((await context.request.put('/api/customer/account', { data })).status()).toBe(403)
  expect((await context.request.delete('/api/customer/sessions')).status()).toBe(403)
  expect((await context.request.post('/api/admin/categories', { data })).status()).toBe(403)
  expect((await context.request.delete('/api/admin/sessions')).status()).toBe(403)
  await customer.goto('/tai-khoan')
  await expect(customer.getByLabel('Họ tên')).toHaveValue('Nguyễn Thị Mẫu')
  await owner.reload()
  await expect(ownerOrders(owner)).toBeVisible()
})

test('a customer signs out here, and then everywhere', async ({ page, browser }) => {
  const other = await (await browser.newContext()).newPage()
  const phone = newPhone()
  await register(page, phone)
  await other.goto('/dang-nhap')
  await customerSignIn(other, phone, CUSTOMER_PASSWORD)
  await expect(details(other)).toBeVisible()

  const old = await page.context().cookies()
  await page.getByRole('button', { name: 'Đăng xuất', exact: true }).click()
  await expect(page.getByRole('link', { name: 'Đăng nhập' })).toBeVisible()
  // A copy of the cookies does not work any more.
  await page.context().addCookies(old)
  await page.goto('/tai-khoan')
  await expect(page.getByRole('heading', { name: 'Đăng nhập' })).toBeVisible()
  await other.reload()
  await expect(details(other)).toBeVisible()

  await customerSignIn(page, phone, CUSTOMER_PASSWORD)
  await expect(page.getByRole('heading', { name: 'Đăng xuất mọi thiết bị' })).toBeVisible()
  await changeStatus(page, 'Đăng xuất mọi thiết bị')
  await expect(page.getByRole('link', { name: 'Đăng nhập' })).toBeVisible()
  await other.reload()
  await expect(other.getByRole('heading', { name: 'Đăng nhập' })).toBeVisible()
})

test('a disabled customer is signed out at once, until the owner allows it again', async ({ page, browser }) => {
  const owner = await (await browser.newContext()).newPage()
  const phone = newPhone()
  await register(page, phone)
  await signIn(owner)
  await findCustomer(owner, phone)
  await changeStatus(owner, 'Khóa tài khoản')
  await expect(owner.getByText('Đã khóa tài khoản.')).toBeVisible()

  await page.reload()
  await customerSignIn(page, phone, CUSTOMER_PASSWORD)
  await expect(page.getByText('Tài khoản này đã bị khóa.')).toBeVisible()

  await changeStatus(owner, 'Mở khóa tài khoản')
  await expect(owner.getByText('Đã mở khóa tài khoản.')).toBeVisible()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('heading', { name: 'Thông tin nhận hàng' })).toBeVisible()
})
